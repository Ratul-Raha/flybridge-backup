"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import { CertificateFace, type CertificateGrade } from "@/components/dashboard/certificate-face";
import { CertificateTemplateView } from "@/components/dashboard/certificate-template-view";
import {
  CERT_TEMPLATE_HEIGHT,
  CERT_TEMPLATE_WIDTH,
  buildCertificateTemplateData,
  type CertificateTemplate,
} from "@/lib/certificate-templates";
import {
  CERT_CAPTURE_WIDTH,
  downloadCertificatePdf,
  downloadCertificateTemplatePdf,
} from "@/lib/download-certificate-pdf";
import { qrCodeDataUrl } from "@/lib/qr-code";

/** Obviously-fake values so a preview can never be mistaken for a real certificate. */
const SAMPLE_CERT_ID = "FB-2026-123456";
const SAMPLE_STUDENT = "Sample Student";
const SAMPLE_GRADE: CertificateGrade = {
  percentage: 84,
  grade: "B",
  performance: "Very Good",
  englishLevel: "Elementary (A2)",
  completedQuizzes: 100,
  totalQuizzes: 100,
};

/**
 * Admin preview of a course's certificate with sample information — the same
 * template and capture path a real download uses, so what is seen here is what
 * students get.
 */
export function CertificatePreviewModal({
  open,
  onClose,
  template,
  courseTitle,
}: {
  open: boolean;
  onClose: () => void;
  template: CertificateTemplate | null;
  courseTitle: string;
}) {
  const captureRef = useRef<HTMLDivElement>(null);
  const [qrSrc, setQrSrc] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    let cancelled = false;
    const verifyUrl = `${window.location.origin}/verify/${SAMPLE_CERT_ID}`;
    qrCodeDataUrl(verifyUrl)
      .then((src) => {
        if (!cancelled) setQrSrc(src);
      })
      .catch(() => {
        if (!cancelled) setQrSrc("");
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    []
  );

  const templateData = useMemo(() => {
    if (!template) return null;
    const data = buildCertificateTemplateData({
      template,
      certId: SAMPLE_CERT_ID,
      studentName: SAMPLE_STUDENT,
      issuedAt: new Date(),
      grade: SAMPLE_GRADE,
      origin: typeof window === "undefined" ? "" : window.location.origin,
      qrImage: qrSrc,
    });
    return { ...data, isSample: true };
  }, [template, qrSrc]);

  if (!open) return null;

  const downloadSample = async () => {
    const el = captureRef.current;
    if (!el || downloading) return;
    setDownloading(true);
    setError("");
    try {
      if (template) {
        await downloadCertificateTemplatePdf(el, "FlyBridge-Certificate-SAMPLE.pdf", {
          widthPx: CERT_TEMPLATE_WIDTH,
          heightPx: CERT_TEMPLATE_HEIGHT,
        });
      } else {
        await downloadCertificatePdf(el, "FlyBridge-Certificate-SAMPLE.pdf");
      }
    } catch {
      setError("The sample PDF could not be generated. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      style={{ background: "rgba(15,23,42,0.45)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Certificate preview"
        className="w-full max-w-[1000px] max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-4 border-b px-5 py-4"
          style={{ borderColor: "var(--line)" }}
        >
          <div>
            <p className="text-[15px] font-semibold" style={{ color: "var(--ink)" }}>
              Certificate preview
            </p>
            <p className="mt-0.5 text-[12.5px]" style={{ color: "var(--body)" }}>
              Sample information only — this is the design students receive for{" "}
              <span className="font-medium" style={{ color: "var(--ink)" }}>
                {courseTitle}
              </span>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-soft)]"
            style={{ color: "var(--body)" }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-6" style={{ background: "var(--bg-soft)" }}>
          {template && templateData ? (
            <CertificateTemplateView
              template={template}
              data={templateData}
              onError={setError}
            />
          ) : (
            <CertificateFace
              unlocked
              issuedCertId={SAMPLE_CERT_ID}
              name={SAMPLE_STUDENT}
              courseTitle={courseTitle}
              dateLabel={dateLabel}
              qrSrc={qrSrc}
              grade={SAMPLE_GRADE}
            />
          )}
        </div>

        {error && (
          <p className="px-5 pt-3 text-[12.5px] font-medium" style={{ color: "#B42318" }}>
            {error}
          </p>
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4"
          style={{ borderColor: "var(--line)" }}
        >
          <p className="text-[12px]" style={{ color: "var(--body)" }}>
            The QR code points to a sample certificate number and will not verify.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors hover:bg-[var(--bg-soft)]"
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
            >
              Close
            </button>
            <button
              type="button"
              onClick={downloadSample}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ background: "var(--brand)" }}
            >
              {downloading ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Download size={14} />
                  Download sample PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Off-screen, native-size copy used only for the sample PDF capture. */}
      <div
        ref={captureRef}
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{
          left: -9999,
          top: 0,
          width: template ? CERT_TEMPLATE_WIDTH : CERT_CAPTURE_WIDTH,
        }}
      >
        {template && templateData ? (
          <CertificateTemplateView template={template} data={templateData} fit={false} />
        ) : (
          <CertificateFace
            unlocked
            issuedCertId={SAMPLE_CERT_ID}
            name={SAMPLE_STUDENT}
            courseTitle={courseTitle}
            dateLabel={dateLabel}
            qrSrc={qrSrc}
            grade={SAMPLE_GRADE}
          />
        )}
      </div>
    </div>
  );
}
