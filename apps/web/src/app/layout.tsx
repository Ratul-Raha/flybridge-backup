import type { Metadata, Viewport } from "next";
import dynamic from "next/dynamic";
// Fonts are self-hosted through @fontsource-variable. next/font/google fetches
// from Google at build time, which fails the whole build when that request is
// blocked or returns an unexpected response (it did on the VPS).
import "@fontsource-variable/anek-bangla";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/caveat";
import "@fontsource-variable/dancing-script";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/playfair-display/wght-italic.css";
// Bengali face used by the certificate templates (public/certificate-templates).
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import { GoogleAnalytics } from "@next/third-parties/google";
import { MetaPixel } from "@/components/meta-pixel";
import { MarketingAttributionCapture } from "@/components/marketing-attribution-capture";
import { AffiliateRefCapture } from "@/components/affiliate-ref-capture";
import { FooterWithRoutes } from "@/components/footer-with-routes";
import { AuthProvider } from "@/lib/auth/auth-context";
import { PWAServiceWorker } from "@/components/pwa-service-worker";
import { PWAInstallButton } from "@/components/pwa-install-button";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

const NavigationProgress = dynamic(
  () => import("@/components/navigation-progress").then((m) => m.NavigationProgress),
  { ssr: false, loading: () => null }
);

const ReadinessFab = dynamic(
  () => import("@/components/readiness/readiness-fab").then((m) => m.ReadinessFab),
  { ssr: false, loading: () => null }
);

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://flybridgeedu.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "FlyBridge Education Group",
  description:
    "Practical, self-paced video courses that walk you through studying, working, and building a career abroad — one confident step at a time.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "FlyBridge",
  },
  openGraph: {
    type: "website",
    siteName: "FlyBridge Education Group",
    title: "FlyBridge Education Group",
    description:
      "Practical, self-paced video courses that walk you through studying, working, and building a career abroad — one confident step at a time.",
    url: SITE_URL,
  },
  twitter: {
    card: "summary_large_image",
    title: "FlyBridge Education Group",
    description:
      "Practical, self-paced video courses that walk you through studying, working, and building a career abroad — one confident step at a time.",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#6B4CE0",
};

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="application-name" content="FlyBridge" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="FlyBridge" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body>
        <AuthProvider>
          <PWAServiceWorker />
          <NavigationProgress />
          {children}
          <FooterWithRoutes />
          <ReadinessFab />
          <PWAInstallButton />
          <MarketingAttributionCapture />
          <AffiliateRefCapture />
        </AuthProvider>
      </body>
      {GA_MEASUREMENT_ID ? <GoogleAnalytics gaId={GA_MEASUREMENT_ID} /> : null}
      <MetaPixel />
    </html>
  );
}
