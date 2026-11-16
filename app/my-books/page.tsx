import { Suspense } from "react";
import Link from "next/link";
import { requireStudent, getStudentLoans } from "@/lib/student-auth";
import { getMyReservations } from "@/lib/reservations";
import { cancelReservation } from "../reservation-actions";
import { todayIST, dateToIso, addDays } from "@/lib/dates";

type SearchParams = Promise<{ msg?: string; error?: string }>;

const fmt = (d: Date | null) =>
  d ? new Date(d).toLocaleDateString("en-IN") : "—";

export default function MyBooksPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <Suspense fallback={<p className="text-gray-500">Loading...</p>}>
        <MyBooksContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function MyBooksContent({ searchParams }: { searchParams: SearchParams }) {
  const student = await requireStudent();
  const { msg, error } = await searchParams;
  const [loans, reservations] = await Promise.all([
    getStudentLoans(student.registration_no),
    getMyReservations(student.id),
  ]);

  const today = todayIST();
  const soonLimit = addDays(today, 2);
  const current = loans.filter((l) => !l.return_date);
  const past = loans.filter((l) => l.return_date);

  const flag = (due: Date) => {
    const d = dateToIso(new Date(due));
    return d < today ? "overdue" : d <= soonLimit ? "soon" : null;
  };

  const reminders: string[] = [];
  for (const l of current) {
    const f = flag(l.due_date);
    if (f === "overdue") reminders.push(`"${l.title}" was due on ${fmt(l.due_date)}. Please return it.`);
    else if (f === "soon") reminders.push(`"${l.title}" is due on ${fmt(l.due_date)}.`);
  }
  for (const r of reservations) {
    if (r.status === "ready") {
      reminders.push(`"${r.title}" is ready for you until ${fmt(r.expires_at)}. Ask the committee for it.`);
    }
  }

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">My books</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {student.name} ({student.registration_no})
          </p>
        </div>
        <Link href="/profile" className="rounded-md border border-gray-400 px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">
          My profile
        </Link>
      </div>

      {msg && <p className="mb-4 rounded bg-green-100 p-2 text-sm text-green-800 dark:bg-green-900 dark:text-green-100">{msg}</p>}
      {error && <p className="mb-4 rounded bg-red-100 p-2 text-sm text-red-700 dark:bg-red-900 dark:text-red-100">{error}</p>}

      {reminders.length > 0 && (
        <div className="mb-6 rounded-lg bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-100">
          <div className="mb-1 font-semibold">Reminders</div>
          <ul className="list-disc space-y-1 pl-5">
            {reminders.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      <h2 className="mb-2 text-lg font-semibold">Borrowed now</h2>
      {current.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">You have no books at the moment.</p>
      ) : (
        <ul className="mb-6 space-y-2">
          {current.map((l) => {
            const f = flag(l.due_date);
            return (
              <li key={l.id} className="rounded-lg border border-gray-300 p-3 dark:border-gray-700">
                <div className="font-semibold">{l.title}</div>
                <div className="text-xs text-gray-500">{l.book_code ?? "no code"}</div>
                <div className="mt-1 text-sm">
                  Due {fmt(l.due_date)}{" "}
                  {f === "overdue" && <span className="font-semibold text-red-600">(overdue)</span>}
                  {f === "soon" && <span className="font-semibold text-amber-600">(due soon)</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-2 text-lg font-semibold">My reservations</h2>
      {reservations.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">
          You have no reservations. Use <strong>Reserve</strong> on a borrowed book in the library.
        </p>
      ) : (
        <ul className="mb-6 space-y-2">
          {reservations.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-300 p-3 dark:border-gray-700">
              <div>
                <div className="font-semibold">{r.title}</div>
                <div className="text-sm">
                  {r.status === "ready" ? (
                    <span className="text-green-700 dark:text-green-400">
                      Ready for you until {fmt(r.expires_at)}. Ask the committee for it.
                    </span>
                  ) : (
                    <span className="text-gray-600 dark:text-gray-400">
                      Number {Number(r.position)} in line
                    </span>
                  )}
                </div>
              </div>
              <form action={cancelReservation}>
                <input type="hidden" name="id" value={r.id} />
                <button className="rounded-md border border-gray-400 px-3 py-1.5 text-sm hover:bg-gray-100 dark:hover:bg-gray-800">
                  Cancel
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mb-2 text-lg font-semibold">History</h2>
      {past.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">No returned books yet.</p>
      ) : (
        <ul className="mb-6 space-y-1 text-sm">
          {past.map((l) => (
            <li key={l.id}>
              {l.title}{" "}
              <span className="text-gray-500">
                - borrowed {fmt(l.issue_date)}, returned {fmt(l.return_date)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Link href="/" className="underline">Back to the library</Link>
    </>
  );
}