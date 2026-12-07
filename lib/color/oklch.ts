// OKLCH → sRGB and the two contrast measures (APCA-W3 0.0.98G and
// WCAG 2.x), for the color roles' contrast report (lib/color/roles.ts, `npm run color-report`).
// No dependencies, so the numbers can be checked by hand.

export type Lch = { l: number; c: number; h: number; a?: number };

function oklabToLinear(l: number, a: number, b: number): [number, number, number] {
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const L = l_ ** 3, M = m_ ** 3, S = s_ ** 3;
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
}

/** Linear-light sRGB, possibly out of [0, 1]. */
export function toLinear({ l, c, h }: Lch) {
  const r = (h * Math.PI) / 180;
  return oklabToLinear(l, c * Math.cos(r), c * Math.sin(r));
}

const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const decode = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Gamma-encoded sRGB in [0, 1]. */
export function toSrgb(x: Lch): [number, number, number] {
  return toLinear(x).map((v) => Math.min(Math.max(encode(v), 0), 1)) as [number, number, number];
}

/** A translucent color painted over an opaque one, in gamma-encoded sRGB (what the browser composites). */
export function over(fg: Lch, bg: Lch): [number, number, number] {
  const a = fg.a ?? 1;
  const f = toSrgb(fg), b = toSrgb(bg);
  return f.map((v, i) => v * a + b[i] * (1 - a)) as [number, number, number];
}

export function hex(rgb: [number, number, number]) {
  return "#" + rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}

// ---------- Contrast ----------

/** WCAG 2.x relative luminance. */
function wcagY([r, g, b]: [number, number, number]) {
  return 0.2126 * decode(r) + 0.7152 * decode(g) + 0.0722 * decode(b);
}
export function wcag(fg: [number, number, number], bg: [number, number, number]) {
  const a = wcagY(fg), b = wcagY(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** APCA-W3 0.0.98G-4g screen luminance (simple 2.4 exponent, as APCA specifies). */
function apcaY([r, g, b]: [number, number, number]) {
  return 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
}
/** Signed Lc: positive for dark text on light, negative for light on dark. */
export function apca(fg: [number, number, number], bg: [number, number, number]) {
  const clampBlack = (y: number) => (y > 0.022 ? y : y + (0.022 - y) ** 1.414);
  const t = clampBlack(apcaY(fg)), b = clampBlack(apcaY(bg));
  if (Math.abs(b - t) < 0.0005) return 0;
  if (b > t) {
    const s = (b ** 0.56 - t ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (b ** 0.65 - t ** 0.62) * 1.14;
  return s > -0.1 ? 0 : (s + 0.027) * 100;
}
