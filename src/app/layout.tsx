import type { Metadata } from "next";
import { Geist, Geist_Mono, Silkscreen } from "next/font/google";
import "./globals.css";
import { Footer } from "./footer";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const pixel = Silkscreen({ variable: "--font-pixel", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Creador de Nuzlocke Pokémon",
  description: "Crea Nuzlockes con tus amigos, sigue las muertes en tiempo real y exporta tu equipo a Showdown.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} ${pixel.variable}`}>
      <body>{children}<Footer /></body>
    </html>
  );
}
