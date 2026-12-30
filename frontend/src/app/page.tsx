import { cacheLife } from "next/cache";
import LandingClient, { type SubjectSummary } from "@/components/LandingClient";

/**
 * Question-bank counts for the hero proof line and syllabus list. Fetched on
 * the server and cached briefly so crawlers and no-JS visitors get the real
 * numbers in the first HTML response instead of the fallback copy.
 */
async function getInitialSubjects(): Promise<SubjectSummary[] | null> {
  "use cache";
  cacheLife("minutes");
  const apiOrigin = process.env.API_PROXY_TARGET ?? "http://localhost:4000";
  try {
    const res = await fetch(`${apiOrigin}/api/questions/subjects`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { subjects?: unknown };
    return Array.isArray(data.subjects) ? (data.subjects as SubjectSummary[]) : null;
  } catch {
    return null;
  }
}

export default async function Page() {
  const initialSubjects = await getInitialSubjects();
  return <LandingClient initialSubjects={initialSubjects} />;
}
