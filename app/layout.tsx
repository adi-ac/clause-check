import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClauseCheck",
  description: "The first pass before counsel: a SaaS contract checked against your playbook, rule by rule.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/AlloVariable.woff2" as="font" type="font/woff2" crossOrigin="" />
      </head>
      <body>{children}</body>
    </html>
  );
}
