"use client";

import { useCallback, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { AdminSubject } from "@/lib/adminTypes";
import { Badge, Button, Card, ErrorState, PageLoader, inputClass } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { errorMessage, fieldError, useSubmit, useT } from "./ui";

export function SubjectsPanel() {
  const t = useT();
  const source = useCallback(() => api.get<{ subjects: AdminSubject[] }>("/admin/subjects"), []);
  const { data, error, loading, reload } = useFetch(source);
  const [creating, setCreating] = useState(false);

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (!data) return null;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {t(`${data.subjects.length}টি বিষয় · ${data.subjects.reduce((n, s) => n + s.topics.length, 0)}টি টপিক`, `${data.subjects.length} subjects · ${data.subjects.reduce((n, s) => n + s.topics.length, 0)} topics`)}
        </p>
        <Button onClick={() => setCreating((v) => !v)}>
          <Plus className="size-4" aria-hidden /> {t("নতুন বিষয়", "New subject")}
        </Button>
      </div>

      {creating && (
        <Card className="p-4">
          <NameForm
            label={t("নতুন বিষয়ের নাম", "New subject name")}
            placeholder={t("যেমন: বাংলাদেশের অর্থনীতি", "e.g. Bangladesh Economy")}
            submitLabel={t("বিষয় যোগ করুন", "Add subject")}
            onSubmit={async (name) => {
              await api.post("/admin/subjects", { name });
            }}
            onDone={() => {
              setCreating(false);
              void reload();
            }}
          />
        </Card>
      )}

      <ul className="flex flex-col gap-3">
        {data.subjects.map((s) => (
          <li key={s.id}>
            <SubjectCard subject={s} onChanged={() => void reload()} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SubjectCard({ subject, onChanged }: { subject: AdminSubject; onChanged: () => void }) {
  const t = useT();
  const [renaming, setRenaming] = useState(false);
  const [addingTopic, setAddingTopic] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useSubmit();

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-semibold tracking-tight">{subject.name}</h3>
          <p className="text-sm text-muted">
            {t(`${subject.questionCount}টি প্রশ্ন · ${subject.topics.length}টি টপিক`, `${subject.questionCount} question${subject.questionCount === 1 ? "" : "s"} · ${subject.topics.length} topic${subject.topics.length === 1 ? "" : "s"}`)}
          </p>
        </div>
        <span className="flex shrink-0 gap-1">
          <button type="button" onClick={() => setRenaming((v) => !v)} className="flex size-11 items-center justify-center rounded-full hover:bg-line" aria-label={t(`${subject.name} নাম বদলান`, `Rename ${subject.name}`)}>
            <Pencil className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => setConfirmDelete(true)} className="flex size-11 items-center justify-center rounded-full text-cherry hover:bg-cherry-soft" aria-label={t(`${subject.name} মুছুন`, `Delete ${subject.name}`)}>
            <Trash2 className="size-4" aria-hidden />
          </button>
        </span>
      </div>

      {renaming && (
        <div className="mt-3">
          <NameForm
            label={t(`${subject.name} নাম বদলান`, `Rename ${subject.name}`)}
            initialValue={subject.name}
            submitLabel={t("সেভ করুন", "Save")}
            onCancel={() => setRenaming(false)}
            onSubmit={async (name) => {
              await api.put(`/admin/subjects/${subject.id}`, { name });
            }}
            onDone={() => {
              setRenaming(false);
              onChanged();
            }}
          />
        </div>
      )}

      <ul className="mt-3 flex flex-wrap gap-2">
        {subject.topics.map((t) => (
          <TopicChip key={t.id} topic={t} subjectId={subject.id} onChanged={onChanged} />
        ))}
        {!addingTopic && (
          <li>
            <button type="button" onClick={() => setAddingTopic(true)} className="flex min-h-10 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 text-sm font-medium text-muted hover:border-brand hover:text-ink">
              <Plus className="size-3.5" aria-hidden /> {t("টপিক যোগ করুন", "Add topic")}
            </button>
          </li>
        )}
      </ul>

      {addingTopic && (
        <div className="mt-3">
          <NameForm
            label={t("নতুন টপিক", "New topic")}
            placeholder={t("যেমন: সংবিধান", "e.g. Constitution")}
            submitLabel={t("টপিক যোগ করুন", "Add topic")}
            onCancel={() => setAddingTopic(false)}
            onSubmit={async (name) => {
              await api.post("/admin/topics", { subjectId: subject.id, name });
            }}
            onDone={() => {
              setAddingTopic(false);
              onChanged();
            }}
          />
        </div>
      )}

      {confirmDelete && (
        <div className="mt-3 rounded-field border border-cherry/30 bg-cherry-soft p-4">
          <p className="text-sm font-medium text-cherry">“{subject.name}” {t("মুছে ফেলবেন?", "delete?")}</p>
          <p className="mt-1 text-sm text-ink-soft">{t("তখনই সম্ভব যখন এতে কোনো প্রশ্ন বা টপিক নেই।", "Only possible once it has no questions and no topics.")}</p>
          {Boolean(error) && <p className="mt-2 text-sm text-cherry">{errorMessage(error)}</p>}
          <div className="mt-3 flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setConfirmDelete(false);
              }}
            >
              {t("বাতিল", "Cancel")}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busy}
              onClick={() =>
                void run(async () => {
                  await api.delete(`/admin/subjects/${subject.id}`);
                  setConfirmDelete(false);
                  onChanged();
                })
              }
            >
              {t("বিষয় মুছুন", "Delete subject")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function TopicChip({ topic, subjectId, onChanged }: { topic: AdminSubject["topics"][number]; subjectId: string; onChanged: () => void }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { busy, error, run } = useSubmit();

  if (editing) {
    return (
      <li className="w-full">
        <NameForm
          label={t(`${topic.name} নাম বদলান`, `Rename ${topic.name}`)}
          initialValue={topic.name}
          submitLabel={t("সেভ করুন", "Save")}
          onCancel={() => setEditing(false)}
          onSubmit={async (name) => {
            await api.put(`/admin/topics/${topic.id}`, { subjectId, name });
          }}
          onDone={() => {
            setEditing(false);
            onChanged();
          }}
        />
      </li>
    );
  }

  return (
    <li className="relative flex min-h-10 items-center gap-1 rounded-full border border-line-strong bg-paper pr-1 pl-3 text-sm">
      <span className="font-medium">{topic.name}</span>
      <Badge tone="neutral" className="px-2 py-0">
        {topic.questionCount}
      </Badge>
      <button type="button" onClick={() => setEditing(true)} className="flex size-11 items-center justify-center rounded-full hover:bg-line" aria-label={t(`${topic.name} টপিকের নাম বদলান`, `Rename topic ${topic.name}`)}>
        <Pencil className="size-3.5" aria-hidden />
      </button>
      <button type="button" onClick={() => setConfirmDelete(true)} className="flex size-11 items-center justify-center rounded-full text-cherry hover:bg-cherry-soft" aria-label={t(`${topic.name} টপিক মুছুন`, `Delete topic ${topic.name}`)}>
        <Trash2 className="size-3.5" aria-hidden />
      </button>
      {confirmDelete && (
        <span className="absolute inset-x-0 top-full z-10 mt-1 flex flex-col gap-2 rounded-field border border-line bg-surface p-3 shadow-lg">
          <span className="text-sm">
            {t(`“${topic.name}” মুছে ফেলবেন? তখনই সম্ভব যখন এতে কোনো প্রশ্ন নেই।`, `Delete “${topic.name}”? Only possible once it has no questions.`)}
          </span>
          {Boolean(error) && <span className="text-sm text-cherry">{errorMessage(error)}</span>}
          <span className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>
              {t("বাতিল", "Cancel")}
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={busy}
              onClick={() =>
                void run(async () => {
                  await api.delete(`/admin/topics/${topic.id}`);
                  setConfirmDelete(false);
                  onChanged();
                })
              }
            >
              {t("মুছুন", "Delete")}
            </Button>
          </span>
        </span>
      )}
    </li>
  );
}

/** Inline name form used for creating and renaming subjects and topics. */
function NameForm({
  label,
  initialValue = "",
  placeholder,
  submitLabel,
  onCancel,
  onSubmit,
  onDone,
}: {
  label: string;
  initialValue?: string;
  placeholder?: string;
  submitLabel: string;
  onCancel?: () => void;
  onSubmit: (name: string) => Promise<void>;
  onDone: () => void;
}) {
  const t = useT();
  const [name, setName] = useState(initialValue);
  const { busy, error, run } = useSubmit();

  return (
    <form
      className="flex flex-col gap-2 sm:flex-row sm:items-start"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await onSubmit(name.trim());
          onDone();
        });
      }}
    >
      <label className="flex-1">
        <span className="sr-only">{label}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={placeholder} className={inputClass(!!fieldError(error, "name"))} aria-label={label} />

        {Boolean(error) && <span className="mt-1 block text-sm text-cherry">{fieldError(error, "name") ?? errorMessage(error)}</span>}
      </label>
      <Button type="submit" loading={busy}>
        {submitLabel}
      </Button>
      {onCancel && (
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("বাতিল", "Cancel")}
        </Button>
      )}
    </form>
  );
}
