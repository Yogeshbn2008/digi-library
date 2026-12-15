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
    <main className="mx-auto max-w-4xl px-6 py-10">
      <Suspense
        fallback={
          <div className="space-y-4 animate-pulse-subtle">
            <div className="h-8 w-48 rounded bg-muted-bg" />
            <div className="card p-6"><div className="h-24 rounded bg-muted-bg" /></div>
          </div>
        }
      >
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
    <div className="animate-fade-in">
      <header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="eyebrow mb-1.5">Borrower Record</p>
          <h1 className="font-display text-3xl font-semibold">My books</h1>
          <p className="mt-1 text-sm text-muted">
            {student.name} · <span className="font-mono">{student.registration_no}</span>
          </p>
        </div>
        <Link href="/profile" className="btn-secondary text-sm">
          Account &amp; Profile
        </Link>
      </header>

      {msg && <div className="alert alert-success mb-4">{msg}</div>}
      {error && <div className="alert alert-danger mb-4">{error}</div>}

      {reminders.length > 0 && (
        <div className="alert alert-warning mb-8 flex-col gap-1.5">
          <div className="font-semibold">Attention needed</div>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {reminders.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Borrowed Now */}
      <section className="mb-10">
        <div className="mb-4 flex items-center gap-2.5">
          <h2 className="font-display text-xl font-semibold">Borrowed now</h2>
          {current.length > 0 && <span className="badge badge-primary">{current.length}</span>}
        </div>
        {current.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-sm font-medium text-foreground">No active loans</p>
            <p className="mt-1 text-xs text-muted">Browse the catalog to find your next book.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {current.map((l) => {
              const f = flag(l.due_date);
              return (
                <div
                  key={l.id}
                  className={`card p-4 ${f === "overdue" ? "border-danger/40" : ""}`}
                >
                  <div className="font-display text-base font-semibold">{l.title}</div>
                  <div className="mt-0.5 font-mono text-xs text-muted">{l.book_code ?? "No code"}</div>
                  <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2.5 text-sm">
                    <span className="text-muted">Due {fmt(l.due_date)}</span>
                    {f === "overdue" ? (
                      <span className="badge badge-danger">Overdue</span>
                    ) : f === "soon" ? (
                      <span className="badge badge-warning">Due soon</span>
                    ) : (
                      <span className="badge badge-success">On time</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Reservations */}
      <section className="mb-10">
        <h2 className="font-display text-xl font-semibold mb-4">My reservations</h2>
        {reservations.length === 0 ? (
          <div className="card p-6 text-sm text-muted">
            You have no reservations. Select <strong className="text-foreground">Reserve copy</strong> on a borrowed book in the library.
          </div>
        ) : (
          <ul className="space-y-3">
            {reservations.map((r) => (
              <li key={r.id} className="card flex items-center justify-between gap-4 p-4">
                <div>
                  <div className="font-display font-semibold">{r.title}</div>
                  <div className="mt-1 text-sm">
                    {r.status === "ready" ? (
                      <span className="font-medium text-success">
                        Ready for pickup until {fmt(r.expires_at)} — ask the committee.
                      </span>
                    ) : (
                      <span className="text-muted">
                        Position #{Number(r.position)} in waiting queue
                      </span>
                    )}
                  </div>
                </div>
                <form action={cancelReservation}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn-secondary py-1.5 px-3 text-xs">Cancel</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Loan History */}
      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold mb-4">Reading history</h2>
        {past.length === 0 ? (
          <div className="card p-6 text-sm text-muted">No returned books recorded yet.</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Borrowed</th>
                  <th>Returned</th>
                </tr>
              </thead>
              <tbody>
                {past.map((l) => (
                  <tr key={l.id}>
                    <td className="font-medium">{l.title}</td>
                    <td className="text-muted">{fmt(l.issue_date)}</td>
                    <td><span className="badge badge-success">{fmt(l.return_date)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Link href="/" className="text-sm text-muted transition-colors hover:text-foreground">
        ← Back to the library
      </Link>
    </div>
  );
}