import Link from "next/link";

/** Static page the service worker shows when the network is down. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-start justify-center px-6 py-12">
      <p className="text-sm font-semibold text-brand-deep">You&apos;re offline</p>
      <h1 className="mt-2 text-4xl font-bold tracking-[-0.03em]">Dhrubik needs a connection.</h1>
      <p className="mt-4 text-ink-soft">
        Exams are timed on the server, so they can&apos;t run without one. Your answers are saved up to the last tap —
        reconnect and pick up where you left off.
      </p>
      <Link href="/dashboard" className="mt-8 rounded-full bg-brand px-6 py-3.5 font-semibold text-white">
        Try again
      </Link>
    </main>
  );
}
