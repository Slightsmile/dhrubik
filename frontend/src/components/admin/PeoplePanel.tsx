"use client";

import { useCallback, useState } from "react";
import { api, formatDate, MODE_LABEL } from "@/lib/api";
import type { AdminResult, AdminSubscription, AdminUser, Page } from "@/lib/adminTypes";
import { Badge, Card, ErrorState, PageLoader } from "@/components/ui";
import { useFetch } from "@/lib/useFetch";
import { DataTable, Cell, Pager, SearchInput, useDebounced } from "./ui";

function paged<T>(path: string, term: string, page: number) {
  const params = new URLSearchParams({ page: String(page), pageSize: "20" });
  if (term) params.set("search", term);
  return api.get<Page<T>>(`${path}?${params}`);
}

/** Shared list behaviour: debounced search, paging, loading and error states. */
function usePaged<T>(path: string) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebounced(search.trim());
  const source = useCallback(() => paged<T>(path, term, page), [path, term, page]);
  return {
    search,
    page,
    setPage,
    setSearch: (v: string) => {
      setSearch(v);
      setPage(1);
    },
    ...useFetch(source),
  };
}

function ListState({ loading, error, total, reload, children }: { loading: boolean; error: { message: string } | null; total?: number; reload: () => Promise<void>; children: React.ReactNode }) {
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error.message} onRetry={() => void reload()} />;
  if (total === 0) return <p className="rounded-card border border-line bg-surface p-8 text-center text-sm text-muted">No records match.</p>;
  return <>{children}</>;
}

const PLAN_BADGE = { FREE: "neutral", PRO: "moss" } as const;

export function UsersPanel() {
  const list = usePaged<AdminUser>("/admin/users");
  return (
    <section className="flex flex-col gap-4">
      <SearchInput value={list.search} onChange={list.setSearch} placeholder="Search by name or email" />
      <ListState loading={list.loading} error={list.error} total={list.data?.total} reload={list.reload}>
        {list.data && (
          <>
            <div className="hidden md:block">
              <DataTable head={["User", "Role", "Plan", "Exams", "Joined"]}>
                {list.data.items.map((u) => (
                  <tr key={u.id} className="hover:bg-paper/60">
                    <Cell>
                      <span className="block font-medium">{u.name}</span>
                      <span className="block text-xs text-muted">{u.email}</span>
                    </Cell>
                    <Cell>{u.role === "ADMIN" ? <Badge>Admin</Badge> : <span className="text-muted">User</span>}</Cell>
                    <Cell>
                      <Badge tone={PLAN_BADGE[u.subscription?.plan ?? "FREE"]}>
                        {u.subscription?.plan ?? "FREE"}
                      </Badge>
                      {u.subscription?.status === "EXPIRED" && <span className="ml-1 text-xs text-cherry">expired</span>}
                    </Cell>
                    <Cell className="tnum">{u.attemptCount}</Cell>
                    <Cell className="tnum whitespace-nowrap text-muted">{formatDate(u.createdAt)}</Cell>
                  </tr>
                ))}
              </DataTable>
            </div>
            <ul className="flex flex-col gap-2 md:hidden">
              {list.data.items.map((u) => (
                <li key={u.id}>
                  <Card className="p-4">
                    <p className="break-words font-semibold">{u.name}</p>
                    <p className="break-all text-sm text-muted">{u.email}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-3 text-sm">
                      <div>
                        <dt className="text-xs text-muted">Role</dt>
                        <dd className="mt-0.5">{u.role === "ADMIN" ? <Badge>Admin</Badge> : "User"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Plan</dt>
                        <dd className="mt-0.5">
                          <Badge tone={PLAN_BADGE[u.subscription?.plan ?? "FREE"]}>{u.subscription?.plan ?? "FREE"}</Badge>
                          {u.subscription?.status === "EXPIRED" && <span className="ml-1 text-xs text-cherry">expired</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Exams</dt>
                        <dd className="tnum mt-0.5">{u.attemptCount}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Joined</dt>
                        <dd className="tnum mt-0.5">{formatDate(u.createdAt)}</dd>
                      </div>
                    </dl>
                  </Card>
                </li>
              ))}
            </ul>
            <Pager page={list.data} onChange={list.setPage} />
          </>
        )}
      </ListState>
    </section>
  );
}

export function SubscriptionsPanel() {
  const list = usePaged<AdminSubscription>("/admin/subscriptions");
  return (
    <section className="flex flex-col gap-4">
      <SearchInput value={list.search} onChange={list.setSearch} placeholder="Search by user or email" />
      <ListState loading={list.loading} error={list.error} total={list.data?.total} reload={list.reload}>
        {list.data && (
          <>
            <div className="hidden md:block">
              <DataTable head={["User", "Plan", "Status", "Valid until", "Method", "Reference"]}>
                {list.data.items.map((s) => (
                  <tr key={s.id} className="hover:bg-paper/60">
                    <Cell>
                      <span className="block font-medium">{s.userName}</span>
                      <span className="block text-xs text-muted">{s.email}</span>
                    </Cell>
                    <Cell>{s.plan}</Cell>
                    <Cell><Badge tone={s.status === "ACTIVE" ? "moss" : "neutral"}>{s.status}</Badge></Cell>
                    <Cell className="tnum whitespace-nowrap">{formatDate(s.expiryDate)}</Cell>
                    <Cell className="whitespace-nowrap">{s.paymentMethod === "SIMULATED_BKASH" ? "bKash / Nagad" : "Card / SSLCommerz"}</Cell>
                    <Cell className="font-mono text-xs">{s.paymentRef}</Cell>
                  </tr>
                ))}
              </DataTable>
            </div>
            <ul className="flex flex-col gap-2 md:hidden">
              {list.data.items.map((s) => (
                <li key={s.id}>
                  <Card className="p-4">
                    <p className="break-words font-semibold">{s.userName}</p>
                    <p className="break-all text-sm text-muted">{s.email}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-3 text-sm">
                      <div>
                        <dt className="text-xs text-muted">Plan</dt>
                        <dd className="mt-0.5">{s.plan}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Status</dt>
                        <dd className="mt-0.5"><Badge tone={s.status === "ACTIVE" ? "moss" : "neutral"}>{s.status}</Badge></dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Valid until</dt>
                        <dd className="tnum mt-0.5">{formatDate(s.expiryDate)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Method</dt>
                        <dd className="mt-0.5">{s.paymentMethod === "SIMULATED_BKASH" ? "bKash / Nagad" : "Card / SSLCommerz"}</dd>
                      </div>
                      <div className="col-span-2 min-w-0">
                        <dt className="text-xs text-muted">Reference</dt>
                        <dd className="mt-0.5 break-all font-mono text-xs">{s.paymentRef}</dd>
                      </div>
                    </dl>
                  </Card>
                </li>
              ))}
            </ul>
            <Pager page={list.data} onChange={list.setPage} />
          </>
        )}
      </ListState>
    </section>
  );
}

export function ResultsPanel() {
  const list = usePaged<AdminResult>("/admin/results");
  return (
    <section className="flex flex-col gap-4">
      <SearchInput value={list.search} onChange={list.setSearch} placeholder="Search by name or email" />
      <ListState loading={list.loading} error={list.error} total={list.data?.total} reload={list.reload}>
        {list.data && (
          <>
            <div className="hidden md:block">
              <DataTable head={["User", "Exam", "Submitted", "Score", "Result"]}>
                {list.data.items.map((r) => (
                  <tr key={r.id} className="hover:bg-paper/60">
                    <Cell>
                      <span className="block font-medium">{r.userName}</span>
                      <span className="block text-xs text-muted">{r.email}</span>
                    </Cell>
                    <Cell>
                      <span className="block font-medium">{MODE_LABEL[r.mode]}</span>
                      <span className="tnum block text-xs text-muted">{r.correctCount} right · {r.incorrectCount} wrong · {r.unansweredCount} skipped</span>
                    </Cell>
                    <Cell className="tnum whitespace-nowrap text-muted">{r.submittedAt ? formatDate(r.submittedAt) : "—"}</Cell>
                    <Cell className="tnum">{r.score.toFixed(1)} / {r.totalQuestions}<span className="block text-xs text-muted">{r.percentage.toFixed(1)}%</span></Cell>
                    <Cell><Badge tone={r.passed ? "moss" : "cherry"}>{r.passed ? "Pass" : "Fail"}</Badge></Cell>
                  </tr>
                ))}
              </DataTable>
            </div>
            <ul className="flex flex-col gap-2 md:hidden">
              {list.data.items.map((r) => (
                <li key={r.id}>
                  <Card className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-semibold">{r.userName}</p>
                        <p className="break-all text-sm text-muted">{r.email}</p>
                      </div>
                      <Badge tone={r.passed ? "moss" : "cherry"}>{r.passed ? "Pass" : "Fail"}</Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-3 text-sm">
                      <div>
                        <dt className="text-xs text-muted">Exam</dt>
                        <dd className="mt-0.5">{MODE_LABEL[r.mode]}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Submitted</dt>
                        <dd className="tnum mt-0.5">{r.submittedAt ? formatDate(r.submittedAt) : "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Score</dt>
                        <dd className="tnum mt-0.5">
                          {r.score.toFixed(1)} / {r.totalQuestions}
                          <span className="ml-1 text-xs text-muted">({r.percentage.toFixed(1)}%)</span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted">Answers</dt>
                        <dd className="mt-0.5 text-xs">{r.correctCount} right · {r.incorrectCount} wrong · {r.unansweredCount} skipped</dd>
                      </div>
                    </dl>
                  </Card>
                </li>
              ))}
            </ul>
            <Pager page={list.data} onChange={list.setPage} />
          </>
        )}
      </ListState>
    </section>
  );
}
