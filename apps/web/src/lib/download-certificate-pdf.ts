"use client";

import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

// The certificate art is responsive (sm:/lg: breakpoints in certificate-face),
// so it is always captured from a fixed-width element. Capturing at a constant
// width (instead of the on-screen width, which differs between mobile and
// desktop) guarantees the generated PDF is pixel-identical on every device.
export const CERT_CAPTURE_WIDTH = 1000;
export const CERT_ASPECT = 1.55;

function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" &&
      typeof navigator.maxTouchPoints === "number" &&
      navigator.maxTouchPoints > 1)
  );
}

function savePdf(pdf: jsPDF, fileName: string): void {
  const output = pdf.output("bloburl");
  const url = typeof output === "string" ? output : String(output);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  // iOS Safari ignores the `download` attribute on anchors, so the click above
  // silently does nothing on iPhone/iPad. Opening the PDF blob in a new tab is
  // the reliable path there: Safari shows the PDF and the user taps the share
  // button -> "Save to Files". Desktop and Android browsers just download via
  // the anchor and the extra tab is skipped.
  if (isIOSDevice()) {
    window.setTimeout(() => {
      window.open(url, "_blank");
    }, 600);
  }
}

/**
 * Waits for a certificate template to finish rendering (fonts loaded, images
 * decoded, long names auto-shrunk). The template's render function marks its
 * root with `data-ready="1"` when that is done.
 */
async function waitForTemplateReady(el: HTMLElement): Promise<void> {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const root = el.querySelector('[data-ready="1"]');
    // Ready *and* actually filled in — a template that rendered without its
    // data would otherwise be captured as a blank certificate.
    const name = root?.querySelector('[data-field="studentName"]')?.textContent?.trim() ?? "";
    if (root && name) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Certificate did not finish rendering");
}

/**
 * Captures a rendered certificate template (public/certificate-templates/…)
 * at its native design size and saves it as an A4-landscape PDF.
 */
export async function downloadCertificateTemplatePdf(
  el: HTMLElement,
  fileName: string,
  { widthPx, heightPx }: { widthPx: number; heightPx: number }
): Promise<void> {
  await document.fonts?.ready;
  await waitForTemplateReady(el);

  const capture = async (scale: number) =>
    html2canvas(el, {
      scale,
      useCORS: true,
      backgroundColor: "#fcf8f1",
      logging: false,
      width: widthPx,
      height: heightPx,
      windowWidth: widthPx,
      windowHeight: heightPx,
    });

  // 3x ≈ 290 DPI at A4 landscape. Fall back to 2x on devices that cannot
  // allocate the larger canvas (older phones).
  let canvas: HTMLCanvasElement;
  try {
    canvas = await capture(3);
  } catch {
    canvas = await capture(2);
  }

  const imgData = canvas.toDataURL("image/png");
  const pageWidthMm = 297;
  const pageHeightMm = (pageWidthMm * heightPx) / widthPx;

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });
  pdf.addImage(imgData, "PNG", 0, 0, pageWidthMm, pageHeightMm, undefined, "FAST");
  savePdf(pdf, fileName);
}

export async function downloadCertificatePdf(
  el: HTMLElement,
  fileName: string
): Promise<void> {
  await document.fonts?.ready;

  const canvas = await html2canvas(el, {
    scale: 2,
    useCORS: true,
    backgroundColor: null,
    logging: false,
    windowWidth: CERT_CAPTURE_WIDTH,
    windowHeight: CERT_CAPTURE_WIDTH / CERT_ASPECT,
  });

  const imgData = canvas.toDataURL("image/png");
  const pageWidthMm = 297;
  const pageHeightMm = pageWidthMm / CERT_ASPECT;

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });
  pdf.addImage(imgData, "PNG", 0, 0, pageWidthMm, pageHeightMm, undefined, "FAST");
  savePdf(pdf, fileName);
}
