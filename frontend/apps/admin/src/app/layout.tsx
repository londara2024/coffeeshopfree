import type { Metadata, Viewport } from "next";
import { Battambang } from "next/font/google";
import "./globals.css";

// One font for every text on the site: Battambang (Khmer + Latin).
// It has no 500/600, so the browser shows 500 as 400 and 600 as 700.
const battambang = Battambang({ subsets: ["khmer", "latin"], weight: ["400", "700"], variable: "--font-battambang", display: "swap" });

export const metadata: Metadata = { title: "Morning Bean — អ្នកគ្រប់គ្រងប្រព័ន្ធ" };
export const viewport: Viewport = { themeColor: "#502C12" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="km" className={battambang.variable}>
      <head>
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block"
        />
      </head>
      <body className="min-h-screen bg-light-surface font-body text-light-on-surface antialiased">{children}</body>
    </html>
  );
}
