"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";

const TITLES: Record<string, { bn: string; en: string }> = {
  "/": { bn: "Dhrubik — বিসিএস প্রিলিমিনারি মক টেস্ট ও প্রস্তুতি", en: "Dhrubik — BCS Preliminary mock tests & prep" },
  "/login": { bn: "লগ ইন · Dhrubik", en: "Log in · Dhrubik" },
  "/register": { bn: "অ্যাকাউন্ট খুলুন · Dhrubik", en: "Create account · Dhrubik" },
  "/forgot-password": { bn: "পাসওয়ার্ড ভুলে গেছেন? · Dhrubik", en: "Forgot password? · Dhrubik" },
  "/dashboard": { bn: "ড্যাশবোর্ড · Dhrubik", en: "Dashboard · Dhrubik" },
  "/mistake-vault": { bn: "Mistake Vault · Dhrubik", en: "Mistake Vault · Dhrubik" },
  "/ai": { bn: "স্টাডি কোচ · Dhrubik", en: "Study coach · Dhrubik" },
  "/results": { bn: "ফলাফল · Dhrubik", en: "Results · Dhrubik" },
  "/profile": { bn: "প্রোফাইল · Dhrubik", en: "Profile · Dhrubik" },
  "/upgrade": { bn: "Pro নিন · Dhrubik", en: "Go Pro · Dhrubik" },
  "/admin": { bn: "অ্যাডমিন · Dhrubik", en: "Admin · Dhrubik" },
  "/privacy": { bn: "প্রাইভেসি পলিসি · Dhrubik", en: "Privacy Policy · Dhrubik" },
  "/terms": { bn: "শর্তাবলী · Dhrubik", en: "Terms of Use · Dhrubik" },
  "/refund": { bn: "রিফান্ড নীতি · Dhrubik", en: "Refund Policy · Dhrubik" },
  "/contact": { bn: "যোগাযোগ · Dhrubik", en: "Contact · Dhrubik" },
};

function titleFor(pathname: string, lang: "bn" | "en"): string {
  if (TITLES[pathname]) return TITLES[pathname][lang];
  if (pathname.startsWith("/exam/")) return lang === "bn" ? "পরীক্ষা · Dhrubik" : "Exam · Dhrubik";
  if (pathname.startsWith("/results/")) return lang === "bn" ? "ফলাফল · Dhrubik" : "Result · Dhrubik";
  if (pathname.startsWith("/admin/")) return lang === "bn" ? "অ্যাডমিন · Dhrubik" : "Admin · Dhrubik";
  return lang === "bn" ? "Dhrubik" : "Dhrubik";
}

/** Keeps document.title in step with the chosen language and the current route. */
export function DocumentTitle() {
  const pathname = usePathname();
  const { lang } = useLang();

  useEffect(() => {
    document.title = titleFor(pathname, lang);
  }, [pathname, lang]);

  return null;
}
