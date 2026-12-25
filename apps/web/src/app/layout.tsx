import type { Viewport } from "next";
import "@fontsource-variable/anek-bangla";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/caveat";
import "@fontsource-variable/dancing-script";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
// Bengali face used by the certificate templates (public/certificate-templates).
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#6B4CE0",
};

const themeInitScript = `(function(){try{var t=localStorage.getItem('flybridge_biz_theme');if(!t){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';}document.documentElement.dataset.bizTheme=t;}catch(e){document.documentElement.dataset.bizTheme='dark';}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
