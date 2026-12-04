import Link from "next/link";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-col items-center gap-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">
          Personal Finance Tracker
        </h1>
        <p className="max-w-md text-zinc-600 dark:text-zinc-400">
          Track expenses, bills, and inbound cash flows.
        </p>
        <Link
          href="/cashflows"
          className="rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white dark:bg-white dark:text-zinc-900"
        >
          Manage cash flows
        </Link>
      </main>
    </div>
  );
}
