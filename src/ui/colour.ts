/** Small colour maths for the appearance recipe. Colours are `#rrggbb`. */
type Triple = [number, number, number];

const channels = (hex: string): Triple =>
  [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as Triple;

const toHex = (linear: Triple) =>
  "#" +
  linear
    .map((value) => {
      const v = Math.max(0, Math.min(1, value));
      const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
      return Math.round(s * 255)
        .toString(16)
        .padStart(2, "0");
    })
    .join("");

function toLab(hex: string): Triple {
  const [r, g, b] = channels(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromLab([L, a, b]: Triple): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return toHex([
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]);
}

export const isHex = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

/** `share` (0 to 1) of `colour` mixed into `base`, in Oklab. */
export function mix(colour: string, share: number, base: string): string {
  const a = toLab(colour);
  const b = toLab(base);
  return fromLab(a.map((v, i) => v * share + b[i] * (1 - share)) as Triple);
}

export const oklch = (L: number, C: number, hue: number): string => {
  const h = (hue * Math.PI) / 180;
  return fromLab([L, C * Math.cos(h), C * Math.sin(h)]);
};

/** Hue in degrees, 0 to 360. */
export function hueOf(hex: string): number {
  const [, a, b] = toLab(hex);
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

/** How strong the colour is: 0 is grey, about 0.13 a clear accent. */
export function chromaOf(hex: string): number {
  const [, a, b] = toLab(hex);
  return Math.hypot(a, b);
}

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/**
 * The same hue moved only as far toward black (or white) as it takes to be
 * readable on every one of `grounds`.
 */
export function readableOn(
  hex: string,
  grounds: readonly string[],
  ratio: number,
  toward: "#000000" | "#ffffff",
): string {
  for (let share = 0; share <= 1; share += 0.02) {
    const next = share ? mix(toward, share, hex) : hex;
    if (grounds.every((ground) => contrast(next, ground) >= ratio)) return next;
  }
  return toward;
}
