import type { Metadata, Viewport } from "next";
import "./business.css";

export const metadata: Metadata = {
  title: "FlyBridge Business",
  description: "Executive operations dashboard for FlyBridge projects, tasks, and KPIs.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#080a0e",
};

export default function BusinessRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="biz-root">{children}</div>;
}
