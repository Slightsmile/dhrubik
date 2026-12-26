import type { Metadata, Viewport } from "next";
import { Inter, Noto_Sans_Bengali } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali",
  display: "swap",
  // Only pages with Bangla text use these glyphs, so don't preload them everywhere.
  preload: false,
});

export const metadata: Metadata = {
  title: {
    default: "Dhrubik — BCS Preliminary Practice",
    template: "%s · Dhrubik",
  },
  description:
    "AI-powered BCS Preliminary online exam practice: full 100-question mocks, quick runs, a personal Mistake Vault and a study plan built from your results.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f6f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${bengali.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
