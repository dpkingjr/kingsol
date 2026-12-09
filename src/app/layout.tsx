import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { TABLE_THEME_BOOT_SCRIPT } from "@/lib/tableTheme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kingsol Solitaire",
  description: "Play Klondike, FreeCell, Spider and Pyramid solitaire in your browser.",
};

export const viewport: Viewport = {
  themeColor: "#0f5132",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the boot script sets data-table before React hydrates
    <html lang="en" className={geistSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: TABLE_THEME_BOOT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
