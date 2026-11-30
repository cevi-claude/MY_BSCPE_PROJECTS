// Turns any council brand colour into a readable theme. Pure, tested in brand.test.mjs.
// Uses WCAG 2 relative luminance and contrast ratio, the same maths accessibility checkers use.

const FALLBACK = "#1a3a7a";
const DARK_INK = "#14172b";
const WHITE = "#ffffff";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("");

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Blend a toward b by t (0..1).
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
};

export type BrandPalette = {
  brand: string; // the council's colour, as picked
  ink: string; // text/icons ON the brand colour: white or near-black, whichever reads better
  strong: string; // the brand shade used as text/icons on white: at least 4.5:1 contrast
  deep: string; // second stop of hero gradients, a little darker than brand
  soft: string; // pale tint for chips and icon tiles on white
};

export function brandPalette(input: string | null | undefined): BrandPalette {
  const brand = input && /^#[0-9a-f]{6}$/i.test(input) ? input.toLowerCase() : FALLBACK;
  const ink = contrast(brand, WHITE) >= contrast(brand, DARK_INK) ? WHITE : DARK_INK;

  let strong = brand;
  for (let i = 0; i < 20 && contrast(strong, WHITE) < 4.5; i++) strong = mix(strong, "#000000", 0.08);

  // Darken for depth, but a very dark brand gets lifted instead so the gradient stays visible.
  const deep = luminance(brand) < 0.03 ? mix(brand, WHITE, 0.15) : mix(brand, "#000000", 0.18);
  const soft = mix(brand, WHITE, 0.88);
  return { brand, ink, strong, deep, soft };
}

// CSS custom properties for the app shell. Status colours (owed/paid) stay fixed so meaning never
// depends on the brand; text always carries the meaning too ("Paid", "₱50.00").
export const brandVars = (p: BrandPalette) => ({
  "--primary": p.brand,
  "--primary-foreground": p.ink,
  "--brand-strong": p.strong,
  "--brand-deep": p.deep,
  "--brand-soft": p.soft,
});
