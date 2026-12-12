import type { Metadata } from "next";
import { Figtree, IBM_Plex_Mono, Source_Serif_4 } from "next/font/google";
import "./globals.css";

// Friendly, clean, very legible figures (₱ amounts) on phones.
const figtree = Figtree({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Document voice: letterheads, resolutions, reports, card titles that echo paperwork.
const serif = Source_Serif_4({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["400", "600", "700"],
});

// Only OR numbers, ID numbers and small uppercase labels.
const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: "Council System",
  description: "Finances, events, attendance, fines, and resolutions for student councils",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${figtree.variable} ${serif.variable} ${mono.variable} h-full antialiased`}
      suppressHydrationWarning // the script below adds "dark" before React hydrates
    >
      <head>
        {/* Before first paint: a saved choice wins, otherwise follow the device. No flash of light. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
