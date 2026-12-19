"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  CERT_TEMPLATE_HEIGHT,
  CERT_TEMPLATE_WIDTH,
  type CertificateTemplate,
  type CertificateTemplateData,
} from "@/lib/certificate-templates";

declare global {
  interface Window {
    renderCertificate?: (
      data: Partial<CertificateTemplateData>,
      root?: HTMLElement
    ) => Promise<boolean>;
  }
}

type LoadedTemplate = {
  styleText: string;
  markup: string;
  scriptText: string;
};

const templateCache = new Map<string, Promise<LoadedTemplate>>();
const injectedTemplates = new Set<string>();

async function loadTemplate(template: CertificateTemplate): Promise<LoadedTemplate> {
  const cached = templateCache.get(template.id);
  if (cached) return cached;

  const promise = (async () => {
    const res = await fetch(`${template.basePath}/template.html`, { cache: "no-cache" });
    if (!res.ok) throw new Error(`Could not load certificate template "${template.id}"`);
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");

    const styleText = doc.querySelector("style[data-cert-template]")?.textContent ?? "";
    const scriptText =
      doc.querySelector("script[data-cert-template-script]")?.textContent ?? "";

    // The markup is inlined into the app, so the template's own <script> tags
    // are stripped here and executed once, separately (see injectTemplate).
    const body = doc.body.cloneNode(true) as HTMLElement;
    body.querySelectorAll("script").forEach((s) => s.remove());

    if (!styleText || !scriptText) {
      throw new Error(`Certificate template "${template.id}" is missing its style or script block`);
    }

    return { styleText, markup: body.innerHTML, scriptText };
  })();

  templateCache.set(template.id, promise);
  promise.catch(() => templateCache.delete(template.id));
  return promise;
}

function injectTemplate(template: CertificateTemplate, loaded: LoadedTemplate): void {
  if (injectedTemplates.has(template.id)) return;
  injectedTemplates.add(template.id);

  const style = document.createElement("style");
  style.setAttribute("data-cert-template-style", template.id);
  style.textContent = loaded.styleText;
  document.head.appendChild(style);

  // Executing the template script defines window.renderCertificate. It is
  // scoped (IIFE) and only auto-renders when window.CERT_DATA is preset.
  const script = document.createElement("script");
  script.setAttribute("data-cert-template-script", template.id);
  script.textContent = loaded.scriptText;
  document.body.appendChild(script);
  script.remove();
}

/**
 * Renders a certificate template (public/certificate-templates/<id>/template.html)
 * with the given data.
 *
 * `fit` scales the fixed 1122x793 design canvas down to the available width for
 * the on-screen preview. The PDF capture renders the same component with
 * `fit={false}` at the template's native size, so both are pixel-identical.
 */
export function CertificateTemplateView({
  template,
  data,
  fit = true,
  onReady,
  onError,
}: {
  template: CertificateTemplate;
  data: CertificateTemplateData;
  fit?: boolean;
  onReady?: () => void;
  onError?: (message: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  // The template markup is owned by us, not by React: React only renders an
  // empty host node and we fill it imperatively. A remount (conditional
  // blocks, flushSync capture mounts, route transitions) therefore always
  // re-attaches the node and re-applies the data — React can never replace
  // our filled-in DOM with the raw, empty template.
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState<LoadedTemplate | null>(null);
  const [scale, setScale] = useState(1);
  const dataKey = JSON.stringify(data);

  useEffect(() => {
    let cancelled = false;
    loadTemplate(template)
      .then((t) => {
        if (cancelled) return;
        injectTemplate(template, t);
        setLoaded(t);
      })
      .catch((e: unknown) => {
        if (!cancelled) onError?.(e instanceof Error ? e.message : "Template failed to load");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template.id, template.basePath]);

  useEffect(() => {
    if (!fit) return;
    const host = hostRef.current;
    if (!host) return;
    const update = () => setScale(Math.min(1, host.clientWidth / CERT_TEMPLATE_WIDTH));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(host);
    return () => ro.disconnect();
  }, [fit]);

  // Re-applies markup + data whenever the node attaches or the data changes.
  useLayoutEffect(() => {
    if (!loaded || !rootEl) return;
    let cancelled = false;

    const apply = async () => {
      if (!window.renderCertificate) {
        throw new Error("Certificate template script did not initialise");
      }
      rootEl.innerHTML = loaded.markup;
      const parsed = JSON.parse(dataKey) as Partial<CertificateTemplateData>;
      await window.renderCertificate(parsed, rootEl);

      // Self-heal: if anything replaced the filled-in DOM with the raw
      // template, render it again rather than let a blank certificate through.
      for (let attempt = 0; attempt < 5; attempt++) {
        const name = rootEl.querySelector('[data-field="studentName"]')?.textContent ?? "";
        if (name.trim()) break;
        await new Promise((r) => setTimeout(r, 150));
        if (cancelled) return;
        rootEl.innerHTML = loaded.markup;
        await window.renderCertificate(parsed, rootEl);
      }

      if (!cancelled) onReady?.();
    };

    apply().catch((e: unknown) => {
      if (!cancelled) onError?.(e instanceof Error ? e.message : "Certificate could not be rendered");
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootEl, loaded, dataKey]);

  const canvas = (
    <div
      ref={setRootEl}
      style={{ width: CERT_TEMPLATE_WIDTH, height: CERT_TEMPLATE_HEIGHT }}
    />
  );

  if (!fit) {
    return (
      <div style={{ width: CERT_TEMPLATE_WIDTH, height: CERT_TEMPLATE_HEIGHT }}>{canvas}</div>
    );
  }

  return (
    <div ref={hostRef} style={{ width: "100%", height: CERT_TEMPLATE_HEIGHT * scale }}>
      <div
        style={{
          width: CERT_TEMPLATE_WIDTH,
          height: CERT_TEMPLATE_HEIGHT,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {canvas}
      </div>
    </div>
  );
}
