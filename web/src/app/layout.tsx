import type { Metadata, Viewport } from "next";
import { Anton, Bangers, Courier_Prime } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";
import "./glass.css";
import "./comic.css";
import "./vibrance.css";

const display = Anton({ weight: "400", subsets: ["latin"], variable: "--font-display", display: "swap" });
const sfx = Bangers({ weight: "400", subsets: ["latin"], variable: "--font-sfx", display: "swap" });
const typewriter = Courier_Prime({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-type", display: "swap" });

export const metadata: Metadata = {
  title: "Wayfare — Travel, made simple",
  description: "Find bus trips, reserve your seat, and keep every ticket close.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Wayfare" },
};

export const viewport: Viewport = {
  themeColor: "#16275a",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${sfx.variable} ${typewriter.variable}`}>
      <body><AuthProvider><ServiceWorker />{children}</AuthProvider></body>
    </html>
  );
}
