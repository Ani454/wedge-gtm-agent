import type { Metadata } from "next";
import { Inter, Poppins } from "next/font/google";
import "./globals.css";

const display = Poppins({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-display" });
const body = Inter({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Wedge",
  description: "Enter a competitor. Get scored pains, buyers, ads and meme emails.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
