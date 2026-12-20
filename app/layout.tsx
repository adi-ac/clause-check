import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PageTransition } from "./transition/page-transition.tsx";

// Drummond Variable (the contract) and Acumin Variable (everything ClauseCheck says), from Adi's Adobe Fonts
// kit key4hws, picked Dec 8 (docs/decisions/2026-12-08-type-drummond-acumin.md). The kit serves only the
// domains listed in it: localhost, the visual-note preview and production (adi-clausecheck.vercel.app); anywhere
// else (another branch's preview, for one) the type roles fall back to Georgia and the system sans. The stylesheet comes from use.typekit.net and
// imports p.typekit.net; the font files come from use.typekit.net, so that connection is opened early (CORS,
// as font requests are).
const KIT = "https://use.typekit.net/key4hws.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://adi-clausecheck.vercel.app"),
  title: "ClauseCheck",
  // The favicon (app/icon.svg) is the mark, Crossed, in the brand orange (#ea630c, oklch(0.66 0.185 45)) at a stroke
  // weight of 26 so it reads at 16px; the Apple touch icon (app/apple-icon.png) is Adi's drawing of the mark in white on
  // a square of the brand orange (source docs/brand/app-icon.svg). Next serves both from the app folder.
  description:
    "AI contract review that checks a SaaS agreement against ten common rules, quotes the exact clause behind every verdict, and turns each decision into a brief for counsel.",
  // The share image (app/opengraph-image.jpg, app/twitter-image.jpg, 2400 × 1260, with their alt text) is Adi's
  // screenshot of the review on Northwind; Next serves them from the app folder.
  openGraph: { siteName: "ClauseCheck", type: "website" },
  twitter: { card: "summary_large_image" },
};

// Edge to edge under the notch (content pads itself with env(safe-area-inset-*)), and on Android the
// layout shrinks when the keyboard opens. Zoom stays enabled.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  // No themeColor here: the theme script below writes the theme-color metas itself, so a kept Light or Dark choice is
  // in them before first paint (Next's pair followed the phone's own setting until the switch hydrated).
};

// Before first paint: a kept Light or Dark choice goes on <html> as data-theme, so the page never flashes the
// other theme. Then the script writes the two theme-color metas (the page's ground, --color-page: white, black in dark,
// keyed to the system's scheme for System), each set to the kept theme's ground when there is one, so the browser's
// chrome follows ClauseCheck's choice rather than the phone's (Safari before 26, Chrome on Android; Safari 26 ignores
// theme-color and samples the element at the top edge, else the page's ground). The script writes them, not JSX, so React never re-adds the one
// it would see as changed. The key is THEME_KEY in app/review/theme-switch.tsx; the colors are its CHROME, which the
// switch writes into these metas on every change.
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("clausecheck-theme")}catch(e){}if(t!=="light"&&t!=="dark")t=null;if(t)document.documentElement.dataset.theme=t;[["light","#ffffff"],["dark","#000000"]].forEach(function(s){var m=document.createElement("meta");m.name="theme-color";m.media="(prefers-color-scheme: "+s[0]+")";m.content=t?(t==="dark"?"#000000":"#ffffff"):s[1];document.head.appendChild(m)})})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://p.typekit.net" crossOrigin="anonymous" />
        <link rel="stylesheet" href={KIT} />
      </head>
      <body>
        {/* The page, in a box the page transition can fade (app/transition/page-transition.tsx), beside it. */}
        <div data-page-root="">{children}</div>
        <PageTransition />
      </body>
    </html>
  );
}
