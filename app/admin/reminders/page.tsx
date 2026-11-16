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
    <main className="mx-auto max-w-5xl p-6">
      <h1 className="mb-4 text-2xl font-bold">Reminders and reservations</h1>
      <Suspense fallback={<p className="text-gray-500">Loading...</p>}>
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
    <>
      {msg && <p className="mb-4 rounded bg-green-100 p-2 text-sm text-green-800 dark:bg-green-900 dark:text-green-100">{msg}</p>}

      <h2 className="mb-2 text-lg font-semibold">Due within 2 days or overdue ({loans.length})</h2>
      {loans.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">Nothing is due soon.</p>
      ) : (
        <>
          <div className="mb-3 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="p-2">Book</th>
                  <th className="p-2">Borrower</th>
                  <th className="p-2">Room</th>
                  <th className="p-2">Due</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((r) => {
                  const late = Number(r.days_late);
                  return (
                    <tr key={r.id} className="border-b">
                      <td className="p-2">
                        {r.title}
                        <div className="text-xs text-gray-500">{r.book_code ?? "no code"}</div>
                      </td>
                      <td className="p-2">
                        {r.borrower_name}
                        <div className="text-xs text-gray-500">{r.registration_no}</div>
                      </td>
                      <td className="p-2">{r.room_no ?? "—"}</td>
                      <td className="p-2">{fmt(r.due_date)}</td>
                      <td className={`p-2 font-medium ${late > 0 ? "text-red-600" : "text-amber-600"}`}>
                        {dueText(late)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <details className="mb-6 rounded border border-gray-300 p-3 dark:border-gray-700">
            <summary className="cursor-pointer text-sm font-medium">Copy-ready list for messages</summary>
            <p className="my-2 text-xs text-gray-500">
              Contains student names. Send privately, not in a public group.
            </p>
            <textarea
              readOnly
              rows={Math.min(12, lines.length + 1)}
              defaultValue={lines.join("\n")}
              className="w-full rounded border border-gray-300 p-2 text-sm dark:border-gray-700 dark:bg-gray-900"
            />
          </details>
        </>
      )}

      <h2 className="mb-2 text-lg font-semibold">Reservations ({reservations.length})</h2>
      {reservations.length === 0 ? (
        <p className="mb-6 text-sm text-gray-500">No active reservations.</p>
      ) : (
        <div className="mb-6 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-2">Book</th>
                <th className="p-2">Student</th>
                <th className="p-2">Room</th>
                <th className="p-2">Status</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((r) => (
                <tr key={r.id} className="border-b">
                  <td className="p-2">
                    {r.title}
                    <div className="text-xs text-gray-500">{r.book_code ?? "no code"}</div>
                  </td>
                  <td className="p-2">
                    {r.name}
                    <div className="text-xs text-gray-500">{r.registration_no}</div>
                  </td>
                  <td className="p-2">{r.room_no ?? "—"}</td>
                  <td className="p-2">
                    {r.status === "ready" ? (
                      <span className="font-medium text-green-700 dark:text-green-400">
                        Ready, hold until {fmt(r.expires_at)}
                      </span>
                    ) : (
                      <span className="text-gray-600 dark:text-gray-400">Waiting since {fmt(r.created_at)}</span>
                    )}
                  </td>
                  <td className="p-2">
                    <form action={adminCancelReservation}>
                      <input type="hidden" name="id" value={r.id} />
                      <button className="text-blue-600 underline">Cancel</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Link href="/admin" className="underline">Back to dashboard</Link>
    </>
  );
}