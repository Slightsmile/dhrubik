"use client";

import { useCallback, useState } from "react";
import { Pencil, Plus, Trash2, Upload } from "lucide-react";
import { api, formatDate } from "@/lib/api";
import type { AdminQuestion, AdminQuestionInput, AdminSubject, Page } from "@/lib/adminTypes";
import { Badge, Button, Card, ErrorState, Field, Modal, PageLoader, inputClass } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { cn } from "@/lib/cn";
import { DataTable, Cell, Pager, SearchInput, errorMessage, fieldError, useDebounced, useSubmit } from "./ui";

type Filter = "all" | "official" | "placeholders" | "active" | "inactive";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "official", label: "Official" },
  { id: "placeholders", label: "Sample" },
  { id: "active", label: "Active" },
  { id: "inactive", label: "Inactive" },
];

const emptyQuestion = (): AdminQuestionInput => ({
  subjectId: "",
  topicId: "",
  question: "",
  optionA: "",
  optionB: "",
  optionC: "",
  optionD: "",
  correctAnswer: "A",
  explanation: "",
  isPlaceholder: true,
  isActive: true,
  externalId: "",
});

export function QuestionsPanel() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());
  const [editor, setEditor] = useState<{ open: boolean; question?: AdminQuestion }>({ open: false });
  const [deleting, setDeleting] = useState<AdminQuestion | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const source = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (term) params.set("search", term);
    if (filter === "official" || filter === "placeholders") params.set("isPlaceholder", String(filter === "placeholders"));
    if (filter === "active" || filter === "inactive") params.set("isActive", String(filter === "active"));
    return api.get<Page<AdminQuestion>>(`/admin/questions?${params}`);
  }, [term, filter, page]);
  const { data, error, loading, reload } = useFetch(source);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search questions, explanations, IDs"
        />
        <div className="flex gap-2 sm:ml-auto">
          <Button variant="secondary" onClick={() => setImportOpen(true)}>
            <Upload className="size-4" aria-hidden /> Bulk import
          </Button>
          <Button onClick={() => setEditor({ open: true })}>
            <Plus className="size-4" aria-hidden /> New question
          </Button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filter questions">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => {
              setFilter(f.id);
              setPage(1);
            }}
            className={cn("min-h-11 shrink-0 rounded-full px-4 text-sm font-medium transition-colors", filter === f.id ? "bg-ink text-white" : "bg-surface text-ink-soft hover:bg-line")}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading && <PageLoader />}
      {error && <ErrorState message={error.message} onRetry={() => void reload()} />}

      {data && (
        <>
          {data.items.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted">No questions match. Add one, or widen the search.</Card>
          ) : (
            <>
              <div className="hidden md:block">
                <DataTable head={["Question", "Subject › topic", "Answer", "Status", "Updated", ""]}>
                  {data.items.map((q) => (
                    <tr key={q.id} className="hover:bg-paper/60">
                      <Cell className="max-w-xs">
                        <span className="line-clamp-2 font-medium">{q.question}</span>
                        {q.externalId && <span className="tnum text-xs text-muted">ID {q.externalId}</span>}
                      </Cell>
                      <Cell><span className="block font-medium">{q.subject}</span><span className="block text-xs text-muted">{q.topic}</span></Cell>
                      <Cell><Badge tone="moss">{q.correctAnswer}</Badge></Cell>
                      <Cell><span className="flex flex-wrap gap-1">{q.isPlaceholder && <Badge tone="amber">Sample</Badge>}<Badge tone={q.isActive ? "neutral" : "cherry"}>{q.isActive ? "Active" : "Inactive"}</Badge></span></Cell>
                      <Cell className="tnum whitespace-nowrap text-muted">{formatDate(q.updatedAt)}</Cell>
                      <Cell><span className="flex justify-end gap-1"><button type="button" onClick={() => setEditor({ open: true, question: q })} className="flex size-11 items-center justify-center rounded-full hover:bg-line" aria-label={`Edit question ${q.externalId ?? ""}`}><Pencil className="size-4" aria-hidden /></button><button type="button" onClick={() => setDeleting(q)} className="flex size-11 items-center justify-center rounded-full text-cherry hover:bg-cherry-soft" aria-label="Delete question"><Trash2 className="size-4" aria-hidden /></button></span></Cell>
                    </tr>
                  ))}
                </DataTable>
              </div>
              <ul className="flex flex-col gap-2 md:hidden">
                {data.items.map((q) => (
                  <li key={q.id}>
                    <Card className="p-4">
                      <p className="break-words font-medium">{q.question}</p>
                      {q.externalId && <p className="tnum mt-1 break-all text-xs text-muted">ID {q.externalId}</p>}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <Badge>{q.subject}</Badge>
                        <Badge tone="neutral">{q.topic}</Badge>
                        {q.isPlaceholder && <Badge tone="amber">Sample</Badge>}
                        <Badge tone={q.isActive ? "neutral" : "cherry"}>{q.isActive ? "Active" : "Inactive"}</Badge>
                      </div>
                      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
                        <span className="flex items-center gap-2 text-sm text-muted">
                          Correct answer <Badge tone="moss">{q.correctAnswer}</Badge>
                        </span>
                        <span className="flex gap-1">
                          <button type="button" onClick={() => setEditor({ open: true, question: q })} className="flex size-11 items-center justify-center rounded-full hover:bg-line" aria-label={`Edit question ${q.externalId ?? ""}`}>
                            <Pencil className="size-4" aria-hidden />
                          </button>
                          <button type="button" onClick={() => setDeleting(q)} className="flex size-11 items-center justify-center rounded-full text-cherry hover:bg-cherry-soft" aria-label="Delete question">
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted">Updated {formatDate(q.updatedAt)}</p>
                    </Card>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Pager page={data} onChange={setPage} />
        </>
      )}

      {editor.open && (
        <QuestionEditor
          initial={editor.question}
          onClose={() => setEditor({ open: false })}
          onSaved={() => {
            setEditor({ open: false });
            void reload();
          }}
        />
      )}

      {importOpen && <BulkImportModal onClose={() => setImportOpen(false)} onImported={() => void reload()} />}

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete this question?">
        <p className="text-ink-soft">“{deleting?.question}”</p>
        <p className="mt-2 text-sm text-muted">This cannot be undone. Questions already used in exams cannot be deleted.</p>
        <DeleteBody question={deleting} onDone={() => { setDeleting(null); void reload(); }} />
      </Modal>
    </section>
  );
}

function DeleteBody({ question, onDone }: { question: AdminQuestion | null; onDone: () => void }) {
  const { busy, error, run } = useSubmit();
  return (
    <>
      {Boolean(error) && <p className="mt-3 text-sm text-cherry">{errorMessage(error)}</p>}
      <div className="mt-6 flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onDone}>
          Cancel
        </Button>
        <Button
          variant="danger"
          className="flex-1"
          loading={busy}
          onClick={() => void run(async () => {
            await api.delete(`/admin/questions/${question?.id}`);
            onDone();
          })}
        >
          Delete
        </Button>
      </div>
    </>
  );
}

const OPTIONS = ["A", "B", "C", "D"] as const;

function QuestionEditor({ initial, onClose, onSaved }: { initial?: AdminQuestion; onClose: () => void; onSaved: () => void }) {
  const subjectsSource = useCallback(() => api.get<{ subjects: AdminSubject[] }>("/admin/subjects"), []);
  const subjects = useFetch(subjectsSource);
  const [form, setForm] = useState<AdminQuestionInput>(() =>
    initial
      ? {
          externalId: initial.externalId ?? "",
          subjectId: initial.subjectId,
          topicId: initial.topicId,
          question: initial.question,
          optionA: initial.optionA,
          optionB: initial.optionB,
          optionC: initial.optionC,
          optionD: initial.optionD,
          correctAnswer: initial.correctAnswer,
          explanation: initial.explanation,
          isPlaceholder: initial.isPlaceholder,
          isActive: initial.isActive,
        }
      : emptyQuestion(),
  );
  const { busy, error, run } = useSubmit();

  const subject = subjects.data?.subjects.find((s) => s.id === form.subjectId);
  const set = <K extends keyof AdminQuestionInput>(key: K, value: AdminQuestionInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const err = (field: keyof AdminQuestionInput) => fieldError(error, field);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...form, externalId: form.externalId?.trim() || null };
    const ok = await run(async () => {
      if (initial) await api.put(`/admin/questions/${initial.id}`, payload);
      else await api.post("/admin/questions", payload);
    });
    if (ok) onSaved();
  }

  return (
    <Modal open onClose={onClose} title={initial ? "Edit question" : "New question"}>
      <form onSubmit={submit} className="mt-2 flex max-h-[65dvh] flex-col gap-3 overflow-y-auto pr-1" noValidate>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Subject" error={err("subjectId")}>
            <select
              className={inputClass(!!err("subjectId"))}
              value={form.subjectId}
              onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value, topicId: "" }))}
            >
              <option value="">Choose a subject</option>
              {subjects.data?.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Topic" error={err("topicId")} hint="Topics are managed in the Subjects & topics tab.">
            <select className={inputClass(!!err("topicId"))} value={form.topicId} onChange={(e) => set("topicId", e.target.value)} disabled={!form.subjectId}>
              <option value="">{form.subjectId ? "Choose a topic" : "Choose a subject first"}</option>
              {subject?.topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Question" error={err("question")}>
          <textarea required rows={3} className={cn(inputClass(!!err("question")), "min-h-24 py-3")} value={form.question} onChange={(e) => set("question", e.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {OPTIONS.map((o) => (
            <Field key={o} label={`Option ${o}`} error={err(`option${o}`)}>
              <input className={inputClass(!!err(`option${o}`))} value={form[`option${o}`]} onChange={(e) => set(`option${o}`, e.target.value)} />
            </Field>
          ))}
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink-soft">Correct answer</legend>
          <div className="flex gap-2">
            {OPTIONS.map((o) => (
              <label key={o} className={cn("flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl border font-bold", form.correctAnswer === o ? "border-ink bg-ink text-white" : "border-line-strong bg-surface")}>
                <input type="radio" name="correct" className="sr-only" checked={form.correctAnswer === o} onChange={() => set("correctAnswer", o)} />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Explanation" error={err("explanation")}>
          <textarea required rows={2} className={cn(inputClass(!!err("explanation")), "min-h-20 py-3")} value={form.explanation} onChange={(e) => set("explanation", e.target.value)} />
        </Field>
        <Field label="External ID" error={err("externalId")} hint="Optional. Must be unique; used for idempotent imports.">
          <input className={inputClass(!!err("externalId"))} value={form.externalId ?? ""} onChange={(e) => set("externalId", e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={form.isPlaceholder} onChange={(e) => set("isPlaceholder", e.target.checked)} className="size-4 accent-moss" />
            Mark as sample (placeholder)
          </label>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} className="size-4 accent-moss" />
            Active (used in new exams)
          </label>
        </div>
        {Boolean(error) && !Array.isArray((error as { details?: unknown }).details) && <p className="text-sm text-cherry">{errorMessage(error)}</p>}
        <div className="mt-2 flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" loading={busy}>
            {initial ? "Save changes" : "Add question"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface BulkResult {
  created: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
}

const CSV_TEMPLATE =
  "id,subject,topic,question,option_a,option_b,option_c,option_d,correct_answer,explanation\n" +
  "MY-001,Bangladesh Affairs,History,ঐতিহাসিক ৬ দফা কবে ঘোষিত হয়?,১৯৫৪ সালে,১৯৬৬ সালে,১৯৬৯ সালে,১৯৭০ সালে,B,৬ দফা ১৯৬৬ সালে ঘোষিত হয়।\n";

function BulkImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [data, setData] = useState("");
  const [result, setResult] = useState<BulkResult | null>(null);
  const { busy, error, run, clear } = useSubmit();

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setData(text);
    setResult(null);
    if (file.name.toLowerCase().endsWith(".json")) setFormat("json");
    else if (file.name.toLowerCase().endsWith(".csv") || file.name.toLowerCase().endsWith(".tsv")) setFormat("csv");
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "dhrubik-questions-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    clear();
    setResult(null);
    let imported = false;
    await run(async () => {
      const r = await api.post<BulkResult>("/admin/questions/bulk", { format, data });
      setResult(r);
      imported = r.created + r.updated > 0;
    });
    if (imported) onImported();
  }

  return (
    <Modal open onClose={onClose} title="Bulk import questions">
      <form onSubmit={submit} className="mt-2 flex flex-col gap-4" noValidate>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-soft">Format</span>
          {(["csv", "json"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              aria-pressed={format === f}
              className={cn("min-h-9 rounded-full px-3 text-xs font-semibold", format === f ? "bg-ink text-white" : "border border-line-strong bg-surface text-ink-soft")}
            >
              {f.toUpperCase()}
            </button>
          ))}
          <button type="button" onClick={downloadTemplate} className="ml-auto text-xs font-medium text-moss-deep underline underline-offset-4">
            Download CSV template
          </button>
        </div>
        <p className="rounded-xl bg-paper p-3 text-xs leading-relaxed text-muted">
          CSV/TSV columns: <code className="font-mono text-ink">id, subject, topic, question, option_a, option_b, option_c, option_d, correct_answer, explanation</code>.
          JSON accepts an array of objects with the same fields (camelCase works too). Subjects and topics are created automatically; rows that
          share an <code className="font-mono text-ink">id</code> with an existing question are updated.
        </p>
        <Field label="File">
          <input
            type="file"
            accept=".csv,.tsv,.json,text/csv,application/json"
            onChange={(e) => void onFile(e)}
            className="block w-full text-sm text-ink-soft file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border file:border-line-strong file:bg-surface file:px-4 file:text-sm file:font-semibold file:text-ink hover:file:border-ink"
          />
        </Field>
        <Field label="Or paste the file contents" hint={`${data.length.toLocaleString()} characters`}>
          <textarea
            rows={6}
            value={data}
            onChange={(e) => {
              setData(e.target.value);
              setResult(null);
            }}
            placeholder={format === "csv" ? CSV_TEMPLATE : '[{"id":"MY-001","subject":"Bangladesh Affairs","topic":"History","question":"…","optionA":"…","optionB":"…","optionC":"…","optionD":"…","correctAnswer":"B","explanation":"…"}]'}
            className={cn(inputClass(), "min-h-32 py-3 font-mono text-xs")}
          />
        </Field>
        {Boolean(error) && <p className="text-sm text-cherry">{errorMessage(error)}</p>}
        {result && (
          <div className="rounded-xl border border-moss/25 bg-moss-soft p-3 text-sm text-moss-deep">
            <p className="font-semibold">
              Imported: {result.created} created · {result.updated} updated · {result.skipped} skipped
            </p>
            {result.errors.length > 0 && (
              <ul className="mt-2 max-h-32 overflow-y-auto text-xs text-cherry">
                {result.errors.slice(0, 20).map((e) => (
                  <li key={`${e.row}-${e.message}`}>
                    Row {e.row}: {e.message}
                  </li>
                ))}
                {result.errors.length > 20 && <li>…and {result.errors.length - 20} more</li>}
              </ul>
            )}
          </div>
        )}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" className="flex-1" loading={busy} disabled={!data.trim()}>
            Import questions
          </Button>
        </div>
      </form>
    </Modal>
  );
}
