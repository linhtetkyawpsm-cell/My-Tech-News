import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Myanmar } from "next/font/google";
import type { ReactNode } from "react";
import MobileBottomNav from "@/components/MobileBottomNav";
import NavHeader from "@/components/NavHeader";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansMyanmar = Noto_Sans_Myanmar({
  subsets: ["myanmar"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-myanmar",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tech News",
  description: "Personal All-in-One Tech & Electronics News Aggregator",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Tech News",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoSansMyanmar.variable} dark`}
    >
      <body className="min-h-dvh bg-zinc-950 font-sans text-zinc-100 antialiased selection:bg-lime-300 selection:text-zinc-950">
        <NavHeader />
        {children}
        <MobileBottomNav />
      </body>
    </html>
  );
}
