"use client";

import { useCallback, useState } from "react";
import { api, MODE_LABEL } from "@/lib/api";
import type { ExamConfigRecord } from "@/lib/adminTypes";
import { Badge, Button, Card, ErrorState, Field, PageLoader, inputClass } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { errorMessage, fieldError, useSubmit } from "./ui";

export function ConfigsPanel() {
  const source = useCallback(() => api.get<{ configs: ExamConfigRecord[] }>("/admin/exam-configs"), []);
  const { data, error, loading, reload } = useFetch(source);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  return (
    <section className="flex flex-col gap-4">
      <p className="max-w-2xl text-sm text-ink-soft">
        These values apply to every exam started after you save. Negative marking (<code className="font-mono">marksWrong</code>) and the pass
        mark are used by the server when marking; <code className="font-mono">freeDailyLimit</code> is how many exams a Free user may start per day
        in each mode.
      </p>
      {data.configs.map((c) => (
        <ConfigForm key={c.id} config={c} onSaved={() => void reload()} />
      ))}
    </section>
  );
}

function ConfigForm({ config, onSaved }: { config: ExamConfigRecord; onSaved: () => void }) {
  const [form, setForm] = useState({
    questionCount: config.questionCount,
    durationMinutes: config.durationMinutes,
    marksCorrect: config.marksCorrect,
    marksWrong: config.marksWrong,
    passPercentage: config.passPercentage,
    freeDailyLimit: config.freeDailyLimit,
  });
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useSubmit();

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((k) => form[k] !== config[k]);
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.valueAsNumber }));
  const err = (field: keyof typeof form) => fieldError(error, field);

  const fields: { key: keyof typeof form; label: string; hint: string }[] = [
    { key: "questionCount", label: "Questions", hint: "How many MCQs are drawn" },
    { key: "durationMinutes", label: "Duration (minutes)", hint: "Server-side clock" },
    { key: "marksCorrect", label: "Marks per correct answer", hint: "e.g. 1" },
    { key: "marksWrong", label: "Marks per wrong answer", hint: "Negative for negative marking, e.g. −0.5" },
    { key: "passPercentage", label: "Pass mark (%)", hint: "0–100" },
    { key: "freeDailyLimit", label: "Free daily limit", hint: "Exams per day for Free users" },
  ];

  return (
    <Card className="p-5 md:p-6">
      <div className="flex items-center gap-3">
        <Badge tone={config.mode === "FULL_MOCK" ? "moss" : "neutral"}>{config.mode === "FULL_MOCK" ? "Full length" : "Short session"}</Badge>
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
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy} disabled={!dirty && !saved}>
            Save changes
          </Button>
          {saved && !dirty && <span className="text-sm font-medium text-moss">Saved</span>}
          {/* Field-level validation shows under each input; anything else shows here. */}
          {Boolean(error) && errorMessage(error) !== "Validation failed" && <span className="text-sm text-cherry">{errorMessage(error)}</span>}
        </div>
      </form>
    </Card>
  );
}
