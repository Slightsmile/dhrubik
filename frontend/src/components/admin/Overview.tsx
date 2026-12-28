"use client";

import { useCallback } from "react";
import { api, MODE_LABEL } from "@/lib/api";
import type { AdminStats } from "@/lib/adminTypes";
import { AnimatedNumber, Card, ErrorState, PageLoader } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { useT } from "./ui";

export function Overview() {
  const t = useT();
  const source = useCallback(() => api.get<AdminStats>("/admin/stats"), []);
  const { data, error, loading, reload } = useFetch(source);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  const tiles = [
    { label: t("ব্যবহারকারী", "Users"), value: data.users, note: t(`${data.proUsers} জন Pro-তে`, `${data.proUsers} on Pro`) },
    { label: t("প্রশ্ন", "Questions"), value: data.questions, note: t(`${data.placeholders}টি নমুনা · ${data.activeQuestions}টি সক্রিয়`, `${data.placeholders} sample · ${data.activeQuestions} active`) },
    { label: t("জমা দেওয়া পরীক্ষা", "Submitted exams"), value: data.attempts, note: t(`আজ ${data.todayAttempts}টি শুরু হয়েছে`, `${data.todayAttempts} started today`) },
  ];

  const modes = (["FULL_MOCK", "QUICK_RUN"] as const).map((mode) => ({ mode, label: MODE_LABEL[mode] }));

  return (
    <div className="flex flex-col gap-6">
      <div className="motion-stagger grid gap-4 sm:grid-cols-3">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5">
            <p className="text-sm text-muted">{t.label}</p>
            <p className="tnum mt-1 text-4xl font-bold tracking-[-0.04em]">
              <AnimatedNumber value={t.value} />
            </p>
            <p className="mt-1 text-sm text-ink-soft">{t.note}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="text-lg font-semibold tracking-tight">{t("দ্রুত গাইড", "Quick guide")}</h2>
        <ul className="mt-3 flex flex-col gap-2 text-sm leading-relaxed text-ink-soft">
          <li>
            <strong className="text-ink">{t("প্রশ্ন", "Questions")}</strong> — {t("বাংলা বা ইংরেজিতে MCQ যোগ, সম্পাদনা, নিষ্ক্রিয় বা মুছে ফেলুন। পরীক্ষায় ইতিমধ্যে উত্তর দেওয়া প্রশ্ন মুছে ফেলা যাবে না — বরং নিষ্ক্রিয় করুন।", "add, edit, deactivate or delete MCQs in Bangla or English. A question that has already been answered in an exam cannot be deleted; deactivate it instead.")}
          </li>
          <li>
            <strong className="text-ink">{t("বিষয় ও টপিক", "Subjects & topics")}</strong> — {t("প্রতিটি প্রশ্ন একটি বিষয়ের ভেতরের একটি টপিকের অন্তর্গত। ফলাফল দুটো দিয়েই ভাগ করা হয়।", "every question belongs to one topic inside a subject. Results are broken down by both.")}
          </li>
          <li>
            <strong className="text-ink">{t("পরীক্ষার সেটিংস", "Exam settings")}</strong> — {modes.map((m) => MODE_LABEL[m.mode]).join(t(" ও ", " and "))}: {t("প্রশ্ন সংখ্যা, সময়, নম্বর (+১ / −০.৫ ডিফল্ট), পাস মার্ক ও ফ্রি দৈনিক সীমা।", "question count, duration, marking (+1 / −0.5 by default), pass mark and the Free daily limit.")}
          </li>
          <li>
            <strong className="text-ink">{t("ব্যবহারকারী, সাবস্ক্রিপশন ও ফলাফল", "Users, Subscriptions and Results")}</strong> {t("API-তে যা সংরক্ষিত আছে তার রিড-অনলি ভিউ।", "are read-only views of what the API stores.")}
          </li>
        </ul>
      </Card>
    </div>
  );
}
