import type { Metadata } from "next";
import {
  Fraunces,
  Plus_Jakarta_Sans,
  IBM_Plex_Mono,
} from "next/font/google";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kare Stüdyo — Çok Projeli Instagram Reels ve Reklam Stüdyosu",
  description:
    "Proje bağlantınızı inceleyip doğal görünümlü Instagram Reels, görsel taslak ve Türkçe seslendirme üreten, manuel onaylı ve geri beslemeli çok projeli reklam platformu.",
  openGraph: {
    title: "Kare Stüdyo — Çok Projeli Instagram Reels ve Reklam Stüdyosu",
    description:
      "Proje linkinden otomatik marka analizi, doğal görünümlü Reels ve gönderi üretimi, Türkçe seslendirme, manuel onaylı tasarım hafızası ve geri beslemeli büyüme paneli.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Kare Stüdyo",
    description:
      "Çok projeli, doğal görünümlü yapay zeka destekli Instagram Reels ve reklam üretim stüdyosu.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="tr"
      className={`${fraunces.variable} ${jakarta.variable} ${ibmMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#F7F8FA] text-[#0F1115] font-sans antialiased selection:bg-[#0F1115] selection:text-white"
      >
        {children}
      </body>
    </html>
  );
}
