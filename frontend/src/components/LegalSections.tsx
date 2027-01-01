"use client";

import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { PRO_DURATION_DAYS, PRO_PRICE_BDT, PRO_REFUND_DAYS, SUPPORT_EMAIL } from "@/lib/pricing";

function LanguageBlock({ lang, label, children }: { lang: "bn" | "en"; label: string; children: React.ReactNode }) {
  return (
    <div lang={lang} className={`flex flex-col gap-5 ${lang === "en" ? "border-t border-line pt-8" : ""}`}>
      <p className="text-xs font-semibold tracking-[0.16em] text-muted uppercase">{label}</p>
      {children}
    </div>
  );
}

export function PrivacyContent() {
  const { lang } = useLang();
  return lang === "bn" ? (
    <LanguageBlock lang="bn" label="বাংলা">
        <section>
          <h2>আমরা কী তথ্য রাখি</h2>
          <p>অ্যাকাউন্ট খুলতে আপনার নাম, ইমেইল ও টার্গেট বিসিএস ব্যাচ নেওয়া হয়। পাসওয়ার্ড হ্যাশ করে সংরক্ষণ করা হয় — কেউ আপনার আসল পাসওয়ার্ড দেখতে পারে না। পরীক্ষার উত্তর, স্কোর, Mistake Vault ও স্টাডি প্ল্যান আপনার অ্যাকাউন্টের সঙ্গে যুক্ত থাকে।</p>
        </section>
        <section>
          <h2>তথ্য কী কাজে লাগে</h2>
          <ul>
            <li>মক পরীক্ষা চালানো, ফলাফল দেখানো ও দুর্বলতা বিশ্লেষণ তৈরি করা।</li>
            <li>আপনার ডিভাইসে নোটিফিকেশন পাঠানো (আপনি অনুমতি দিলে)।</li>
            <li>সেবার নিরাপত্তা ও সীমাবদ্ধতা রক্ষা করা (যেমন দৈনিক ফ্রি সীমা)।</li>
          </ul>
        </section>
        <section>
          <h2>কাকে দেখা যায়</h2>
          <p>আপনার উত্তর ও ফলাফল শুধু আপনার অ্যাকাউন্টে দেখা যায়। অ্যাডমিন প্রশ্ন ব্যাংক ও প্ল্যাটফর্ম পরিচালনার জন্য সীমিত তথ্য দেখতে পারে, কিন্তু আপনার পাসওয়ার্ড কখনোই নয়। আমরা আপনার তথ্য বিক্রি করি না।</p>
        </section>
        <section>
          <h2>তৃতীয় পক্ষ</h2>
          <p>হোস্টিং, ডেটাবেস, পুশ নোটিফিকেশন ও (চালু থাকলে) AI ব্যাখ্যার জন্য নির্ভরযোগ্য সেবা ব্যবহার করা হতে পারে। এদের কাছে শুধু প্রয়োজনীয় তথ্যই পাঠানো হয়।</p>
        </section>
        <section>
          <h2>কুকি ও স্থানীয় স্টোরেজ</h2>
          <p>লগ ইন সেশন রাখতে HttpOnly কুকি ব্যবহার করা হয়। ভাষার পছন্দ ও প্ল্যানের অগ্রগতি আপনার ব্রাউজারে সংরক্ষিত হতে পারে।</p>
        </section>
        <section>
          <h2>আপনার অধিকার</h2>
          <p>প্রোফাইল থেকে যেকোনো সময় নাম, ব্যাচ ও পরীক্ষার তারিখ পরিবর্তন করতে পারবেন, পাসওয়ার্ড বদলাতে পারবেন এবং অ্যাকাউন্ট মুছে ফেলতে পারবেন। অ্যাকাউন্ট মুছে ফেললে সংশ্লিষ্ট পরীক্ষা, ভল্ট ও সাবস্ক্রিপশনও মুছে যায়।</p>
        </section>
    </LanguageBlock>
  ) : (
    <LanguageBlock lang="en" label="English">
        <section>
          <h2>What we store</h2>
          <p>To create an account we take your name, email and target BCS batch. Passwords are stored hashed — nobody can see your actual password. Exam answers, scores, your Mistake Vault and study plans stay tied to your account.</p>
        </section>
        <section>
          <h2>What we use it for</h2>
          <ul>
            <li>Running mock exams, showing results and building weakness analysis.</li>
            <li>Sending notifications to your device (if you allow it).</li>
            <li>Keeping the service secure and enforcing limits (such as the daily free limit).</li>
          </ul>
        </section>
        <section>
          <h2>Who can see it</h2>
          <p>Your answers and results are visible only to your account. Admins can see limited information to manage the question bank and platform, but never your password. We do not sell your data.</p>
        </section>
        <section>
          <h2>Third parties</h2>
          <p>Reliable services may be used for hosting, database, push notifications and (when enabled) AI explanations. Only the data needed for the task is sent to them.</p>
        </section>
        <section>
          <h2>Cookies and local storage</h2>
          <p>An HttpOnly cookie keeps your login session. Your language choice and plan progress may be stored in your browser.</p>
        </section>
        <section>
          <h2>Your rights</h2>
          <p>From your profile you can change your name, batch and exam date at any time, change your password and delete your account. Deleting your account also deletes the related exams, vault items and subscription.</p>
        </section>
    </LanguageBlock>
  );
}

export function TermsContent() {
  const { lang } = useLang();
  return lang === "bn" ? (
    <LanguageBlock lang="bn" label="বাংলা">
        <section>
          <h2>সেবা কী</h2>
          <p>Dhrubik বিসিএস প্রিলিমিনারি প্রার্থীদের জন্য অনলাইন মক পরীক্ষা, কুইক রান, Mistake Vault ও ফলাফলভিত্তিক স্টাডি প্ল্যানের একটি প্রস্তুতি প্ল্যাটফর্ম। মক পরীক্ষাগুলো অনুশীলনের জন্য — এগুলো সরকারি বিসিএস পরীক্ষা নয়।</p>
        </section>
        <section>
          <h2>অ্যাকাউন্ট</h2>
          <ul>
            <li>আপনার অ্যাকাউন্টের নিরাপত্তা ও পাসওয়ার্ড গোপন রাখার দায়িত্ব আপনার।</li>
            <li>একাধিক ব্যক্তির জন্য একটি অ্যাকাউন্ট ভাগ করে ব্যবহার না করার অনুরোধ।</li>
            <li>অন্য কারো অ্যাকাউন্টে প্রবেশের চেষ্টা বা প্ল্যাটফর্মের ক্ষতি করা নিষিদ্ধ।</li>
          </ul>
        </section>
        <section>
          <h2>পরীক্ষার নিয়ম</h2>
          <p>Full Mock-এ ১০০ প্রশ্ন ও ৬০ মিনিট, সঠিক উত্তরে +১, ভুল উত্তরে −০.৫ এবং বাদ দেওয়া প্রশ্নে ০ নম্বর। পাস মার্ক ৪০%। টাইমার সার্ভারে চলে; সময় শেষ হলে পরীক্ষা নিজে থেকেই জমা হয়।</p>
        </section>
        <section>
          <h2>ফ্রি ও Pro প্ল্যান</h2>
          <p>ফ্রি প্ল্যানে প্রতিদিন ১টি Quick Run পাওয়া যায় এবং মৌলিক ফলাফল (স্কোর, শতাংশ, পাস/ফেল ও সঠিক/ভুল/বাদ দেওয়ার সংখ্যা) দেখা যায়। Pro প্ল্যানে আনলিমিটেড Full Mock ও Quick Run, বিষয়ভিত্তিক বিশ্লেষণ, Mistake Vault রিট্রাই, সহজ ব্যাখ্যা ও ব্যক্তিগত স্টাডি প্ল্যান পাওয়া যায়। মূল্য ও মেয়াদ প্ল্যান পাতায় উল্লেখ থাকে।</p>
        </section>
        <section>
          <h2>বিষয়বস্তু</h2>
          <p>প্রশ্ন ও ব্যাখ্যা শুধু ব্যক্তিগত অনুশীলনের জন্য। অনুমতি ছাড়া সেগুলো বাণিজ্যিকভাবে কপি, বিক্রি বা পুনঃপ্রকাশ করা যাবে না। প্রশ্নে ভুল পেলে জানালে আমরা সংশোধন করব।</p>
        </section>
        <section>
          <h2>দায়সীমা</h2>
          <p>আমরা সেবা সচল ও সঠিক রাখার চেষ্টা করি, তবে কোনো পরীক্ষার ফলাফল বা চাকরি পাওয়ার নিশ্চয়তা দিই না। সেবা সাময়িকভাবে বন্ধ থাকলে বা তথ্য হারালে আমরা দায়ী থাকব না।</p>
        </section>
        <section>
          <h2>পরিবর্তন</h2>
          <p>শর্তাবলী হালনাগাদ হলে এই পাতায় তারিখসহ জানানো হবে। গুরুত্বপূর্ণ পরিবর্তনে ব্যবহারকারীদের জানানো হবে।</p>
        </section>
    </LanguageBlock>
  ) : (
    <LanguageBlock lang="en" label="English">
        <section>
          <h2>What the service is</h2>
          <p>Dhrubik is a preparation platform for BCS Preliminary candidates with online mock exams, Quick Run, Mistake Vault and results-based study plans. The mocks are for practice — they are not the official BCS examination.</p>
        </section>
        <section>
          <h2>Your account</h2>
          <ul>
            <li>You are responsible for the security of your account and keeping your password private.</li>
            <li>Please do not share one account among multiple people.</li>
            <li>Attempting to access someone else&apos;s account or harm the platform is prohibited.</li>
          </ul>
        </section>
        <section>
          <h2>Exam rules</h2>
          <p>A Full Mock has 100 questions in 60 minutes: +1 for a correct answer, −0.5 for a wrong answer and 0 for an unanswered question. The pass mark is 40%. The timer runs on the server, and the exam submits itself when time runs out.</p>
        </section>
        <section>
          <h2>Free and Pro plans</h2>
          <p>The Free plan gives one Quick Run every day with a basic scorecard (score, percentage, pass/fail and correct/incorrect/unanswered counts). Pro includes unlimited Full Mocks and Quick Runs, subject and topic breakdowns, Mistake Vault retries, simple explanations and a personal study plan. Price and duration are shown on the plans page.</p>
        </section>
        <section>
          <h2>Content</h2>
          <p>Questions and explanations are for personal practice only. They may not be copied, sold or republished commercially without permission. If you find an error in a question, tell us and we will correct it.</p>
        </section>
        <section>
          <h2>Liability</h2>
          <p>We work to keep the service available and accurate, but we do not guarantee any exam outcome or job placement. We are not liable for temporary downtime or lost data.</p>
        </section>
        <section>
          <h2>Changes</h2>
          <p>When these terms are updated, the date on this page changes. Users will be informed about important changes.</p>
        </section>
    </LanguageBlock>
  );
}

export function RefundContent() {
  const { lang } = useLang();
  return lang === "bn" ? (
    <LanguageBlock lang="bn" label="বাংলা">
        <section>
          <h2>Pro মূল্য ও মেয়াদ</h2>
          <p>
            Pro প্ল্যানের মূল্য ৳{PRO_PRICE_BDT} প্রতি {PRO_DURATION_DAYS} দিন। স্বয়ংক্রিয় রিনিউয়াল নেই — মেয়াদ শেষ হলে আপনি নিজে থেকেই Free প্ল্যানে ফিরে যাবেন।
          </p>
        </section>
        <section>
          <h2>রিফান্ড</h2>
          <ul>
            <li>প্রথমবার Pro নেওয়ার {PRO_REFUND_DAYS} দিনের মধ্যে সাহায্য চাইলে, যাচাই শেষে রিফান্ডের ব্যবস্থা করা হবে।</li>
            <li>রিফান্ড আবেদনের জন্য আপনার পেমেন্ট রেফারেন্স ও অ্যাকাউন্টের ইমেইল পাঠান।</li>
            <li>অপব্যবহার বা শর্ত ভাঙার ক্ষেত্রে আবেদন বাতিল হতে পারে।</li>
          </ul>
        </section>
        <section>
          <h2>লঞ্চ অফার</h2>
          <p>পেমেন্ট গেটওয়ে চালু হওয়ার আগে Pro কার্ড ছাড়াই চালু করার লঞ্চ অফার চালু থাকলে সেখানে কোনো টাকা নেওয়া হয় না; তাই রিফান্ড প্রযোজ্য নয়।</p>
        </section>
        <section>
          <h2>কীভাবে যোগাযোগ করবেন</h2>
          <p>রিফান্ড বা বিলিং সংক্রান্ত যেকোনো প্রশ্নে আমাদের ইমেইল করুন। আমরা সাধারণত ২ কর্মদিবসের মধ্যে উত্তর দিই।</p>
        </section>
    </LanguageBlock>
  ) : (
    <LanguageBlock lang="en" label="English">
        <section>
          <h2>Pro price and duration</h2>
          <p>
            Pro costs ৳{PRO_PRICE_BDT} for {PRO_DURATION_DAYS} days. Renewal is not automatic — when the period ends you return to the Free plan on your own.
          </p>
        </section>
        <section>
          <h2>Refunds</h2>
          <ul>
            <li>If you ask for help within {PRO_REFUND_DAYS} days of your first Pro purchase, a refund is arranged after verification.</li>
            <li>To request a refund, send your payment reference and account email.</li>
            <li>Requests may be declined in cases of misuse or breach of the terms.</li>
          </ul>
        </section>
        <section>
          <h2>Launch offer</h2>
          <p>While the launch offer lets you activate Pro without a card before the payment gateway is live, no money is taken, so no refund applies.</p>
        </section>
        <section>
          <h2>How to contact us</h2>
          <p>Email us with any refund or billing question. We usually reply within two working days.</p>
        </section>
    </LanguageBlock>
  );
}

export function ContactContent() {
  const { lang } = useLang();
  return lang === "bn" ? (
    <LanguageBlock lang="bn" label="বাংলা">
        <section>
          <h2>সাপোর্টে যোগাযোগ করুন</h2>
          <p>
            অ্যাকাউন্ট, পরীক্ষা, পেমেন্ট, রিফান্ড অথবা কোনো প্রশ্নের ভুল নিয়ে সাহায্য দরকার? আমাদের ইমেইল করুন — আমরা সাধারণত ২ কর্মদিবসের মধ্যে উত্তর দিই।
          </p>
          <p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </section>
        <section>
          <h2>ইমেইলে কী লিখবেন</h2>
          <ul>
            <li>আপনার অ্যাকাউন্টের ইমেইল (অ্যাকাউন্ট সংক্রান্ত প্রশ্ন হলে)।</li>
            <li>সমস্যার বিবরণ — কোন পরীক্ষা বা কোন প্রশ্নে সমস্যা হচ্ছে।</li>
            <li>পেমেন্ট বা রিফান্ডের ক্ষেত্রে পেমেন্ট রেফারেন্স নম্বর।</li>
          </ul>
        </section>
        <section>
          <h2>সাহায্যকারী পাতাগুলো</h2>
          <p>
            সাধারণ প্রশ্নের উত্তর পাবেন আমাদের <Link href="/#faq" className="font-semibold text-ink underline underline-offset-4">FAQ</Link> অংশে। বিলিং ও রিফান্ড নিয়ম দেখুন{" "}
            <Link href="/refund" className="font-semibold text-ink underline underline-offset-4">রিফান্ড নীতি</Link>-তে।
          </p>
        </section>
    </LanguageBlock>
  ) : (
    <LanguageBlock lang="en" label="English">
        <section>
          <h2>Contact support</h2>
          <p>
            Need help with your account, an exam, payment, refunds or a question that looks wrong? Email us — we usually reply within two working days.
          </p>
          <p>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-ink underline underline-offset-4">
              {SUPPORT_EMAIL}
            </a>
          </p>
        </section>
        <section>
          <h2>What to include in your email</h2>
          <ul>
            <li>Your account email (for account-related questions).</li>
            <li>A description of the issue — which exam or question is affected.</li>
            <li>Your payment reference number for payment or refund requests.</li>
          </ul>
        </section>
        <section>
          <h2>Helpful pages</h2>
          <p>
            Find quick answers in our <Link href="/#faq" className="font-semibold text-ink underline underline-offset-4">FAQ</Link>. For billing and refund rules, see the{" "}
            <Link href="/refund" className="font-semibold text-ink underline underline-offset-4">Refund Policy</Link>.
          </p>
        </section>
    </LanguageBlock>
  );
}
