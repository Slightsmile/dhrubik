"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  Clock,
  Crown,
  Flag,
  Lock,
  Menu,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Target,
  Timer,
  TrendingDown,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { useLang, LangToggle } from "@/lib/i18n";
import { PRO_DURATION_DAYS, PRO_PRICE_LABEL, PRO_REFUND_DAYS, SUPPORT_EMAIL } from "@/lib/pricing";
import { buttonClasses, Magnetic, ScrollProgress } from "@/components/ui";
import { Logo } from "@/components/Logo";
import { useInstallPrompt } from "@/lib/useInstallPrompt";

type SubjectSummary = { id: string; name: string; questionCount: number; officialCount?: number; sampleCount?: number };

const BN_SUBJECT: Record<string, string> = {
  "Bangla Language & Literature": "বাংলা ভাষা ও সাহিত্য",
  "English Language & Literature": "English Language & Literature",
  "Bangladesh Affairs": "বাংলাদেশ বিষয়াবলি",
  "International Affairs": "আন্তর্জাতিক বিষয়াবলি",
  "Geography, Environment & Disaster": "ভূগোল, পরিবেশ ও দুর্যোগ",
  "General Science": "সাধারণ বিজ্ঞান",
  "Computer & ICT": "কম্পিউটার ও আইসিটি",
  "Mathematical Reasoning": "গাণিতিক যুক্তি",
  "Mental Ability": "মানসিক দক্ষতা",
  "Ethics & Good Governance": "নৈতিকতা ও সুশাসন",
};

const COPY = {
  bn: {
    nav: [
      ["মোডসমূহ", "#modes"],
      ["সিলেবাস", "#syllabus"],
      ["ফিচার", "#features"],
      ["কীভাবে কাজ করে", "#how"],
      ["প্ল্যান", "#plans"],
      ["প্রশ্নোত্তর", "#faq"],
    ],
    login: "লগ ইন",
    start: "ফ্রি শুরু করুন",
    menu: "মেনু",
    heroKicker: "বিসিএস প্রিলিমিনারি",
    heroTag: "অর্ধেক পেপার, পুরো চাপ",
    heroTitle: "প্রস্তুতি, আসল পরীক্ষার মতোই।",
    heroSub:
      "সময় ধরে মক পরীক্ষা, যাতায়াতের পথে কুইক রান, ভুলগুলো মনে রাখার Mistake Vault, আর ফলাফল থেকে তৈরি স্টাডি প্ল্যান।",
    heroCta: "ফ্রি অ্যাকাউন্ট খুলুন",
    heroSecondary: "কীভাবে কাজ করে দেখুন",
    heroNote: "প্রতিদিন ১টি Full Mock ও ১টি Quick Run সম্পূর্ণ ফ্রি। কার্ড লাগবে না।",
    proofQuestions: (label: string) => `প্রশ্ন ব্যাংকে ${label}`,
    proofSubjects: "১০টি বিষয়",
    proofExplanations: "প্রতিটি প্রশ্নে ব্যাখ্যা",
    proofTimer: "সার্ভার-সাইড টাইমার",
    stats: [
      ["১০০", "Full Mock-এ প্রশ্ন"],
      ["৬০", "মিনিট সময়"],
      ["+১ / −০.৫", "সঠিক ও ভুলের নম্বর"],
      ["৪০%", "পাস মার্ক"],
    ],
    modesTag: "তিনভাবে প্রস্তুতি",
    modesTitle: "পুরো পেপার দিন, অথবা অল্প অল্প করে এগিয়ে যান।",
    modes: [
      {
        name: "Full Mock",
        meta: "১০০ প্রশ্ন · ৬০ মিনিট",
        body: "আসল পরীক্ষার অর্ধেক পেপার, একই নেগেটিভ মার্কিং ও পাস মার্ক। সময় শেষ হলে নিজে থেকেই জমা হবে।",
        cta: "শুরু করুন",
        href: "/register?mode=FULL_MOCK",
        pro: false,
      },
      {
        name: "Quick Run",
        meta: "৫০ প্রশ্ন · ৩০ মিনিট",
        body: "যাতায়াত বা ফাঁকা সময়ের জন্য ছোট সেশন। একই নিয়ম, অর্ধেক সময়।",
        cta: "শুরু করুন",
        href: "/register?mode=QUICK_RUN",
        pro: false,
      },
      {
        name: "Mistake Vault",
        meta: "আপনার নিজের ভুল উত্তরগুলো",
        body: "ভুল বা বাদ দেওয়া প্রশ্ন ভল্টে জমা থাকে — ঠিক না করা পর্যন্ত ফিরে আসে। আয়ত্ত হলে ভল্ট থেকে বেরিয়ে যায়।",
        cta: "দেখুন",
        href: "/register?mode=MISTAKE_VAULT",
        pro: true,
      },
    ],
    syllabusTag: "সিলেবাস কভারেজ",
    syllabusTitle: "১০টি বিষয়, প্রতিটি প্রশ্নের ব্যাখ্যাসহ।",
    syllabusSub: "প্রশ্ন ব্যাংকের বিষয়ভিত্তিক সংখ্যা — কোন বিষয়ে কতটা অনুশীলন করতে পারবেন এক নজরে।",
    syllabusQuestions: (n: number) => `${n}টি প্রশ্ন`,
    syllabusLoading: "প্রশ্ন ব্যাংক লোড হচ্ছে…",
    featuresTag: "কেন Dhrubik",
    featuresTitle: "পরীক্ষার প্রতি সিরিয়াস, তাই আপনিও হতে পারবেন।",
    features: [
      {
        title: "যে ঘড়ির সঙ্গে তর্ক চলে না",
        body: "টাইমার চলে সার্ভারে। রিফ্রেশ করুন, নেটওয়ার্ক হারান, ট্যাব বন্ধ করুন — উত্তর সেভ থাকবে আর সময়মতো পরীক্ষা শেষ হবে।",
      },
      {
        title: "ফলাফলের ওপর স্টাডি কোচ",
        body: "প্রতিটি ভুল উত্তরের সহজ ব্যাখ্যা, দুর্বল বিষয়ের তালিকা আর বাস্তব মোড মিলিয়ে ৭ দিনের স্টাডি প্ল্যান।",
      },
      {
        title: "বিষয়ভিত্তিক দুর্বলতা বিশ্লেষণ",
        body: "কোন বিষয়ে কতটা সঠিক, কোন টপিক বারবার ভুল হচ্ছে — ফলাফলের পাতায় স্পষ্ট গ্রাফে দেখুন।",
      },
      {
        title: "আপনার ফোনের জন্যই তৈরি",
        body: "থাম্বের জন্য বড় বাটন, প্রশ্ন প্যালেট, মার্ক-ফর-রিভিউ আর এক ট্যাপে উত্তর। বাংলা ও English দুই ভাষাতেই।",
      },
    ],
    previewTag: "প্রোডাক্টের এক ঝলক",
    previewCards: [
      { title: "ফলাফল ও বিশ্লেষণ", line1: "বিষয়ভিত্তিক নির্ভুলতা", line2: "দুর্বল টপিক আগে" },
      { title: "Mistake Vault", line1: "ভুল প্রশ্ন ফিরে আসে", line2: "আয়ত্ত হলে বেরিয়ে যায়" },
      { title: "৭ দিনের স্টাডি প্ল্যান", line1: "দিনভিত্তিক কাজ", line2: "প্রগ্রেস ট্র্যাকিং" },
    ],
    howTag: "কীভাবে কাজ করে",
    howTitle: "সাইন-আপ থেকে স্টাডি প্ল্যান — এক বসাতেই।",
    steps: [
      ["ফ্রি অ্যাকাউন্ট খুলুন", "এক মিনিটেই অ্যাকাউন্ট — কার্ড লাগবে না। নিজের টার্গেট বিসিএস ব্যাচ বেছে নিন।"],
      ["মক বা কুইক রান দিন", "উত্তর দিন, যেটা নিয়ে সন্দেহ সেটা ফ্ল্যাগ করুন, ঘড়ি চলতে দিন। সময় শেষে নিজে থেকেই জমা হবে।"],
      ["যা ভুল হয়েছে তা ঠিক করুন", "বিষয় ও টপিক অনুযায়ী স্কোর দেখুন, Mistake Vault-এ ভুল রিট্রাই করুন, স্টাডি প্ল্যান অনুসরণ করুন।"],
    ],
    plansTag: "প্ল্যান ও মূল্য",
    plansTitle: "ফ্রি শুরু করুন। পরীক্ষা কাছে এলে Pro নিন।",
    plansSub: `${PRO_PRICE_LABEL} / ${PRO_DURATION_DAYS} দিন — bKash, Nagad অথবা কার্ড।`,
    freePlan: {
      name: "Free",
      note: "চেষ্টা করে দেখার জন্য",
      price: "৳০",
      period: "চিরকাল ফ্রি",
      items: ["প্রতিদিন ১টি Full Mock", "প্রতিদিন ১টি Quick Run", "বিষয়ভিত্তিক স্কোর ও ব্যাখ্যা"],
      cta: "ফ্রি অ্যাকাউন্ট খুলুন",
    },
    proPlan: {
      name: "Pro",
      note: "পরীক্ষার আগের দিনগুলোর জন্য",
      price: PRO_PRICE_LABEL,
      period: `প্রতি ${PRO_DURATION_DAYS} দিনে`,
      badge: "সবচেয়ে জনপ্রিয়",
      items: ["আনলিমিটেড মক ও কুইক রান", "Mistake Vault রিট্রাই", "AI ব্যাখ্যা ও স্টাডি প্ল্যান"],
      cta: "Pro নিন",
    },
    compare: [
      ["প্রতিদিনের মক", "১টি Full Mock + ১টি Quick Run", "আনলিমিটেড"],
      ["Mistake Vault", "—", "আনলিমিটেড রিট্রাই"],
      ["স্টাডি প্ল্যান", "বিষয়ভিত্তিক স্কোর", "৭ দিনের ব্যক্তিগত প্ল্যান"],
      ["প্রশ্নের সহজ ব্যাখ্যা", "বিস্তারিত ব্যাখ্যা", "AI সহজ ব্যাখ্যা"],
    ],
    compareHead: ["সুবিধা", "Free", "Pro"],
    refund: `লঞ্চ অফার: পেমেন্ট গেটওয়ে চালু না হওয়া পর্যন্ত Pro এখন কার্ড ছাড়াই চালু করা যায়। চালু হলে ${PRO_REFUND_DAYS} দিনের রিফান্ড নীতি প্রযোজ্য হবে।`,
    testimonialsTag: "শিক্ষার্থীদের কথা",
    testimonialsTitle: "আসল অভিজ্ঞতা, বানানো রিভিউ নয়।",
    testimonialsBody:
      "আমরা মিথ্যা প্রশংসাপত্র লিখি না। প্রথম ব্যাচের পরীক্ষার্থীদের অনুমতি নিয়ে তাদের আসল অভিজ্ঞতা এখানে যোগ হবে। আপনি beta ব্যবহার করলে জানান —",
    faqTag: "সাধারণ প্রশ্ন",
    faqTitle: "যা জানতে চান।",
    faqSub: "পরীক্ষার নিয়ম, পেমেন্ট আর ডেটা নিয়ে সবচেয়ে বেশি জিজ্ঞাসা করা প্রশ্নগুলোর সংক্ষিপ্ত উত্তর।",
    faqHelp: "উত্তর পাননি? লিখুন",
    faqs: [
      ["নেগেটিভ মার্কিং কীভাবে হয়?", "সঠিক উত্তরে +১, ভুল উত্তরে −০.৫ এবং বাদ দেওয়া প্রশ্নে ০ নম্বর। মোট নম্বরের ৪০% পেলে পাস।"],
      ["প্রশ্ন কি বিসিএস প্রিলিমিনারি সিলেবাস অনুযায়ী?", "হ্যাঁ, ১০টি বিষয় — বাংলা, English, বাংলাদেশ বিষয়াবলি, আন্তর্জাতিক বিষয়াবলি, ভূগোল ও পরিবেশ, সাধারণ বিজ্ঞান, কম্পিউটার ও আইসিটি, গাণিতিক যুক্তি, মানসিক দক্ষতা এবং নৈতিকতা ও সুশাসন — অনুসরণ করে প্রশ্ন সাজানো হয়।"],
      ["পেমেন্ট কীভাবে করব?", "bKash, Nagad অথবা কার্ড দিয়ে পেমেন্টের ব্যবস্থা আছে। গেটওয়ে চালু হওয়ার আগ পর্যন্ত লঞ্চ অফারে Pro কার্ড ছাড়াই চালু করা যায়।"],
      ["Pro বাতিল বা রিফান্ড করা যাবে?", "প্রথমবার Pro নেওয়ার পর নির্ধারিত সময়ের মধ্যে রিফান্ডের আবেদন করা যাবে। রিনিউয়াল স্বয়ংক্রিয় নয় — ৩০ দিন শেষে নিজে থেকেই Free-এ ফিরে যাবেন।"],
      ["ইন্টারনেট ছাড়া চলবে?", "পরীক্ষার টাইমার সার্ভারে চলে, তাই মক দেওয়ার সময় ইন্টারনেট দরকার। তবে আপনার উত্তর প্রতি ট্যাপেই সেভ থাকে — নেটওয়ার্ক ফিরলে ঠিক জায়গা থেকেই শুরু করতে পারবেন।"],
      ["আমার ডেটা কতটা নিরাপদ?", "পাসওয়ার্ড হ্যাশ করে রাখা হয়, কুকি HttpOnly ও SameSite নীতিতে সুরক্ষিত, এবং আপনার উত্তর ও ফলাফল শুধু আপনার অ্যাকাউন্টেই দেখা যায়।"],
    ],
    finalTitle: "আপনার পরের মক পরীক্ষা অপেক্ষা করছে।",
    finalSub: "আজই শুরু করুন — প্রথম দিনের মক সম্পূর্ণ ফ্রি।",
    finalCta: "ফ্রি অ্যাকাউন্ট খুলুন",
    footerTagline: "বিসিএস প্রিলিমিনারি প্রস্তুতির জন্য পরীক্ষার মতো মক টেস্ট প্ল্যাটফর্ম।",
    footerProduct: "প্রোডাক্ট",
    footerLegal: "আইনি ও যোগাযোগ",
    footerLinks: [
      ["Dhrubik সম্পর্কে", "#about"],
      ["প্র্যাকটিস মোড", "#modes"],
      ["প্ল্যান ও মূল্য", "#plans"],
      ["প্রশ্নোত্তর", "#faq"],
    ],
    footerLegalLinks: [
      ["প্রাইভেসি পলিসি", "/privacy"],
      ["শর্তাবলী", "/terms"],
      ["রিফান্ড নীতি", "/refund"],
      ["যোগাযোগ", `mailto:${SUPPORT_EMAIL}`],
    ],
    rights: "সর্বস্বত্ব সংরক্ষিত। বাংলাদেশে তৈরি, বিসিএস প্রার্থীদের জন্য।",
    language: "ভাষা",
    mockLabel: "Full Mock",
    mockQ: "‘গীতাঞ্জলি’ কাব্যগ্রন্থের রচয়িতা কে?",
    mockOptions: ["জসীমউদ্‌দীন", "কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "জীবনানন্দ দাশ"],
    mockPalette: "প্রশ্ন প্যালেট",
    mockChip: "১০০টি প্রশ্ন",
    mockHint: "সময় বাকি",
    mockExplanation: "রবীন্দ্রনাথ ঠাকুর ‘গীতাঞ্জলি’ রচনা করেন।",
    mockCorrect: "+১ সঠিক উত্তর!",
    mockWrong: "ভুল উত্তর · −০.৫",
    mockTryAgain: "আবার চেষ্টা করুন",
    mockCta: "ফ্রি অ্যাকাউন্টে আরও প্রশ্ন দিন",
    dailyTag: "আজকের প্রশ্ন",
    dailyTitle: "প্রতিদিন এক প্রশ্ন, প্রতিদিন এক ধাপ।",
    dailyQ: "‘বিদ্রোহী’ কবিতার কবি কে?",
    dailyOptions: ["মাইকেল মধুসূদন দত্ত", "সুকান্ত ভট্টাচার্য", "ফররুখ আহমদ", "কাজী নজরুল ইসলাম"],
    dailyShow: "উত্তর দেখুন",
    dailyHide: "উত্তর লুকান",
    dailyAnswer: "সঠিক উত্তর: D · কাজী নজরুল ইসলাম",
    dailyExplanation: "কবিতাটি ‘অগ্নিবীণা’ কাব্যের অন্তর্ভুক্ত।",
    streakTitle: "স্ট্রিক গড়ুন",
    streakBody: "প্রতিদিনের প্রশ্নের উত্তর দিয়ে স্ট্রিক রাখুন। সাইন আপ করলে আপনার স্ট্রিক ও অগ্রগতি ড্যাশবোর্ডে সেভ থাকবে।",
    streakCta: "স্ট্রিক শুরু করুন",
    vsTag: "তুলনা",
    vsTitle: "একই প্রস্তুতি, অন্য হাতিয়ার।",
    vsSub: "সৎ তুলনা — যেখানে অন্য হাতিয়ার এগিয়ে, সেটাও বলা আছে।",
    vsHead: ["সুবিধা", "Dhrubik", "কোচিং গাইড / বই", "PDF প্রশ্ন অ্যাপ"],
    vsRows: [
      ["সার্ভার-সাইড টাইমড মক", "আছে", "নেই", "নেই"],
      ["ভুল উত্তর আয়ত্ত না হওয়া পর্যন্ত ফিরে আসে", "আছে", "নেই", "কখনো কখনো"],
      ["প্রতিটি প্রশ্নের বাংলা ব্যাখ্যা", "আছে", "বইভেদে", "অ্যাপভেদে"],
      ["দাম", "৳১৯৯ / ৩০ দিন", "বইয়ের দাম", "ফ্রি বা পেইড"],
    ],
    qualityTag: "প্রশ্নের গুণমান",
    qualityTitle: "শুধু সংখ্যা নয় — ব্যাখ্যা ও সিলেবাস ম্যাপিংসহ।",
    qualitySub: "প্রশ্নগুলো বিসিএস প্রিলিমিনারির ১০টি বিষয় অনুযায়ী সাজানো এবং প্রতিটির সাথে ব্যাখ্যা থাকে।",
    qualitySampleLabel: "নমুনা ব্যাখ্যা",
    qualityMapping: "বাংলা ভাষা ও সাহিত্য → Literature",
    qualityNote: "নতুন প্রশ্ন যোগ হলে বিষয় ও টপিক অনুযায়ী ম্যাপ করা হয়।",
    installTag: "ফোনে ইনস্টল করুন",
    installTitle: "হোম স্ক্রিনে যোগ করুন, অ্যাপের মতো ব্যবহার করুন।",
    installSub: "ব্রাউজার থেকে ইনস্টল করলে পূর্ণ স্ক্রিনে খোলে এবং চাইলে পরীক্ষার নোটিফিকেশন চালু করা যায়।",
    installStep1: "ব্রাউজারের মেনু খুলুন",
    installStep2: "“Add to Home Screen” বা “Install app” বেছে নিন",
    installStep3: "হোম স্ক্রিন থেকে Dhrubik খুলুন",
    installButton: "অ্যাপ ইনস্টল করুন",
  },
  en: {
    nav: [
      ["Modes", "#modes"],
      ["Syllabus", "#syllabus"],
      ["Features", "#features"],
      ["How it works", "#how"],
      ["Plans", "#plans"],
      ["FAQ", "#faq"],
    ],
    login: "Log in",
    start: "Start free",
    menu: "Menu",
    heroKicker: "BCS Preliminary",
    heroTag: "Half the paper, all the pressure",
    heroTitle: "Practice like it's the real thing.",
    heroSub:
      "Timed mocks, a quick run for the commute, a Mistake Vault that remembers every miss, and a study plan built from your results.",
    heroCta: "Create a free account",
    heroSecondary: "See how it works",
    heroNote: "One Full Mock and one Quick Run every day, free. No card needed.",
    proofQuestions: (label: string) => `${label} in the bank`,
    proofSubjects: "10 subjects",
    proofExplanations: "Explanation for every question",
    proofTimer: "Server-side timer",
    stats: [
      ["100", "questions in a Full Mock"],
      ["60", "minutes on the clock"],
      ["+1 / −0.5", "marks right and wrong"],
      ["40%", "to pass"],
    ],
    modesTag: "Three ways to practise",
    modesTitle: "Sit the full paper, or chip away at it.",
    modes: [
      {
        name: "Full Mock",
        meta: "100 questions · 60 minutes",
        body: "Half the real paper, with the same negative marking and pass line. It submits itself when the clock runs out.",
        cta: "Start",
        href: "/register?mode=FULL_MOCK",
        pro: false,
      },
      {
        name: "Quick Run",
        meta: "50 questions · 30 minutes",
        body: "A shorter session for a commute or a free period. Same rules, less time.",
        cta: "Start",
        href: "/register?mode=QUICK_RUN",
        pro: false,
      },
      {
        name: "Mistake Vault",
        meta: "Your own wrong answers",
        body: "Every question you miss or skip comes back until you get it right. Master one and it leaves the vault.",
        cta: "Explore",
        href: "/register?mode=MISTAKE_VAULT",
        pro: true,
      },
    ],
    syllabusTag: "Syllabus coverage",
    syllabusTitle: "10 subjects, every question explained.",
    syllabusSub: "How the question bank is spread across subjects, so you know where to practise next.",
    syllabusQuestions: (n: number) => `${n} questions`,
    syllabusLoading: "Loading the question bank…",
    featuresTag: "Why Dhrubik",
    featuresTitle: "Serious about the exam, so you can be too.",
    features: [
      {
        title: "A clock you can't argue with",
        body: "The timer lives on the server. Refresh, lose signal, close the tab — your answers are saved and the exam ends when it should.",
      },
      {
        title: "A study coach on your results",
        body: "A plain-language explanation for every question you missed, a weakness report and a 7-day plan built from real exam modes.",
      },
      {
        title: "Weakness analysis by subject",
        body: "See accuracy per subject and the topics that keep costing marks, laid out in charts on every result page.",
      },
      {
        title: "Built for the phone in your pocket",
        body: "Question palette, mark-for-review and thumb-sized answering. Bangla and English throughout.",
      },
    ],
    previewTag: "A glimpse of the product",
    previewCards: [
      { title: "Results & analytics", line1: "Accuracy by subject", line2: "Weakest topics first" },
      { title: "Mistake Vault", line1: "Missed questions return", line2: "Mastered ones graduate" },
      { title: "7-day study plan", line1: "Day-by-day tasks", line2: "Progress tracking" },
    ],
    howTag: "How it works",
    howTitle: "From sign-up to a study plan in one sitting.",
    steps: [
      ["Create a free account", "About a minute, no card. Pick your target BCS batch so your plan fits."],
      ["Sit a mock or a quick run", "Answer, flag what you're unsure of, and let the clock run. It submits itself when time is up."],
      ["Fix what you missed", "See your score by subject and topic, retry your mistakes, and follow the study plan."],
    ],
    plansTag: "Plans & pricing",
    plansTitle: "Start free. Go Pro when the exam gets close.",
    plansSub: `${PRO_PRICE_LABEL} / ${PRO_DURATION_DAYS} days — bKash, Nagad or card.`,
    freePlan: {
      name: "Free",
      note: "For trying it out",
      price: "৳0",
      period: "Free forever",
      items: ["One Full Mock every day", "One Quick Run every day", "Scores by subject with explanations"],
      cta: "Create a free account",
    },
    proPlan: {
      name: "Pro",
      note: "For the run-up to exam day",
      price: PRO_PRICE_LABEL,
      period: `per ${PRO_DURATION_DAYS} days`,
      badge: "Most popular",
      items: ["Unlimited mocks and quick runs", "Mistake Vault retries", "AI explanations and study plans"],
      cta: "Go Pro",
    },
    compare: [
      ["Daily mocks", "1 Full Mock + 1 Quick Run", "Unlimited"],
      ["Mistake Vault", "—", "Unlimited retries"],
      ["Study plan", "Subject-wise scores", "Personal 7-day plan"],
      ["Simpler explanations", "Detailed explanation", "AI simple explanation"],
    ],
    compareHead: ["Feature", "Free", "Pro"],
    refund: `Launch offer: Pro can be activated without a card until the payment gateway goes live. Once live, a ${PRO_REFUND_DAYS}-day refund policy applies.`,
    testimonialsTag: "From students",
    testimonialsTitle: "Real experiences, never invented reviews.",
    testimonialsBody:
      "We don't write fake testimonials. As soon as our first cohort agrees to share their experience, it will appear here. Using the beta? Tell us at",
    faqTag: "FAQ",
    faqTitle: "Questions you might have.",
    faqSub: "Short answers to the questions students ask most about exams, payment and data.",
    faqHelp: "Still have a question? Email",
    faqs: [
      ["How does negative marking work?", "Correct answers score +1, wrong answers −0.5 and unanswered questions 0. You pass at 40% of the maximum score."],
      ["Do the questions follow the BCS Preliminary syllabus?", "Yes — questions are organised around the 10 subjects: Bangla, English, Bangladesh Affairs, International Affairs, Geography & Environment, General Science, Computer & ICT, Mathematical Reasoning, Mental Ability and Ethics & Good Governance."],
      ["How do I pay?", "bKash, Nagad or card will be supported. Until the gateway goes live, Pro can be activated under the launch offer without a card."],
      ["Can I cancel or get a refund?", "You can request a refund within the stated window after your first Pro purchase. Renewal is not automatic — after 30 days you return to Free on your own."],
      ["Does it work offline?", "The exam timer runs on the server, so mocks need a connection. Your answers are saved on every tap, so once the network returns you can pick up exactly where you left off."],
      ["How safe is my data?", "Passwords are hashed, cookies are HttpOnly and SameSite-protected, and your answers and results are visible only to your own account."],
    ],
    finalTitle: "Your next mock is waiting.",
    finalSub: "Start today — your first day's mock is completely free.",
    finalCta: "Create a free account",
    footerTagline: "A mock-test platform for BCS Preliminary preparation.",
    footerProduct: "Product",
    footerLegal: "Legal & contact",
    footerLinks: [
      ["About Dhrubik", "#about"],
      ["Practice modes", "#modes"],
      ["Plans & pricing", "#plans"],
      ["FAQ", "#faq"],
    ],
    footerLegalLinks: [
      ["Privacy policy", "/privacy"],
      ["Terms", "/terms"],
      ["Refund policy", "/refund"],
      ["Contact", `mailto:${SUPPORT_EMAIL}`],
    ],
    rights: "All rights reserved. Built in Bangladesh for BCS aspirants.",
    language: "Language",
    mockLabel: "Full Mock",
    mockQ: "Who wrote the poetry collection ‘Gitanjali’?",
    mockOptions: ["Jasimuddin", "Kazi Nazrul Islam", "Rabindranath Tagore", "Jibanananda Das"],
    mockPalette: "Question palette",
    mockChip: "100 questions",
    mockHint: "Time left",
    mockExplanation: "Rabindranath Tagore wrote ‘Gitanjali’.",
    mockCorrect: "+1 Correct!",
    mockWrong: "Wrong answer · −0.5",
    mockTryAgain: "Try again",
    mockCta: "Create a free account for more questions",
    dailyTag: "Today's question",
    dailyTitle: "One question a day, one step a day.",
    dailyQ: "Who wrote the poem ‘Bidrohi’?",
    dailyOptions: ["Michael Madhusudan Dutt", "Sukanta Bhattacharya", "Farrukh Ahmed", "Kazi Nazrul Islam"],
    dailyShow: "Show answer",
    dailyHide: "Hide answer",
    dailyAnswer: "Correct answer: D · Kazi Nazrul Islam",
    dailyExplanation: "The poem is part of the collection ‘Agnibeena’.",
    streakTitle: "Build a streak",
    streakBody: "Answer today's question to keep a streak going. Create an account and your streak and progress are saved on your dashboard.",
    streakCta: "Start your streak",
    vsTag: "Comparison",
    vsTitle: "Same preparation, different tools.",
    vsSub: "An honest comparison — where another tool does better, we say so.",
    vsHead: ["", "Dhrubik", "Coaching guides / books", "PDF question apps"],
    vsRows: [
      ["Server-side timed mock", "Yes", "No", "No"],
      ["Wrong answers return until mastered", "Yes", "No", "Sometimes"],
      ["Bangla explanation for every question", "Yes", "Varies by book", "Varies by app"],
      ["Price", "৳199 / 30 days", "Book price", "Free or paid"],
    ],
    qualityTag: "Question quality",
    qualityTitle: "Not just a count — every question mapped and explained.",
    qualitySub: "Questions are organised under the 10 BCS Preliminary subjects, and each one comes with an explanation.",
    qualitySampleLabel: "Sample explanation",
    qualityMapping: "Bangla Language & Literature → Literature",
    qualityNote: "When new questions are added they are mapped to a subject and topic.",
    installTag: "Install on your phone",
    installTitle: "Add it to your home screen and use it like an app.",
    installSub: "Installing opens it full-screen, and you can turn on exam notifications if you want them.",
    installStep1: "Open your browser menu",
    installStep2: "Choose “Add to Home Screen” or “Install app”",
    installStep3: "Open Dhrubik from your home screen",
    installButton: "Install app",
  },
} as const;

/** A still frame of the exam screen, built in CSS so it always matches the real UI. */
function ExamPreview({ copy }: { copy: (typeof COPY)["bn"] | (typeof COPY)["en"] }) {
  const [seconds, setSeconds] = useState(42 * 60 + 17);
  const [selected, setSelected] = useState<number | null>(null);
  const touched = useRef(false);
  const correctIndex = 2;
  const isCorrect = selected === correctIndex;
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((value) => (value > 0 ? value - 1 : 42 * 60 + 17)), 1000);
    return () => window.clearInterval(id);
  }, []);
  // After a beat, the demo picks the right option on its own — unless the visitor already clicked.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setTimeout(() => {
      if (!touched.current) setSelected(correctIndex);
    }, 1200);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="motion-float rounded-card border border-line bg-surface shadow-[0_24px_60px_-24px_rgba(13,18,16,0.35)]">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <Logo className="h-5" />
          <span className="hidden text-xs font-medium text-muted sm:inline">{copy.mockLabel}</span>
        </div>
        <span className="tnum inline-flex min-h-9 items-center gap-1.5 rounded-full bg-cherry-soft px-3 text-sm font-semibold text-cherry">
          <Timer className="size-4" aria-hidden /> {`${Math.floor(seconds / 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`}
        </span>
      </div>

      <div className="grid gap-px bg-line md:grid-cols-[1fr_11rem]">
        <div className="flex flex-col gap-4 bg-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-moss-deep">
              {copy === COPY.bn ? "বাংলা ভাষা ও সাহিত্য" : "Bangla Language & Literature"}
            </span>
            <span className="tnum text-sm text-muted">18 / 100</span>
          </div>
          <p className="bn text-lg font-semibold">{copy.mockQ}</p>
          <ul className="flex flex-col gap-2">
            {copy.mockOptions.map((option, i) => {
              const chosen = selected === i;
              const revealCorrect = selected !== null && i === correctIndex;
              const revealWrong = chosen && i !== correctIndex;
              return (
                <li key={option}>
                  <button
                    type="button"
                    onClick={() => {
                      touched.current = true;
                      setSelected(i);
                    }}
                    aria-pressed={chosen}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 text-left text-sm transition-[border-color,background-color,transform] duration-150 active:scale-[0.99] ${
                      revealCorrect
                        ? "border-moss bg-moss-soft"
                        : revealWrong
                          ? "border-cherry bg-cherry-soft"
                          : "border-line-strong hover:border-ink"
                    }`}
                  >
                    <span className="tnum font-semibold text-muted">{["A", "B", "C", "D"][i]}</span>
                    <span className="bn flex-1">{option}</span>
                    {revealCorrect && <Check className="size-4 text-moss-deep" aria-hidden />}
                    {revealWrong && <X className="size-4 text-cherry" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
          {selected !== null && (
            <div
              role="status"
              className={`rounded-xl border p-3 text-sm ${isCorrect ? "border-moss/40 bg-moss-soft/60" : "border-cherry/30 bg-cherry-soft/60"}`}
            >
              <p className={`font-semibold ${isCorrect ? "text-moss-deep" : "text-cherry"}`}>{isCorrect ? copy.mockCorrect : copy.mockWrong}</p>
              <p className="mt-1 text-ink-soft">{copy.mockExplanation}</p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {!isCorrect && (
                  <button type="button" onClick={() => setSelected(null)} className="text-xs font-semibold text-ink underline underline-offset-4">
                    {copy.mockTryAgain}
                  </button>
                )}
                <Link href="/register" className="inline-flex items-center gap-1 text-xs font-semibold text-moss-deep underline underline-offset-4">
                  {copy.mockCta} <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </div>
          )}
        </div>

        <div className="hidden flex-col gap-2 border-l border-line bg-paper p-3 md:flex">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs font-semibold text-muted">{copy.mockPalette}</span>
            <span className="rounded-full bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-soft">{copy.mockChip}</span>
          </div>
          <div className="relative">
            <div className="grid grid-cols-10 gap-[3px]" aria-hidden>
              {Array.from({ length: 100 }, (_, i) => (
                <span
                  key={i}
                  className={`tnum flex aspect-square items-center justify-center rounded-[3px] text-[7px] font-semibold ${i < 34 ? "motion-palette-cell" : ""} ${
                    i === 5
                      ? "bg-amber text-white"
                      : i === 17
                        ? "bg-moss text-white ring-2 ring-amber ring-inset"
                        : i < 34
                          ? "bg-moss text-white"
                          : "border border-line-strong text-muted"
                  }`}
                  style={i < 34 ? { animationDelay: `${i * 12}ms` } : undefined}
                >
                  {i + 1}
                </span>
              ))}
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-paper to-transparent" />
          </div>
        </div>
      </div>
    </div>
  );
}

function PreviewCard({ kind }: { kind: 0 | 1 | 2 }) {
  if (kind === 0) {
    return (
      <div className="rounded-2xl border border-white/15 bg-surface p-4 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">Accuracy by subject</span>
          <BarChart3 className="size-4 text-moss-deep" aria-hidden />
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {[82, 64, 48, 36].map((w, i) => (
            <div key={w} className="flex items-center gap-2">
              <span className="h-1.5 w-14 rounded-full bg-line" />
              <span className={`h-2 flex-1 rounded-full ${i < 2 ? "bg-moss" : i === 2 ? "bg-amber" : "bg-cherry"}`} style={{ width: `${w}%`, maxWidth: `${w}%` }} />
              <span className="tnum w-8 text-right text-[10px] text-muted">{w}%</span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (kind === 1) {
    return (
      <div className="rounded-2xl border border-white/15 bg-surface p-4 text-ink">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-muted">Mistake Vault</span>
          <RotateCcw className="size-4 text-moss-deep" aria-hidden />
        </div>
        <ul className="mt-3 flex flex-col gap-2 text-xs">
          {["২৩টি প্রশ্ন বাকি", "১২টি আয়ত্ত", "আজকের রিট্রাই"].map((t, i) => (
            <li key={t} className="flex items-center justify-between rounded-lg border border-line px-2.5 py-2">
              <span>{t}</span>
              <span className={`size-2 rounded-full ${i === 0 ? "bg-cherry" : i === 1 ? "bg-moss" : "bg-amber"}`} />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-white/15 bg-surface p-4 text-ink">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-muted">7-day plan</span>
        <Target className="size-4 text-moss-deep" aria-hidden />
      </div>
      <div className="mt-3 grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className={`flex aspect-square items-center justify-center rounded-md text-[10px] font-semibold ${i < 3 ? "bg-moss text-white" : "bg-paper text-muted"}`}>
            D{i + 1}
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-soft">দিন ১ · দুর্বল টপিক রিভিশন</p>
      <p className="mt-1 text-[11px] text-muted">✓ ৩টি কাজ সম্পন্ন</p>
    </div>
  );
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

function toBnDigits(value: string | number) {
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/** Parses "১০০", "40%" or "100" into number + affixes; returns null for non-numeric labels like "+1 / −0.5". */
function parseCount(value: string) {
  const ascii = value.replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)));
  const match = ascii.match(/^(\D*?)(\d+)(.*)$/);
  return match ? { prefix: match[1], value: Number(match[2]), suffix: match[3] } : null;
}

/** Counts up on first view. Respects prefers-reduced-motion and uses Bangla numerals for bn. */
function CountUp({ value, lang, prefix = "", suffix = "" }: { value: number; lang: "bn" | "en"; prefix?: string; suffix?: string }) {
  const [shown, setShown] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      setShown(value);
      return;
    }
    let raf = 0;
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const begin = performance.now();
      const duration = 700;
      const step = (now: number) => {
        const p = Math.min(1, (now - begin) / duration);
        setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);
  return (
    <span ref={ref}>
      {prefix}
      {lang === "bn" ? toBnDigits(shown) : shown}
      {suffix}
    </span>
  );
}

type DailyItem = { q: string; options: [string, string, string, string]; answer: number; explanation: string };

const DAILY_BANK: { bn: DailyItem; en: DailyItem }[] = [
  {
    bn: {
      q: "‘বিদ্রোহী’ কবিতার কবি কে?",
      options: ["মাইকেল মধুসূদন দত্ত", "সুকান্ত ভট্টাচার্য", "ফররুখ আহমদ", "কাজী নজরুল ইসলাম"],
      answer: 3,
      explanation: "‘বিদ্রোহী’ কবিতাটি কাজী নজরুল ইসলামের ‘অগ্নিবীণা’ কাব্যের অন্তর্ভুক্ত।",
    },
    en: {
      q: "Who wrote the poem ‘Bidrohi’?",
      options: ["Michael Madhusudan Dutt", "Sukanta Bhattacharya", "Farrukh Ahmed", "Kazi Nazrul Islam"],
      answer: 3,
      explanation: "‘Bidrohi’ is part of Kazi Nazrul Islam's collection ‘Agnibeena’.",
    },
  },
  {
    bn: {
      q: "‘গীতাঞ্জলি’ কাব্যগ্রন্থের রচয়িতা কে?",
      options: ["জসীমউদ্‌দীন", "কাজী নজরুল ইসলাম", "রবীন্দ্রনাথ ঠাকুর", "জীবনানন্দ দাশ"],
      answer: 2,
      explanation: "রবীন্দ্রনাথ ঠাকুর ‘গীতাঞ্জলি’ রচনা করেন এবং ১৯১৩ সালে নোবেল পুরস্কার পান।",
    },
    en: {
      q: "Who wrote the poetry collection ‘Gitanjali’?",
      options: ["Jasimuddin", "Kazi Nazrul Islam", "Rabindranath Tagore", "Jibanananda Das"],
      answer: 2,
      explanation: "Rabindranath Tagore wrote ‘Gitanjali’ and won the Nobel Prize in 1913.",
    },
  },
  {
    bn: {
      q: "ঐতিহাসিক ছয় দফা কবে ঘোষিত হয়?",
      options: ["১৯৪৮ সালের ১১ মার্চ", "১৯৫২ সালের ২১ ফেব্রুয়ারি", "১৯৬৬ সালের ৭ জুন", "১৯৭১ সালের ২৬ মার্চ"],
      answer: 2,
      explanation: "শেখ মুজিবুর রহমান ১৯৬৬ সালের ৭ জুন ছয় দফা দাবি ঘোষণা করেন।",
    },
    en: {
      q: "When was the historic Six-Point Demand announced?",
      options: ["11 March 1948", "21 February 1952", "7 June 1966", "26 March 1971"],
      answer: 2,
      explanation: "Sheikh Mujibur Rahman announced the Six-Point Demand on 7 June 1966.",
    },
  },
  {
    bn: {
      q: "‘সংবাদ’ শব্দের সন্ধি বিচ্ছেদ কোনটি?",
      options: ["সং + বাদ", "সम् + বাদ", "সংবাদ + অ", "স + নবাদ"],
      answer: 0,
      explanation: "‘সংবাদ’ = সং + বাদ (ব্যঞ্জনসন্ধি)।",
    },
    en: {
      q: "What is the correct breakdown (sandhi) of the word ‘Sangbad’?",
      options: ["Song + bad", "Som + bad", "Sangbad + a", "So + nobad"],
      answer: 0,
      explanation: "‘Sangbad’ breaks down as ‘Song + bad’ (consonant sandhi).",
    },
  },
  {
    bn: {
      q: "বাংলাদেশের সংবিধান কবে কার্যকর হয়?",
      options: ["১৯৭২ সালের ৪ নভেম্বর", "১৯৭২ সালের ১৬ ডিসেম্বর", "১৯৭১ সালের ২৬ মার্চ", "১৯৭৩ সালের ৭ মার্চ"],
      answer: 1,
      explanation: "সংবিধান ১৯৭২ সালের ৪ নভেম্বর গৃহীত হয় এবং ১৬ ডিসেম্বর কার্যকর হয়।",
    },
    en: {
      q: "When did the Constitution of Bangladesh come into effect?",
      options: ["4 November 1972", "16 December 1972", "26 March 1971", "7 March 1973"],
      answer: 1,
      explanation: "It was adopted on 4 November 1972 and came into effect on 16 December 1972.",
    },
  },
];

function DailyQuestion({ copy, lang }: { copy: (typeof COPY)["bn"] | (typeof COPY)["en"]; lang: "bn" | "en" }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [item, setItem] = useState<DailyItem>(DAILY_BANK[0][lang]);
  useEffect(() => {
    const index = Math.floor(Date.now() / 86_400_000) % DAILY_BANK.length;
    const id = window.setTimeout(() => {
      setItem(DAILY_BANK[index][lang]);
      setSelected(null);
      setOpen(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, [lang]);
  const revealed = open || selected !== null;
  const shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("https://dhrubik.app")}&quote=${encodeURIComponent(`${item.q} — Dhrubik`)}`;
  return (
    <section aria-label={copy.dailyTag} data-reveal className="border-b border-line bg-paper">
      <div className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr] md:py-12">
        <div className="rounded-card border border-line bg-surface p-5 md:p-6">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{copy.dailyTag}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight md:text-2xl">{copy.dailyTitle}</h2>
          <p className="bn mt-4 text-lg font-semibold">{item.q}</p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {item.options.map((option, i) => {
              const chosen = selected === i;
              const revealCorrect = revealed && i === item.answer;
              const revealWrong = chosen && i !== item.answer;
              return (
                <li key={option}>
                  <button
                    type="button"
                    onClick={() => setSelected(i)}
                    aria-pressed={chosen}
                    className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-3 text-left text-sm transition-[border-color,background-color,transform] duration-150 active:scale-[0.99] ${
                      revealCorrect
                        ? "border-moss bg-moss-soft"
                        : revealWrong
                          ? "border-cherry bg-cherry-soft"
                          : "border-line-strong hover:border-ink"
                    }`}
                  >
                    <span className="tnum font-semibold text-muted">{["A", "B", "C", "D"][i]}</span>
                    <span className="flex-1">{option}</span>
                    {revealCorrect && <Check className="size-4 shrink-0 text-moss-deep" aria-hidden />}
                    {revealWrong && <X className="size-4 shrink-0 text-cherry" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={revealed}
              className="text-sm font-semibold text-moss-deep underline underline-offset-4"
            >
              {revealed ? copy.dailyHide : copy.dailyShow}
            </button>
            <a
              href={shareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft underline underline-offset-4 hover:text-ink"
            >
              {lang === "bn" ? "ফেসবুকে শেয়ার করুন" : "Share on Facebook"}
            </a>
          </div>
          {revealed && (
            <div role="region" aria-label={copy.dailyAnswer} className="toast-in mt-3 rounded-xl border border-moss/30 bg-moss-soft/60 p-3 text-sm">
              <p className="font-semibold text-moss-deep">
                {lang === "bn"
                  ? `সঠিক উত্তর: ${["A", "B", "C", "D"][item.answer]} · ${item.options[item.answer]}`
                  : `Correct answer: ${["A", "B", "C", "D"][item.answer]} · ${item.options[item.answer]}`}
              </p>
              <p className="mt-1 text-ink-soft">{item.explanation}</p>
            </div>
          )}
        </div>
        <div className="flex flex-col justify-center rounded-card border border-line bg-ink p-5 text-white md:p-6">
          <h3 className="text-xl font-semibold tracking-tight">{copy.streakTitle}</h3>
          <p className="mt-2 text-[15px] leading-relaxed text-white/75">{copy.streakBody}</p>
          <Link href="/register" className={buttonClasses("secondary", "md", "mt-5 self-start border-white/30 bg-white text-ink hover:border-white")}>
            {copy.streakCta} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

function InstallSection({ copy, lang }: { copy: (typeof COPY)["bn"] | (typeof COPY)["en"]; lang: "bn" | "en" }) {
  const { state, promptInstall } = useInstallPrompt();
  const [busy, setBusy] = useState(false);
  const installed = state.kind === "standalone";
  const canPrompt = state.kind === "promptable";
  return (
    <section data-reveal aria-label={copy.installTag} className="border-t border-line bg-surface">
      <div className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-14 sm:px-6 md:grid-cols-[1fr_1fr] md:items-center md:py-20">
        <div>
          <p className="eyebrow text-sm font-semibold text-moss-deep">{copy.installTag}</p>
          <h2 className="mt-2 max-w-lg text-2xl font-bold tracking-tight md:text-3xl">{copy.installTitle}</h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">{copy.installSub}</p>
        </div>
        <div className="rounded-card border border-line bg-paper p-5 md:p-6">
          <ol className="flex flex-col gap-3 text-sm">
            {[copy.installStep1, copy.installStep2, copy.installStep3].map((step, i) => (
              <li key={step} className="flex items-start gap-3">
                <span className="tnum flex size-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
                <span className="pt-0.5 text-ink-soft">{step}</span>
              </li>
            ))}
          </ol>
          {!installed && canPrompt && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                void promptInstall().finally(() => setBusy(false));
              }}
              className={buttonClasses("primary", "md", "mt-5")}
            >
              <Smartphone className="size-4" aria-hidden /> {copy.installButton}
            </button>
          )}
          {installed && <p className="mt-4 text-sm font-semibold text-moss-deep">{lang === "bn" ? "ইনস্টল হয়ে গেছে ✓" : "Installed ✓"}</p>}
        </div>
      </div>
    </section>
  );
}

function FaqAccordion({ faqs }: { faqs: readonly (readonly [string, string])[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  return (
    <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface shadow-[0_1px_2px_rgba(13,18,16,0.04)]">
      {faqs.map(([q, a], i) => {
        const open = openIndex === i;
        return (
          <div key={q} className={open ? "bg-paper/60" : ""}>
            <button
              type="button"
              onClick={() => setOpenIndex(open ? null : i)}
              aria-expanded={open}
              aria-controls={`faq-panel-${i}`}
              className="group flex min-h-16 w-full cursor-pointer items-center justify-between gap-5 px-5 py-4 text-left text-base font-semibold leading-snug sm:px-6 sm:text-[17px]"
            >
              <span className={open ? "text-ink" : ""}>{q}</span>
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors ${open ? "border-ink bg-ink text-white" : "group-hover:border-line-strong"}`}>
                <ChevronDown className={`size-4 transition-transform duration-300 ${open ? "rotate-180" : ""}`} aria-hidden />
              </span>
            </button>
            <div id={`faq-panel-${i}`} className="faq-panel" data-open={open}>
              <div>
                <p className="max-w-3xl px-5 pb-5 text-[15px] leading-relaxed text-ink-soft sm:px-6">{a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const SECTION_IDS = ["modes", "syllabus", "features", "how", "plans", "faq"] as const;

function useActiveSection(ids: readonly string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const sections = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: [0.05, 0.25, 0.5] },
    );
    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

export default function Home() {
  const { status } = useAuth();
  const router = useRouter();
  const { lang } = useLang();
  const c = COPY[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [subjects, setSubjects] = useState<SubjectSummary[] | null>(null);
  const [aiEnabled, setAiEnabled] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [usage, setUsage] = useState<{ mocksTaken: number; questionsAnswered: number } | null>(null);
  const activeSection = useActiveSection(SECTION_IDS);
  const navRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Slide a single highlight pill under the active nav link.
  useEffect(() => {
    const measure = () => {
      const index = c.nav.findIndex(([, href]) => href === `#${activeSection}`);
      const el = index >= 0 ? navRefs.current[index] : null;
      setPill(el ? { left: el.offsetLeft + 12, width: Math.max(0, el.offsetWidth - 24) } : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [activeSection, lang, c.nav]);

  function handlePreviewMove(e: React.MouseEvent<HTMLDivElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: Math.max(-6, Math.min(6, nx * 12)), y: Math.max(-6, Math.min(6, ny * 12)) });
  }

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") return;
    const elements = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 },
    );
    elements.forEach((element) => {
      element.classList.add("motion-reveal");
      observer.observe(element);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (status === "authed") router.replace("/dashboard");
  }, [status, router]);

  useEffect(() => {
    let cancelled = false;
    void api
      .get<{ subjects: SubjectSummary[] }>("/questions/subjects")
      .then((r) => {
        if (!cancelled) setSubjects(r.subjects);
      })
      .catch(() => {
        if (!cancelled) setSubjects([]);
      });
    void api
      .get<{ aiEnabled?: boolean }>("/health")
      .then((r) => {
        if (!cancelled) setAiEnabled(Boolean(r.aiEnabled));
      })
      .catch(() => {});
    void api
      .get<{ mocksTaken: number; questionsAnswered: number }>("/stats/public")
      .then((r) => {
        if (!cancelled) setUsage(r);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const totalQuestions = subjects?.reduce((n, s) => n + s.questionCount, 0) ?? 0;
  const officialQuestions = subjects?.reduce((n, s) => n + (s.officialCount ?? 0), 0) ?? 0;
  const sampleQuestions = subjects?.reduce((n, s) => n + (s.sampleCount ?? 0), 0) ?? 0;
  // Say exactly what is in the bank: official questions and clearly-marked sample questions.
  const questionCountLabel =
    totalQuestions > 0
      ? officialQuestions > 0
        ? lang === "bn"
          ? `${officialQuestions}টি অফিসিয়াল ও ${sampleQuestions}টি নমুনা প্রশ্ন`
          : `${officialQuestions} official and ${sampleQuestions} sample questions`
        : lang === "bn"
          ? `${totalQuestions}টি নমুনা প্রশ্ন`
          : `${totalQuestions} sample questions`
      : lang === "bn"
        ? "প্রশ্ন ও সরাসরি পরীক্ষার মোড"
        : "questions and real exam modes";
  const subjectCount = subjects && subjects.length > 0 ? subjects.length : 10;
  const features = c.features.map((f, i) =>
    i === 1 && !aiEnabled
      ? {
          ...f,
          title: lang === "bn" ? "ফলাফলের ওপর স্টাডি কোচ" : "A study coach on your results",
        }
      : f,
  );
  // Only advertise AI when Gemini is actually configured on the server.
  const proPlan = aiEnabled
    ? c.proPlan
    : {
        ...c.proPlan,
        items:
          lang === "bn"
            ? ["আনলিমিটেড মক ও কুইক রান", "Mistake Vault রিট্রাই", "সহজ ব্যাখ্যা ও স্টাডি প্ল্যান"]
            : ["Unlimited mocks and quick runs", "Mistake Vault retries", "Simple explanations and a study plan"],
      };
  const compareRows = aiEnabled
    ? c.compare
    : c.compare.map((row, i) =>
        i === c.compare.length - 1
          ? [row[0], row[1], lang === "bn" ? "সহজ ব্যাখ্যা" : "Simple explanation"]
          : row,
      );

  const heroWords = c.heroTitle.split(" ");

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollProgress />
      {/* Sticky header */}
      <header
        className={`sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur transition-shadow duration-200 supports-[backdrop-filter]:bg-paper/70 ${
          scrolled ? "shadow-[0_6px_20px_-14px_rgba(13,18,16,0.35)]" : ""
        }`}
      >
        <div
          className={`mx-auto flex w-full max-w-7xl items-center justify-between gap-1.5 px-4 transition-[height] duration-200 sm:gap-3 sm:px-6 ${
            scrolled ? "h-14" : "h-16"
          }`}
        >
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Dhrubik home">
            <span className="logo-pulse">
              <Logo className="h-6 sm:h-8" />
            </span>
          </Link>
          <nav aria-label="Landing" className="relative hidden items-center gap-1 lg:flex">
            {c.nav.map(([label, href], i) => {
              const id = href.slice(1);
              const active = activeSection === id;
              return (
                <a
                  key={href}
                  ref={(el) => {
                    navRefs.current[i] = el;
                  }}
                  href={href}
                  aria-current={active ? "true" : undefined}
                  className={`nav-underline rounded-full px-3 py-2 text-sm font-medium transition-colors ${
                    active ? "text-ink" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {label}
                </a>
              );
            })}
            <span
              aria-hidden
              className="absolute bottom-0.5 left-0 h-0.5 rounded-full bg-moss transition-[transform,width,opacity] duration-300 ease-out"
              style={{ width: pill?.width ?? 0, transform: `translateX(${pill?.left ?? 0}px)`, opacity: pill ? 1 : 0 }}
            />
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <LangToggle />
            <Link href="/login" className={`${buttonClasses("ghost", "sm")} max-sm:hidden`}>
              {c.login}
            </Link>
            <Link href="/register" className={`${buttonClasses("primary", "sm")} max-sm:hidden`}>
              {c.start}
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="flex size-11 items-center justify-center rounded-full text-ink hover:bg-ink/5 lg:hidden"
              aria-label={c.menu}
              aria-expanded={menuOpen}
            >
              <span className="relative block size-5">
                <Menu
                  className={`absolute inset-0 size-5 transition-[opacity,transform] duration-200 ${menuOpen ? "scale-50 rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"}`}
                  aria-hidden
                />
                <X
                  className={`absolute inset-0 size-5 transition-[opacity,transform] duration-200 ${menuOpen ? "scale-100 rotate-0 opacity-100" : "scale-50 -rotate-90 opacity-0"}`}
                  aria-hidden
                />
              </span>
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="menu-in border-t border-line bg-paper px-4 py-4 lg:hidden">
            <nav aria-label="Mobile landing" className="motion-stagger flex flex-col gap-1">
              {c.nav.map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center rounded-xl px-3 text-base font-medium text-ink-soft hover:bg-ink/5"
                >
                  {label}
                </a>
              ))}
            </nav>
            <div className="motion-stagger mt-3 flex flex-col gap-2 border-t border-line pt-3">
              <Link href="/login" onClick={() => setMenuOpen(false)} className={buttonClasses("secondary", "md", "w-full")}>
                {c.login}
              </Link>
              <Link href="/register" onClick={() => setMenuOpen(false)} className={buttonClasses("primary", "md", "w-full")}>
                {c.start} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Hero */}
      <section className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 pt-10 pb-14 sm:px-6 md:grid-cols-[1.05fr_1fr] md:gap-12 md:pt-16 md:pb-24">
        <div>
          <p className="eyebrow is-visible motion-enter bn mt-4 text-sm font-semibold tracking-wide text-muted">
            {c.heroKicker}
            <span aria-hidden className="mx-2 font-normal">·</span>
            <span className="font-normal">{c.heroTag}</span>
          </p>
          <h1 className="mt-2 text-[2rem] leading-[1.1] font-bold tracking-[-0.035em] sm:text-5xl sm:leading-[1.05] md:text-6xl">
            {heroWords.map((word, i) => (
              <span key={`${lang}-${i}`} className="hero-word" style={{ animationDelay: `${70 + i * 55}ms` }}>
                {word}
                {i < heroWords.length - 1 ? "\u00a0" : ""}
              </span>
            ))}
          </h1>
          <p className="motion-enter mt-5 max-w-xl text-base leading-relaxed text-ink-soft sm:mt-6 sm:text-lg" style={{ animationDelay: "220ms" }}>{c.heroSub}</p>
          <div className="motion-enter mt-8 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "300ms" }}>
            <Magnetic className="self-start sm:self-auto">
              <Link href="/register" className={buttonClasses("primary", "lg", "cta-shine")}>
                {c.heroCta} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Magnetic>
            <a href="#how" className={buttonClasses("secondary", "lg")}>
              {c.heroSecondary}
            </a>
          </div>
          <p className="motion-enter mt-4 flex items-center gap-2 text-sm text-muted" style={{ animationDelay: "240ms" }}>
            <Lock className="size-4 shrink-0" aria-hidden /> {c.heroNote}
          </p>
          <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="font-medium">{c.proofQuestions(questionCountLabel)}</span>
            <span aria-hidden>·</span>
            <span className="font-medium">{subjectCount === 10 ? c.proofSubjects : lang === "bn" ? `${subjectCount}টি বিষয়` : `${subjectCount} subjects`}</span>
            <span aria-hidden>·</span>
            <span className="font-medium">{c.proofExplanations}</span>
          </p>
        </div>
        <div className="motion-enter" style={{ animationDelay: "140ms" }} onMouseMove={handlePreviewMove} onMouseLeave={() => setTilt({ x: 0, y: 0 })}>
          <div className="transition-transform duration-200 ease-out" style={{ transform: `translate3d(${tilt.x}px, ${tilt.y}px, 0)` }}>
            <ExamPreview copy={c} />
          </div>
        </div>
      </section>

      {/* Trust / format strip */}
      <section aria-label="Exam format" data-reveal className="border-y border-line bg-surface">
        <dl className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-px bg-line md:grid-cols-4">
          {c.stats.map(([value, label]) => {
            const parsed = parseCount(value);
            return (
              <div key={label} className="bg-surface px-4 py-6 sm:px-6">
                <dt className="tnum text-2xl font-bold tracking-tight md:text-4xl">
                  {parsed ? <CountUp value={parsed.value} prefix={parsed.prefix} suffix={parsed.suffix} lang={lang} /> : value}
                </dt>
                <dd className="mt-1 text-sm text-muted">{label}</dd>
              </div>
            );
          })}
        </dl>
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-2 px-4 py-4 text-xs font-medium text-ink-soft sm:px-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1">
            <Clock className="size-3.5 text-moss-deep" aria-hidden /> {c.proofTimer}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1">
            <BookOpen className="size-3.5 text-moss-deep" aria-hidden /> {c.proofExplanations}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1">
            <ShieldCheck className="size-3.5 text-moss-deep" aria-hidden /> {c.proofQuestions(questionCountLabel)}
          </span>
        </div>
      </section>

      <DailyQuestion copy={c} lang={lang} />

      {/* Modes */}
      <section id="modes" data-reveal className="scroll-mt-20">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{c.modesTag}</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">{c.modesTitle}</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {c.modes.map((m, i) => {
              const icons = [BookOpen, Zap, RotateCcw] as const;
              const Icon = icons[i];
              return (
                <Link
                  key={m.name}
                  href={m.href}
                  className="group motion-card stagger-item flex flex-col rounded-card border border-line bg-surface p-6 transition-[border-color,box-shadow,transform] hover:border-ink hover:shadow-[0_18px_40px_-24px_rgba(13,18,16,0.35)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex size-11 items-center justify-center rounded-full bg-moss-soft text-moss-deep">
                      <Icon className="icon-pop size-5" aria-hidden />
                    </span>
                    {m.pro && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white">
                        <Crown className="size-3" aria-hidden /> Pro
                      </span>
                    )}
                  </div>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight">{m.name}</h3>
                  <p className="tnum mt-1 text-sm font-medium text-muted">{m.meta}</p>
                  <p className="mt-3 flex-1 text-[15px] leading-relaxed text-ink-soft">{m.body}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-moss-deep">
                    {m.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Syllabus coverage */}
      <section id="syllabus" data-reveal className="scroll-mt-20 border-t border-line bg-paper">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{c.syllabusTag}</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{c.syllabusTitle}</h2>
          <p className="mt-3 max-w-2xl text-ink-soft">{c.syllabusSub}</p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy={subjects === null}>
            {subjects === null
              ? Array.from({ length: 6 }, (_, i) => (
                  <li key={i} className="skeleton-shimmer h-[50px] rounded-xl" aria-hidden>
                    <span className="sr-only">{c.syllabusLoading}</span>
                  </li>
                ))
              : (subjects.length > 0 ? subjects : Object.keys(BN_SUBJECT).map((name, i) => ({ id: String(i), name, questionCount: 0 }))).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                    <span className="text-[15px] font-medium">{lang === "bn" ? (BN_SUBJECT[s.name] ?? s.name) : s.name}</span>
                    {s.questionCount > 0 && <span className="tnum shrink-0 text-xs font-semibold text-muted">{c.syllabusQuestions(s.questionCount)}</span>}
                  </li>
                ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section id="features" data-reveal className="scroll-mt-20 bg-ink text-white">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <p className="eyebrow text-sm font-semibold text-[#7fd1a6]">{c.featuresTag}</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{c.featuresTitle}</h2>
          <div className="mt-10 grid gap-px md:grid-cols-2 lg:grid-cols-4">
            {features.map((f, i) => {
              const icons = [Timer, Brain, TrendingDown, Smartphone] as const;
              const Icon = icons[i];
              return (
                <div key={f.title} className="stagger-item border-t border-white/15 py-6 md:px-6 md:py-2 first:md:pl-0 last:md:pr-0">
                  <Icon className="size-6" aria-hidden />
                  <h3 className="mt-4 text-xl font-semibold tracking-tight">{f.title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-white/75">{f.body}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-14">
            <p className="eyebrow text-sm font-semibold text-[#7fd1a6]">{c.previewTag}</p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {c.previewCards.map((p, i) => (
                <div key={p.title} className="stagger-item rounded-[1.75rem] border border-white/10 bg-white/5 p-3 pb-4">
                  <div className="px-3 pb-3 pt-1">
                    <p className="text-sm font-semibold">{p.title}</p>
                    <p className="text-xs text-white/60">
                      {p.line1} · {p.line2}
                    </p>
                  </div>
                  <PreviewCard kind={i as 0 | 1 | 2} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Question quality / sample explanation */}
      <section data-reveal aria-label={c.qualityTag} className="border-t border-line bg-paper">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-16 sm:px-6 md:grid-cols-[1fr_1.1fr] md:items-center md:py-20">
          <div>
            <p className="eyebrow text-sm font-semibold text-moss-deep">{c.qualityTag}</p>
            <h2 className="mt-2 max-w-lg text-3xl font-bold tracking-tight md:text-4xl">{c.qualityTitle}</h2>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-ink-soft">{c.qualitySub}</p>
            <p className="mt-4 max-w-lg text-sm text-muted">{c.qualityNote}</p>
          </div>
          <div className="rounded-card border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(13,18,16,0.04)] md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">{c.qualitySampleLabel}</span>
              <span className="rounded-full bg-moss-soft px-2.5 py-1 text-xs font-semibold text-moss-deep">{c.qualityMapping}</span>
            </div>
            <p className="bn mt-3 text-lg font-semibold">{c.mockQ}</p>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              {c.mockOptions.map((option, i) => (
                <li
                  key={option}
                  className={`flex min-h-10 items-center gap-2.5 rounded-xl border px-3 ${
                    i === 2 ? "border-moss bg-moss-soft" : "border-line"
                  }`}
                >
                  <span className="tnum font-semibold text-muted">{["A", "B", "C", "D"][i]}</span>
                  <span className="bn flex-1">{option}</span>
                  {i === 2 && <Check className="size-4 text-moss-deep" aria-hidden />}
                </li>
              ))}
            </ul>
            <p className="mt-4 rounded-xl border border-line bg-paper p-3 text-sm text-ink-soft">
              <span className="font-semibold text-ink">Why: </span>
              {c.mockExplanation}
            </p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" data-reveal className="scroll-mt-20 border-t border-line">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{c.howTag}</p>
          <h2 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{c.howTitle}</h2>
          <div className="relative mt-10">
            <svg
              aria-hidden
              viewBox="0 0 600 2"
              preserveAspectRatio="none"
              className="how-line pointer-events-none absolute top-[22px] left-[16.6%] hidden h-[2px] w-[66.8%] md:block"
            >
              <path d="M0 1 H600" fill="none" stroke="var(--color-line-strong)" strokeWidth="1" />
            </svg>
          <ol className="grid gap-8 md:grid-cols-3">
            {c.steps.map(([title, body], i) => {
              const icons = [Sparkles, Timer, Flag] as const;
              const Icon = icons[i];
              return (
                <li key={title} className="stagger-item flex gap-4 md:flex-col md:gap-3">
                  <div className="flex items-center gap-3">
                    <span className="tnum flex size-11 shrink-0 items-center justify-center rounded-full border border-line-strong text-sm font-semibold">
                      {i + 1}
                    </span>
                    <Icon className="size-5 text-moss-deep md:ml-auto" aria-hidden />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="plans" data-reveal className="scroll-mt-20 border-t border-line">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{c.plansTag}</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">{c.plansTitle}</h2>
          <p className="mt-3 text-ink-soft">{c.plansSub}</p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {[c.freePlan, proPlan].map((p, i) => {
              const featured = i === 1;
              const badge = "badge" in p ? p.badge : null;
              return (
                <div
                  key={p.name}
                  className={`stagger-item flex flex-col rounded-card border p-6 md:p-8 ${featured ? "pro-card border-ink bg-ink text-white" : "border-line bg-surface"}`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h3 className="text-2xl font-bold tracking-tight">{p.name}</h3>
                    {badge && <span className="rounded-full bg-moss px-2.5 py-0.5 text-xs font-semibold">{badge}</span>}
                  </div>
                  <p className={`mt-2 ${featured ? "text-white/70" : "text-ink-soft"}`}>{p.note}</p>
                  <div className="mt-5 flex items-baseline gap-2">
                    <span className="tnum text-4xl font-bold tracking-tight">{p.price}</span>
                    <span className={`text-sm ${featured ? "text-white/70" : "text-muted"}`}>{p.period}</span>
                  </div>
                  <ul className="mt-6 flex flex-col gap-3">
                    {p.items.map((item) => (
                      <li key={item} className="flex items-start gap-3 text-[15px]">
                        <Check className={`mt-0.5 size-4 shrink-0 ${featured ? "text-[#7fd1a6]" : "text-moss-deep"}`} aria-hidden />
                        <span className={featured ? "text-white/90" : ""}>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-8">
                    <Link
                      href={featured ? "/upgrade" : "/register"}
                      className={buttonClasses(featured ? "primary" : "secondary", "lg", `w-full ${featured ? "bg-white text-ink hover:bg-white/90" : ""}`)}
                    >
                      {p.cta}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 overflow-hidden rounded-card border border-line bg-surface">
            {/* Phones: each comparison row reads as a small two-column card. */}
            <ul className="divide-y divide-line sm:hidden">
              {compareRows.map(([feature, free, pro]) => (
                <li key={feature} className="px-4 py-3.5">
                  <p className="font-semibold">{feature}</p>
                  <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted">{c.compareHead[1].toUpperCase()}</dt>
                      <dd className="mt-0.5 text-muted">{free}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted">{c.compareHead[2].toUpperCase()}</dt>
                      <dd className="mt-0.5 font-semibold">{pro}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-left text-sm sm:table">
              <thead className="bg-paper text-xs font-semibold tracking-[0.12em] text-muted">
                <tr>
                  {c.compareHead.map((h) => (
                    <th key={h} className="px-4 py-3">
                      {h.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {compareRows.map(([feature, free, pro]) => (
                  <tr key={feature}>
                    <th scope="row" className="px-4 py-3 font-medium">
                      {feature}
                    </th>
                    <td className="px-4 py-3 text-muted">{free}</td>
                    <td className="px-4 py-3 font-semibold">{pro}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-sm text-muted">{c.refund}</p>
        </div>
      </section>

      {/* Honest comparison strip */}
      <section data-reveal aria-label={c.vsTag} className="border-t border-line bg-paper">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-20">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{c.vsTag}</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight md:text-4xl">{c.vsTitle}</h2>
          <p className="mt-3 max-w-2xl text-ink-soft">{c.vsSub}</p>
          <div className="mt-8 overflow-hidden rounded-card border border-line bg-surface">
            <ul className="divide-y divide-line md:hidden">
              {c.vsRows.map(([feature, ours, guides, apps]) => (
                <li key={feature} className="px-4 py-3.5">
                  <p className="font-semibold">{feature}</p>
                  <dl className="mt-2 grid grid-cols-3 gap-3 text-xs">
                    <div className="rounded-lg bg-moss-soft px-2.5 py-2">
                      <dt className="font-semibold text-moss-deep">{c.vsHead[1]}</dt>
                      <dd className="mt-0.5 font-semibold text-ink">{ours}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-muted">{c.vsHead[2]}</dt>
                      <dd className="mt-0.5 text-muted">{guides}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold text-muted">{c.vsHead[3]}</dt>
                      <dd className="mt-0.5 text-muted">{apps}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="bg-surface text-xs font-semibold tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-3">{c.vsHead[0]}</th>
                  <th className="bg-moss-soft px-4 py-3 text-moss-deep">{c.vsHead[1]}</th>
                  <th className="px-4 py-3">{c.vsHead[2]}</th>
                  <th className="px-4 py-3">{c.vsHead[3]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {c.vsRows.map(([feature, ours, guides, apps]) => (
                  <tr key={feature}>
                    <th scope="row" className="px-4 py-3 font-medium">{feature}</th>
                    <td className="bg-moss-soft/60 px-4 py-3 font-semibold text-ink">{ours}</td>
                    <td className="px-4 py-3 text-muted">{guides}</td>
                    <td className="px-4 py-3 text-muted">{apps}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Testimonials — honest placeholder */}
      <section id="about" data-reveal className="scroll-mt-20 border-t border-line bg-paper">
        <div className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6">
          <p className="eyebrow text-sm font-semibold text-moss-deep">{c.testimonialsTag}</p>
          <h2 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight md:text-3xl">{c.testimonialsTitle}</h2>
          <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-ink-soft">
            {c.testimonialsBody}{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" data-reveal className="scroll-mt-20 border-t border-line">
        <div className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <p className="eyebrow text-sm font-semibold text-moss-deep">{c.faqTag}</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight md:text-5xl">{c.faqTitle}</h2>
              <p className="mt-4 max-w-md text-base leading-relaxed text-ink-soft">{c.faqSub}</p>
              <p className="mt-5 text-sm text-muted">
                {c.faqHelp}{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                  {SUPPORT_EMAIL}
                </a>
              </p>
            </div>
            <FaqAccordion faqs={c.faqs} />
          </div>
        </div>
      </section>

      <InstallSection copy={c} lang={lang} />

      {/* Real usage numbers — shown only once there is actual activity. */}
      {usage && (usage.mocksTaken > 0 || usage.questionsAnswered > 0) && (
        <section data-reveal aria-label={lang === "bn" ? "ব্যবহার" : "Usage"} className="border-t border-line bg-surface">
          <dl className="mx-auto grid w-full max-w-7xl grid-cols-2 gap-px bg-line">
            <div className="bg-surface px-4 py-6 text-center sm:px-6 md:py-8">
              <dt className="tnum text-3xl font-bold tracking-tight md:text-4xl">
                <CountUp value={usage.mocksTaken} lang={lang} />
              </dt>
              <dd className="mt-1 text-sm text-muted">{lang === "bn" ? "এখন পর্যন্ত দেওয়া মক" : "Mocks taken so far"}</dd>
            </div>
            <div className="bg-surface px-4 py-6 text-center sm:px-6 md:py-8">
              <dt className="tnum text-3xl font-bold tracking-tight md:text-4xl">
                <CountUp value={usage.questionsAnswered} lang={lang} />
              </dt>
              <dd className="mt-1 text-sm text-muted">{lang === "bn" ? "উত্তর দেওয়া প্রশ্ন" : "Questions answered"}</dd>
            </div>
          </dl>
        </section>
      )}

      {/* Closing CTA */}
      <section data-reveal className="relative overflow-hidden border-t border-line bg-ink text-white">
        <div aria-hidden className="constellation pointer-events-none absolute inset-0 opacity-70" />
        <div className="relative mx-auto flex w-full max-w-7xl flex-col items-start gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between md:py-20">
          <div>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">{c.finalTitle}</h2>
            <p className="mt-3 text-white/75">{c.finalSub}</p>
          </div>
          <Magnetic className="shrink-0">
            <Link href="/register" className={buttonClasses("secondary", "lg", "cta-shine border-white/30 bg-white text-ink hover:border-white")}>
              {c.finalCta} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Magnetic>
        </div>
      </section>

      <footer className="mt-auto border-t border-line bg-paper">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Logo className="h-6" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">{c.footerTagline}</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="text-xs font-medium text-muted">{c.language}</span>
              <LangToggle />
            </div>
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-muted">{c.footerProduct.toUpperCase()}</h3>
            <ul className="mt-2 flex flex-col gap-0.5 text-sm">
              {c.footerLinks.map(([label, href]) => (
                <li key={href}>
                  <a href={href} className="inline-block py-1.5 text-ink-soft hover:text-ink">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-[0.14em] text-muted">{c.footerLegal.toUpperCase()}</h3>
            <ul className="mt-2 flex flex-col gap-0.5 text-sm">
              {c.footerLegalLinks.map(([label, href]) => (
                <li key={href}>
                  <a href={href} className="inline-block py-1.5 text-ink-soft hover:text-ink">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-line">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-1 px-4 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>© 2026 Dhrubik. {c.rights}</span>
            <span>{lang === "bn" ? "বাংলা ও English · মোবাইলের জন্য তৈরি" : "Bangla and English · Built for mobile"}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
