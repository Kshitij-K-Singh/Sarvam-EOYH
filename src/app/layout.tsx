import type { Metadata } from "next";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/space-grotesk";
import "@fontsource/noto-sans-devanagari/devanagari-500.css";
import "@fontsource/noto-sans-tamil/tamil-500.css";
import "@fontsource/noto-sans-bengali/bengali-500.css";
import "@fontsource/noto-sans-telugu/telugu-500.css";
import "@fontsource/noto-sans-kannada/kannada-500.css";
import "@fontsource/noto-sans-malayalam/malayalam-500.css";
import "@fontsource/noto-sans-gujarati/gujarati-500.css";
import "@fontsource/noto-sans-oriya/oriya-500.css";
import "@fontsource/noto-sans-gurmukhi/gurmukhi-500.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Kaansen — Kya Bola?",
  description:
    "Can you beat AI by ear? Play a listening game in ten Indian languages with Bulbul, Saaras, Sarvam 105B, Translate and Prism.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
