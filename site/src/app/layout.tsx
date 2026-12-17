import type { Metadata, Viewport } from "next";
import { Fredoka, Manrope, Outfit, Sora, Unbounded } from "next/font/google";
import "./globals.css";

const unbounded = Unbounded({ subsets: ["latin"], variable: "--font-unbounded", display: "swap", weight: ["700", "800", "900"] });
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const fredoka =Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap", weight: ["500", "600", "700"] });

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const sora = Sora({ subsets: ["latin"], variable: "--font-sora", display: "swap", weight: ["600", "700", "800"] });

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0d2a5c",
};

export const metadata: Metadata = {
  title: "Lojas Andrade | Assistência técnica de celulares, películas e acessórios",
  description:
    "Assistência técnica especializada em celulares e eletrônicos, películas, acessórios, caixinhas de som e relógios. Todo serviço com garantia.",
  openGraph: { title: "Lojas Andrade", description: "Assistência técnica com garantia.", locale: "pt_BR", type: "website" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${manrope.variable} ${sora.variable} ${fredoka.variable} ${unbounded.variable} ${outfit.variable}`}>
      <body>{children}</body>
    </html>
  );
}
