import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Allo (OFL), from Adi's font library.
const allo = localFont({ src: "./fonts/AlloVariable.woff2", weight: "100 900", display: "swap", variable: "--font-allo" });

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
  themeColor: "#ffffff", // the header's background; the app has no dark theme yet
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={allo.variable}>
      <body>{children}</body>
    </html>
  );
}
