import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Inter, Noto_Sans_Bengali, Noto_Serif_Bengali } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { LangProvider } from "@/lib/i18n";
import { DocumentTitle } from "@/components/DocumentTitle";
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

const bengaliSerif = Noto_Serif_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali-serif",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL("https://dhrubik.app"),
  title: {
    default: "Dhrubik — বিসিএস প্রিলিমিনারি মক টেস্ট ও প্রস্তুতি",
    template: "%s · Dhrubik",
  },
  description:
    "বিসিএস প্রিলিমিনারির প্রস্তুতি: সময় ধরে মক পরীক্ষা, কুইক রান, ভুলগুলো মনে রাখার Mistake Vault এবং ফলাফলভিত্তিক স্টাডি প্ল্যান। প্রশ্নের ব্যাখ্যা, বিষয়ভিত্তিক বিশ্লেষণ ও মোবাইলের জন্য তৈরি।",
  keywords: ["বিসিএস", "বিসিএস প্রিলিমিনারি", "মক টেস্ট", "BCS Preliminary", "BCS mock test", "Dhrubik"],
  openGraph: {
    type: "website",
    locale: "bn_BD",
    alternateLocale: "en_US",
    siteName: "Dhrubik",
    title: "Dhrubik — বিসিএস প্রিলিমিনারি মক টেস্ট",
    description:
      "সময় ধরে মক পরীক্ষা, কুইক রান, Mistake Vault ও ফলাফলভিত্তিক স্টাডি প্ল্যান — বাংলাদেশের বিসিএস প্রিলিমিনারি প্রার্থীদের জন্য।",
    images: [{ url: "/icon-512.png", width: 512, height: 512, alt: "Dhrubik" }],
  },
  twitter: {
    card: "summary",
    title: "Dhrubik — বিসিএস প্রিলিমিনারি মক টেস্ট",
    description: "সময় ধরে মক পরীক্ষা, Mistake Vault ও ফলাফলভিত্তিক স্টাডি প্ল্যান।",
    images: ["/icon-512.png"],
  },
  // The navy mark vanishes on dark browser themes, so each scheme gets its own.
  icons: {
    icon: [
      { url: "/logo-mark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/logo-mark-dark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", media: "(prefers-color-scheme: light)" },
      { url: "/apple-touch-icon-dark.png", sizes: "180x180", media: "(prefers-color-scheme: dark)" },
    ],
  },
  // Lets Safari open the site full-screen once it is added to the home screen.
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Dhrubik" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f6f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${bengali.variable} ${bengaliSerif.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <LangProvider>
          <AuthProvider>
            <Suspense fallback={null}>
              <DocumentTitle />
            </Suspense>
            {children}
          </AuthProvider>
        </LangProvider>
        {/* Registers the service worker that makes the site installable and receives push.
            Also captures Chrome's one-shot install event before React mounts, since
            the install button only appears if it gets that event. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              `if("serviceWorker" in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})}` +
              `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__dhrubikInstallPrompt=e})`,
          }}
        />
      </body>
    </html>
  );
}
