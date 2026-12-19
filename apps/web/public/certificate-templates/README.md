# Certificate templates

Each sub-folder is one certificate design. A folder holds the HTML template and
every asset that design needs, so a template can be copied, edited or replaced
without touching anything else.

## How a template is used

- `template.html` is the single source of truth for the design: scoped CSS
  (everything under `.cert-tpl`), markup, and a `window.renderCertificate(data, root)`
  function that fills in the dynamic fields.
- The app (`src/lib/certificate-templates.ts` + `src/components/dashboard/certificate-template-view.tsx`)
  fetches `template.html`, inlines its markup and calls `renderCertificate` with the
  real certificate data. The dashboard preview and the PDF capture render the very
  same markup, so the downloaded PDF always matches the template.
- Opening `template.html` directly in a browser renders a sample certificate with
  the built-in defaults — useful for design work. Set `window.CERT_DATA` before the
  script runs to preview other values.

## Assets

| File | Purpose |
|---|---|
| `logo-dark.png` | Flybridge logo for light paper (used by the template) |
| `logo-light.png` | Flybridge logo for dark backgrounds (spare) |
| `signature.png` | **Add this file** — transparent PNG of the signatory's signature |

`signature.png` is not committed yet. Until it is added, the template falls back
to a sample scribble, so nothing breaks.

## Dynamic fields

`certificateNo`, `isSample`, `studentName`, `courseTitleMain`, `courseTitleAccent`,
`subtitle`, `score`, `grade`, `level`, `taglineMuted`, `taglineAccent`, `taglineBn`,
`issuedDate`, `verifyText`, `verifyUrl`, `qrImage`, `signerName`, `signerRole`,
`signatureImage`, `logoImage`, `courseIconImage`, `footer`.

Per-course static copy (titles, tagline, signer) lives in
`src/lib/certificate-templates.ts`; everything about the student, the result and
the issuance is filled in at render time.

## Adding a template for another course

1. Copy a folder, rename it to the course slug (e.g. `ielts-reading`).
2. Edit the design and the `data-cert-template` / `data-cert-template-script` ids.
3. Register it in `src/lib/certificate-templates.ts` under that course slug.
