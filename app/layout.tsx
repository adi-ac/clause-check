import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// Allo (OFL), from Adi's font library.
const allo = localFont({ src: "./fonts/AlloVariable.woff2", weight: "100 900", display: "swap", variable: "--font-allo" });

export const metadata: Metadata = {
  title: "ClauseCheck",
  description: "The first pass before counsel: a SaaS contract checked against your playbook, rule by rule.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={allo.variable}>
      <body>{children}</body>
    </html>
  );
}
