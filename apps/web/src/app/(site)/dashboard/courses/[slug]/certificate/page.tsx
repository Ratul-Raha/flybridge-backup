"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2, Lock } from "lucide-react";
import { useCertificateData } from "@/hooks/use-certificate-data";
import { CertificateFace } from "@/components/dashboard/certificate-face";
import { CertificateTemplateView } from "@/components/dashboard/certificate-template-view";
import {
  CERT_TEMPLATE_HEIGHT,
  CERT_TEMPLATE_WIDTH,
  buildCertificateTemplateData,
  buildSampleCertificateTemplateData,
  getCertificateTemplate,
} from "@/lib/certificate-templates";
import { qrCodeDataUrl } from "@/lib/qr-code";
import {
  CERT_CAPTURE_WIDTH,
  downloadCertificatePdf,
  downloadCertificateTemplatePdf,
} from "@/lib/download-certificate-pdf";

export default function CertificatePage({
  params,
}: {
  params: { slug: string };
}) {
  const {
    courseId,
    courseTitle,
    userName,
    progress,
    serverEligible,
    issuedCertId,
    issuedAt,
    downloadCount,
    loading,
    certificateEnabled,
  } = useCertificateData(params.slug);

  const [origin, setOrigin] = useState("");
  const [qrSrc, setQrSrc] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const captureRef = useRef<HTMLDivElement>(null);

  const template = getCertificateTemplate(params.slug);

  useEffect(() => {
    if (typeof window !== "undefined") setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (origin && issuedCertId && !qrSrc) {
      const verifyUrl = `${origin}/verify/${issuedCertId}`;
      qrCodeDataUrl(verifyUrl)
        .then(setQrSrc)
        .catch(() => setQrSrc(""));
    }
  }, [origin, issuedCertId, qrSrc]);

  const handleDownload = async () => {
    const el = captureRef.current;
    if (!el) return;
    setDownloading(true);
    setDownloadError("");
    try {
      const firstName = (userName || "Student").trim().split(/\s+/)[0];
      if (template) {
        await downloadCertificateTemplatePdf(el, `FlyBridge-Certificate-${firstName}.pdf`, {
          widthPx: CERT_TEMPLATE_WIDTH,
          heightPx: CERT_TEMPLATE_HEIGHT,
        });
      } else {
        await downloadCertificatePdf(el, `FlyBridge-Certificate-${firstName}.pdf`);
      }
      // Record the download only after the PDF was actually generated, so the
      // counter reflects real downloads rather than clicks.
      if (courseId) {
        fetch(`/api/courses/${courseId}/certificate`, {
          method: "POST",
          cache: "no-store",
        }).catch(() => {});
      }
    } catch {
      setDownloadError(
        "The PDF could not be generated in your browser. On iPhone/Safari, open the Share menu and choose \"Print\" or \"Save to Files\". Otherwise try a different browser."
      );
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ background: "var(--bg)" }}
      >
        <Loader2
          size={24}
          className="animate-spin"
          style={{ color: "var(--brand)" }}
        />
      </div>
    );
  }

  if (!certificateEnabled) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg)" }}>
        <div className="text-center px-6">
          <div className="w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center" style={{ background: "var(--bg-soft)" }}>
            <Lock size={28} style={{ color: "var(--body)" }} />
          </div>
          <h1 className="font-display text-[22px] font-semibold mb-2" style={{ color: "var(--ink)" }}>
            Certificate Not Available
          </h1>
          <p className="text-[14px] max-w-[420px] mx-auto" style={{ color: "var(--body)" }}>
            This course does not offer a certificate. Please contact the instructor or check the course details for more information.
          </p>
          <Link
            href={`/dashboard/courses/${params.slug}/learn`}
            className="mt-6 inline-flex items-center gap-1.5 rounded-full text-white text-[14px] font-medium px-6 py-[11px] hover:opacity-90 transition-opacity"
            style={{ background: "var(--brand)" }}
          >
            <ArrowLeft size={14} />
            Back to Course
          </Link>
        </div>
      </div>
    );
  }

  const grade = progress?.grade;
  const unlocked = serverEligible || (grade ? grade.passed : false);

  const displayDate = (issuedAt ? new Date(issuedAt) : new Date()).toLocaleDateString(
    "en-US",
    {
      year: "numeric",
      month: "long",
      day: "numeric",
    }
  );

  const displayCourseTitle = courseTitle || params.slug.replace(/-/g, " ");

  const templateData = template
    ? unlocked
      ? buildCertificateTemplateData({
          template,
          certId: issuedCertId,
          studentName: userName,
          issuedAt,
          grade: grade ?? null,
          origin,
          qrImage: qrSrc,
        })
      : buildSampleCertificateTemplateData({ template, grade: grade ?? null })
    : null;

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-10">
        <Link
          href={`/dashboard/courses/${params.slug}/learn`}
          className="no-print inline-flex items-center gap-1.5 text-[13px] font-medium rounded-full border px-3.5 py-[7px] transition-colors hover:bg-black/5 mb-8"
          style={{ color: "var(--ink)", borderColor: "var(--line)" }}
        >
          <ArrowLeft size={14} />
          Back to course
        </Link>

        {/* ============ Certificate Preview ============ */}
        {template && templateData ? (
          <CertificateTemplateView
            template={template}
            data={templateData}
            onError={setDownloadError}
          />
        ) : (
          <CertificateFace
            unlocked={unlocked}
            issuedCertId={issuedCertId}
            name={userName}
            courseTitle={displayCourseTitle}
            dateLabel={displayDate}
            qrSrc={qrSrc}
            grade={grade ?? null}
          />
        )}

        {/* Off-screen, fixed-width copy used only for PDF capture. Keeping the
            capture element at a constant width makes the responsive font/breakpoint
            sizing resolve identically on mobile and desktop, so the saved PDF is
            pixel-identical on every device. */}
        {unlocked && template && templateData && (
          <div
            ref={captureRef}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{ left: -9999, top: 0, width: CERT_TEMPLATE_WIDTH }}
          >
            <CertificateTemplateView template={template} data={templateData} fit={false} />
          </div>
        )}
        {unlocked && !template && (
          <div
            ref={captureRef}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{ left: -9999, top: 0, width: CERT_CAPTURE_WIDTH }}
          >
            <CertificateFace
              unlocked
              issuedCertId={issuedCertId}
              name={userName}
              courseTitle={displayCourseTitle}
              dateLabel={displayDate}
              qrSrc={qrSrc}
              grade={grade ?? null}
            />
          </div>
        )}

        {/* ============ Download / status section ============ */}
        <div className="no-print mt-6 rounded-lg border" style={{ borderColor: "var(--line)", background: "#fff" }}>
          <div className="p-6">
            {serverEligible ? (
              <>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{ background: "var(--brand)" }}
                >
                  {downloading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Downloading…
                    </>
                  ) : (
                    <>
                      <Download size={16} />
                      Download Certificate
                    </>
                  )}
                </button>
                {downloadError && (
                  <p className="mt-3 text-center text-[12px] leading-relaxed" style={{ color: "#B42318" }}>
                    {downloadError}
                  </p>
                )}
                <p className="mt-3 text-center text-[12px] leading-relaxed" style={{ color: "var(--body)" }}>
                  Click <strong>Download Certificate</strong> to save your certificate directly as a
                  high-resolution PDF — no new tab needed. The same print-ready design is used on
                  every device.
                </p>
                {issuedCertId && (
                  <p className="mt-2 text-center text-[12px]" style={{ color: "var(--body)" }}>
                    Scan the QR code on the certificate to verify it publicly at{" "}
                    <span
                      className="font-mono text-[11px] font-semibold"
                      style={{ color: "var(--brand)" }}
                    >
                      {origin ? `${origin.replace(/^https?:\/\//, "")}/verify/${issuedCertId}` : `/verify/${issuedCertId}`}
                    </span>
                  </p>
                )}
              </>
            ) : (
              <div className="text-center">
                <div
                  className="rounded-xl p-4 mb-4 flex items-start gap-3 text-left"
                  style={{ background: "var(--brand-soft)", border: "1px solid rgba(15,169,104,0.25)" }}
                >
                  <Lock size={18} style={{ color: "var(--brand)", marginTop: 1 }} />
                  <p className="text-[13px] font-medium" style={{ color: "var(--ink)" }}>
                    {grade && grade.completedQuizzes < grade.totalQuizzes
                      ? `Complete all quizzes to unlock your certificate (${grade.completedQuizzes}/${grade.totalQuizzes} done).`
                      : grade && grade.percentage < 60
                        ? `Your average score is ${grade.percentage}%. You need at least 60% to earn a certificate.`
                        : "Complete all quizzes with 60% or higher to earn your certificate."}
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full py-3 text-[14px] font-semibold opacity-40 cursor-not-allowed"
                  style={{ background: "var(--line)", color: "var(--body)" }}
                >
                  <Download size={16} />
                  Certificate Locked
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}