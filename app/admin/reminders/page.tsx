import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getReminderList, getAdminReservations } from "@/lib/reservations";
import { adminCancelReservation } from "../reservation-actions";

type SearchParams = Promise<{ msg?: string }>;

const fmt = (d: Date | null) =>
  d ? new Date(d).toLocaleDateString("en-IN") : "—";

const dueText = (daysLate: number) =>
  daysLate > 0
    ? `overdue by ${daysLate} day${daysLate === 1 ? "" : "s"}`
    : daysLate === 0
    ? "due today"
    : `due in ${-daysLate} day${daysLate === -1 ? "" : "s"}`;

export default function RemindersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 border-b border-border pb-6">
        <p className="eyebrow mb-1.5">Committee Desk</p>
        <h1 className="font-display text-3xl font-semibold">Reminders &amp; reservations</h1>
      </header>
      <Suspense fallback={<div className="card p-10 animate-pulse-subtle"><div className="h-24 rounded bg-muted-bg" /></div>}>
        <RemindersContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function RemindersContent({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const { msg } = await searchParams;
  const [loans, reservations] = await Promise.all([getReminderList(), getAdminReservations()]);

  const lines = loans.map(
    (r) =>
      `${r.borrower_name}${r.room_no ? ` (room ${r.room_no})` : ""}: "${r.title}" - ${dueText(Number(r.days_late))}`
  );

  return (
    <div className="animate-fade-in">
      {msg && <div className="alert alert-success mb-6">{msg}</div>}

      <section className="mb-10">
        <h2 className="font-display text-xl font-semibold mb-4">
          Due within 2 days or overdue ({loans.length})
        </h2>
        {loans.length === 0 ? (
          <div className="card p-6 text-sm text-muted">Nothing is due soon.</div>
        ) : (
          <>
            <div className="table-wrapper mb-4">
              <table className="min-w-[680px]">
                <thead>
                  <tr>
                    <th>Book</th>
                    <th>Borrower</th>
                    <th>Room</th>
                    <th>Due</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loans.map((r) => {
                    const late = Number(r.days_late);
                    return (
                      <tr key={r.id}>
                        <td>
                          <span className="font-medium">{r.title}</span>
                          <div className="font-mono text-xs text-muted">{r.book_code ?? "no code"}</div>
                        </td>
                        <td>
                          <span className="font-medium">{r.borrower_name}</span>
                          <div className="font-mono text-xs text-muted">{r.registration_no}</div>
                        </td>
                        <td className="font-mono text-sm">{r.room_no ?? "—"}</td>
                        <td className="text-muted">{fmt(r.due_date)}</td>
                        <td>
                          <span className={`badge ${late > 0 ? "badge-danger" : "badge-warning"}`}>
                            {dueText(late)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <details className="card p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Copy-ready list for private messages
              </summary>
              <p className="my-2 text-xs text-muted">
                Contains student names. Send privately rather than in a public group.
              </p>
              <textarea
                readOnly
                rows={Math.min(12, lines.length + 1)}
                defaultValue={lines.join("\n")}
                className="input font-mono text-xs"
              />
            </details>
          </>
        )}
      </section>

      <section className="mb-8">
        <h2 className="font-display text-xl font-semibold mb-4">
          Active reservations ({reservations.length})
        </h2>
        {reservations.length === 0 ? (
          <div className="card p-6 text-sm text-muted">No active reservations.</div>
        ) : (
          <div className="table-wrapper">
            <table className="min-w-[720px]">
              <thead>
                <tr>
                  <th>Book</th>
                  <th>Student</th>
                  <th>Room</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="font-medium">{r.title}</span>
                      <div className="font-mono text-xs text-muted">{r.book_code ?? "no code"}</div>
                    </td>
                    <td>
                      <span className="font-medium">{r.name}</span>
                      <div className="font-mono text-xs text-muted">{r.registration_no}</div>
                    </td>
                    <td className="font-mono text-sm">{r.room_no ?? "—"}</td>
                    <td>
                      {r.status === "ready" ? (
                        <span className="badge badge-success">
                          Ready · hold until {fmt(r.expires_at)}
                        </span>
                      ) : (
                        <span className="badge badge-muted">
                          Waiting since {fmt(r.created_at)}
                        </span>
                      )}
                    </td>
                    <td>
                      <form action={adminCancelReservation}>
                        <input type="hidden" name="id" value={r.id} />
                        <button className="btn-danger py-1 px-3 text-xs">Cancel</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Link href="/admin" className="text-sm text-muted transition-colors hover:text-foreground">
        ← Back to dashboard
      </Link>
    </div>
  );
}