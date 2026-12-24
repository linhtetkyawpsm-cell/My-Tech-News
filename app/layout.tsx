import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import MobileBottomNav from "@/components/MobileBottomNav";
import NavHeader from "@/components/NavHeader";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-en",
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
    <html lang="en" className={`${plusJakartaSans.variable} dark`}>
      <body className="min-h-dvh bg-zinc-950 font-sans text-zinc-100 antialiased selection:bg-lime-300 selection:text-zinc-950">
        <NavHeader />
        {children}
        <MobileBottomNav />
      </body>
    </html>
  );
}
