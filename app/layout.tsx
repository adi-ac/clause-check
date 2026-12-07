import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Timeless Serif (the contract) and Timeless Sans (everything ClauseCheck says), from Adi's font library.
// Timeless Free Font License 1.2: check timeless.co/type/license before the deployed app uses them.
// Both are variable; the cut comes from the STYL axis, set by the type roles in globals.css.
const timelessSerif = localFont({ src: "./fonts/TimelessSerifVF.woff2", weight: "200 700", display: "swap", variable: "--font-timeless-serif" });
const timelessSans = localFont({ src: "./fonts/TimelessSansVF.woff2", weight: "300 800", display: "swap", variable: "--font-timeless-sans" });

export const metadata: Metadata = {
  title: "ClauseCheck",
  description: "The first pass before counsel: a SaaS contract checked against your playbook, rule by rule.",
};

// Edge to edge under the notch (content pads itself with env(safe-area-inset-*)), and on Android the
// layout shrinks when the keyboard opens. Zoom stays enabled.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#fbfbfa", // the header's background, --color-surface (oklch(0.988 0.001 80)); the app has no dark theme yet
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${timelessSerif.variable} ${timelessSans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
