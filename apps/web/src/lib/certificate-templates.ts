/**
 * Certificate templates.
 *
 * Each design lives in `public/certificate-templates/<id>/` together with its
 * assets (logo, signature…). The HTML file is the source of truth: the app
 * fetches it, inlines the markup and calls `window.renderCertificate(data, root)`
 * with the values built here.
 *
 * Only the per-course *static copy* (titles, tagline, signer) is configured
 * below — everything about the student, the result and the issuance is filled
 * in at render time from the issued certificate record.
 */

export type CertificateTemplateData = {
  certificateNo: string;
  isSample: boolean;
  studentName: string;

  courseTitleMain: string;
  courseTitleAccent: string;
  subtitle: string;

  score: string;
  grade: string;
  level: string;

  taglineMuted: string;
  taglineAccent: string;
  taglineBn: string;

  issuedDate: string;
  verifyText: string;
  verifyUrl: string;
  qrImage: string;

  signerName: string;
  signerRole: string;
  signatureImage: string;

  logoImage: string;
  courseIconImage: string;

  footer: string;
};

export type CertificateTemplate = {
  id: string;
  /** Public path of the folder that holds template.html and its assets. */
  basePath: string;
  /** Static copy for this design. Dynamic fields are merged in at render time. */
  defaults: Partial<CertificateTemplateData>;
};

/** Design canvas of the templates: A4 landscape at 96dpi. */
export const CERT_TEMPLATE_WIDTH = 1122;
export const CERT_TEMPLATE_HEIGHT = 793;

const SPOKEN_ENGLISH: CertificateTemplate = {
  id: "easy-and-smart-spoken-english",
  basePath: "/certificate-templates/easy-and-smart-spoken-english",
  defaults: {
    courseTitleMain: "Easy & Smart",
    courseTitleAccent: "Spoken English",
    subtitle: "১০০ লেসন · ১০ ইউনিট · Day 1 থেকে Day 100",
    taglineMuted: "Don’t Translate,",
    taglineAccent: "Just Express",
    taglineBn: "অনুবাদে নয়, অনুভবেই",
    signerName: "Ahmed Rasel",
    signerRole: "Course Author",
    logoImage: "/certificate-templates/easy-and-smart-spoken-english/logo-dark.png",
    signatureImage: "/certificate-templates/easy-and-smart-spoken-english/signature.png",
    footer:
      "Flybridge Education Group · flybridgeedu.com · Verify this certificate by scanning the QR code",
  },
};

/** Course slug -> template. Courses without an entry keep the legacy design. */
const TEMPLATES_BY_COURSE: Record<string, CertificateTemplate> = {
  "easy-smart-spoken-english": SPOKEN_ENGLISH,
};

export function getCertificateTemplate(courseSlug: string): CertificateTemplate | null {
  return TEMPLATES_BY_COURSE[courseSlug] ?? null;
}

export type CertificateGradeLike = {
  percentage: number;
  grade: string;
  englishLevel: string;
} | null;

/**
 * Placeholder data for a locked certificate: the real design, clearly marked
 * as a sample, with nothing identifying or verifiable on it.
 */
export function buildSampleCertificateTemplateData({
  template,
  grade,
}: {
  template: CertificateTemplate;
  grade?: CertificateGradeLike;
}): CertificateTemplateData {
  return {
    ...buildCertificateTemplateData({
      template,
      certId: "FB-••••-••••",
      studentName: "Your Name",
      issuedAt: new Date(),
      grade: grade ?? null,
      origin: "",
      qrImage: "",
    }),
    isSample: true,
    verifyUrl: "",
    verifyText: "flybridgeedu.com/verify",
  };
}

export function buildCertificateTemplateData({
  template,
  certId,
  studentName,
  issuedAt,
  grade,
  origin,
  qrImage,
}: {
  template: CertificateTemplate;
  certId: string;
  studentName: string;
  issuedAt: string | Date | null;
  grade: CertificateGradeLike;
  /** Site origin, e.g. https://flybridgeedu.com */
  origin: string;
  /** Pre-rendered QR data URL. When empty the template generates one itself. */
  qrImage: string;
}): CertificateTemplateData {
  const host = origin.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const verifyUrl = `${origin}/verify/${certId}`;
  const issued = issuedAt ? new Date(issuedAt) : new Date();

  return {
    certificateNo: certId,
    isSample: false,
    studentName,

    courseTitleMain: "",
    courseTitleAccent: "",
    subtitle: "",

    score: grade ? `${grade.percentage}%` : "—",
    grade: grade?.grade ?? "—",
    level: grade?.englishLevel ?? "—",

    taglineMuted: "",
    taglineAccent: "",
    taglineBn: "",

    issuedDate: issued.toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }),
    verifyText: host ? `${host}/verify` : "flybridgeedu.com/verify",
    verifyUrl,
    qrImage,

    signerName: "",
    signerRole: "",
    signatureImage: "",

    logoImage: "",
    courseIconImage: "",

    footer: "",
    ...template.defaults,
  };
}
