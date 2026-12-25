"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type BizTheme = "dark" | "light";

export function getBizTheme(): BizTheme {
  if (typeof document === "undefined") return "dark";
  return (document.documentElement.dataset.bizTheme as BizTheme) || "dark";
}

export function setBizTheme(theme: BizTheme) {
  document.documentElement.dataset.bizTheme = theme;
  try {
    localStorage.setItem("flybridge_biz_theme", theme);
  } catch {}
  window.dispatchEvent(new CustomEvent("biz-theme-change", { detail: theme }));
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<BizTheme>("dark");
  useEffect(() => {
    setTheme(getBizTheme());
    const onchange = (e: Event) => setTheme((e as CustomEvent<BizTheme>).detail);
    window.addEventListener("biz-theme-change", onchange);
    return () => window.removeEventListener("biz-theme-change", onchange);
  }, []);

  const toggle = () => {
    const next: BizTheme = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setBizTheme(next);
  };

  if (compact) {
    return (
      <button className="biz-icon-btn" onClick={toggle} title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`} aria-label="Toggle theme">
        {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    );
  }
  return (
    <button className="biz-btn" onClick={toggle} title="Toggle appearance">
      {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
      {theme === "dark" ? "Light mode" : "Dark mode"}
    </button>
  );
}
