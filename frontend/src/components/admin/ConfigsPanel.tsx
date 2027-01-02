"use client";

import { useCallback, useState } from "react";
import { api, MODE_LABEL } from "@/lib/api";
import type { AiSettings, ExamConfigRecord } from "@/lib/adminTypes";
import { Badge, Button, Card, ErrorState, Field, PageLoader, inputClass } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { errorMessage, fieldError, useSubmit, useT } from "./ui";

export function ConfigsPanel() {
  const t = useT();
  const source = useCallback(() => api.get<{ configs: ExamConfigRecord[] }>("/admin/exam-configs"), []);
  const { data, error, loading, reload } = useFetch(source);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  return (
    <section className="flex flex-col gap-4">
      <p className="max-w-2xl text-sm text-ink-soft">
        {t(
          "সেভ করার পর যে পরীক্ষা শুরু হবে সবগুলোর ক্ষেত্রে এই মানগুলো প্রযোজ্য। নেগেটিভ মার্কিং (",
          "These values apply to every exam started after you save. Negative marking (",
        )}
        <code className="font-mono">marksWrong</code>
        {t(
          ") ও পাস মার্ক সার্ভার যাচাইয়ের সময় ব্যবহার করে; ",
          ") and the pass mark are used by the server when marking; ",
        )}
        <code className="font-mono">freeDailyLimit</code>
        {t(
          " হলো ফ্রি ব্যবহারকারী প্রতিদিন প্রতি মোডে কতটি পরীক্ষা শুরু করতে পারবে; ",
          " is how many exams a Free user may start per day in each mode; ",
        )}
        <code className="font-mono">freeAccess</code>
        {t(
          " বন্ধ করলে সেই মোড শুধু Pro ব্যবহারকারীদের জন্য হবে।",
          " off makes that mode Pro-only.",
        )}
      </p>
      <AiSettingsPanel />
      {data.configs.map((c) => (
        <ConfigForm key={c.id} config={c} onSaved={() => void reload()} />
      ))}
    </section>
  );
}

function AiSettingsPanel() {
  const source = useCallback(() => api.get<AiSettings>("/admin/ai-settings"), []);
  const { data, error, loading } = useFetch(source);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} />;
  if (!data) return null;
  return <AiSettingsForm key={String(data.enabled)} initialEnabled={data.enabled} />;
}

function AiSettingsForm({ initialEnabled }: { initialEnabled: boolean }) {
  const t = useT();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: boolean) {
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      const result = await api.put<AiSettings>("/admin/ai-settings", { enabled: next });
      setEnabled(result.enabled);
      setSaved(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Badge tone={enabled ? "brand" : "cherry"}>{enabled ? t("চালু", "On") : t("বন্ধ", "Off")}</Badge>
          <h2 className="text-xl font-semibold tracking-tight">{t("AI কোচ", "AI coach")}</h2>
        </div>
        <Button variant={enabled ? "secondary" : "primary"} loading={busy} onClick={() => void save(!enabled)}>
          {enabled ? t("AI বন্ধ করুন", "Turn AI off") : t("AI চালু করুন", "Turn AI on")}
        </Button>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-ink-soft">
        {t(
          "লাইভ AI তৈরি সঙ্গে সঙ্গে চালু বা বন্ধ করুন। বন্ধ থাকলে শিক্ষার্থীরা ক্যাশ করা ব্যাখ্যার বদলে অফলাইন সারাংশ দেখবে।",
          "Turn live AI generation on or off immediately. While off, students see the deterministic offline summary instead of generated or cached explanations.",
        )}
      </p>
      {saved && <p className="mt-3 text-sm font-medium text-brand">{t("সেভ হয়েছে", "Saved")}</p>}
      {error && <p className="mt-3 text-sm text-cherry">{error}</p>}
    </Card>
  );
}

type NumericField = "questionCount" | "durationMinutes" | "marksCorrect" | "marksWrong" | "passPercentage" | "freeDailyLimit";

function ConfigForm({ config, onSaved }: { config: ExamConfigRecord; onSaved: () => void }) {
  const t = useT();
  const [form, setForm] = useState({
    questionCount: config.questionCount,
    durationMinutes: config.durationMinutes,
    marksCorrect: config.marksCorrect,
    marksWrong: config.marksWrong,
    passPercentage: config.passPercentage,
    freeDailyLimit: config.freeDailyLimit,
    freeAccess: config.freeAccess,
  });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useSubmit();

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== config[k]);
  const set = (key: NumericField) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.valueAsNumber }));
  const err = (field: keyof typeof form) => fieldError(error, field);

  const fields: { key: NumericField; label: string; hint: string }[] = [
    { key: "questionCount", label: t("প্রশ্ন", "Questions"), hint: t("কতটি MCQ নির্বাচন করা হবে", "How many MCQs are drawn") },
    { key: "durationMinutes", label: t("সময় (মিনিট)", "Duration (minutes)"), hint: t("সার্ভার-সাইড ঘড়ি", "Server-side clock") },
    { key: "marksCorrect", label: t("সঠিক উত্তরের নম্বর", "Marks per correct answer"), hint: t("যেমন ১", "e.g. 1") },
    { key: "marksWrong", label: t("ভুল উত্তরের নম্বর", "Marks per wrong answer"), hint: t("নেগেটিভ মার্কিংয়ের জন্য ঋণাত্মক, যেমন −০.৫", "Negative for negative marking, e.g. −0.5") },
    { key: "passPercentage", label: t("পাস মার্ক (%)", "Pass mark (%)"), hint: "0–100" },
    { key: "freeDailyLimit", label: t("ফ্রি দৈনিক সীমা", "Free daily limit"), hint: t("ফ্রি ব্যবহারকারীর জন্য প্রতিদিনের পরীক্ষা", "Exams per day for Free users") },
  ];

  return (
    <Card className="p-5 md:p-6">
      <div className="flex items-center gap-3">
        <Badge tone={config.mode === "FULL_MOCK" ? "brand" : "neutral"}>{config.mode === "FULL_MOCK" ? t("পূর্ণ দৈর্ঘ্য", "Full length") : t("ছোট সেশন", "Short session")}</Badge>
        <h2 className="text-xl font-semibold tracking-tight">{MODE_LABEL[config.mode]}</h2>
      </div>

      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api.put(`/admin/exam-configs/${config.mode}`, form);
            setSaved(true);
            onSaved();
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map((f) => (
            <Field key={f.key} label={f.label} error={err(f.key)} hint={f.hint}>
              <input
                type="number"
                step={f.key === "questionCount" || f.key === "durationMinutes" || f.key === "freeDailyLimit" ? "1" : "0.01"}
                value={Number.isNaN(form[f.key]) ? "" : form[f.key]}
                onChange={set(f.key)}
                className={inputClass(!!err(f.key))}
              />
            </Field>
          ))}
        </div>
        <div className="rounded-field border border-line bg-paper/60 p-3">
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={form.freeAccess}
              onChange={(e) => setForm((f) => ({ ...f, freeAccess: e.target.checked }))}
              className="mt-0.5 size-4 accent-brand"
            />
            <span>
              <span className="block text-sm font-medium">{t("ফ্রি প্ল্যানের জন্য খোলা", "Open to the Free plan")}</span>
              <span className="block text-xs text-muted">
                {t(
                  "বন্ধ থাকলে ফ্রি ব্যবহারকারীরা এই মোড শুরু করতে পারবে না — শুধু Pro।",
                  "When off, Free users cannot start this mode — Pro only.",
                )}
              </span>
            </span>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy} disabled={!dirty && !saved}>
            {t("পরিবর্তন সেভ করুন", "Save changes")}
          </Button>
          {saved && !dirty && <span className="text-sm font-medium text-brand">{t("সেভ হয়েছে", "Saved")}</span>}
          {/* Field-level validation shows under each input; anything else shows here. */}
          {Boolean(error) && errorMessage(error) !== "Validation failed" && <span className="text-sm text-cherry">{errorMessage(error)}</span>}
        </div>
      </form>
    </Card>
  );
}
