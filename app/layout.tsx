import type { Metadata, Viewport } from "next";
import "./globals.css";

// Drummond Variable (the contract) and Acumin Variable (everything ClauseCheck says), from Adi's Adobe Fonts
// kit key4hws, picked Dec 8 (docs/decisions/2026-12-08-type-drummond-acumin.md). The kit serves only the
// domains listed in it: localhost, the visual-note preview and production (adi-clausecheck.vercel.app); anywhere
// else (another branch's preview, for one) the type roles fall back to Georgia and the system sans. The stylesheet comes from use.typekit.net and
// imports p.typekit.net; the font files come from use.typekit.net, so that connection is opened early (CORS,
// as font requests are).
const KIT = "https://use.typekit.net/key4hws.css";

export const metadata: Metadata = {
  title: "ClauseCheck",
  // The favicon (app/icon.svg) and the Apple touch icon (app/apple-icon.png) are the mark, Crossed, in the brand
  // orange (#ea630c, oklch(0.66 0.185 45)): the favicon at a stroke weight of 26 so it reads at 16px, the touch icon
  // at the header's 14; Next serves them from the app folder.
  description: "The first pass before counsel: a SaaS contract checked against your playbook, rule by rule.",
};

// Edge to edge under the notch (content pads itself with env(safe-area-inset-*)), and on Android the
// layout shrinks when the keyboard opens. Zoom stays enabled.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  // The header's background, --color-surface, in each theme: oklch(1 0 0) and, dark, oklch(0.235 0.006 60). The
  // theme switch (app/review/theme-switch.tsx) repoints both when the reader overrides the system.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#201d1b" },
  ],
};

// Before first paint: a kept Light or Dark choice goes on <html> as data-theme, so the page never flashes the
// other theme. System needs nothing: the CSS follows prefers-color-scheme itself. The key is THEME_KEY in
// app/review/theme-switch.tsx.
const THEME_SCRIPT = `try{var t=localStorage.getItem("clausecheck-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://p.typekit.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href={KIT} />
      </head>
      <body>{children}</body>
    </html>
  );
}
