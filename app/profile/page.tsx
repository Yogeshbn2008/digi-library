import { Suspense } from "react";
import Link from "next/link";
import { requireStudent, getStudentLoans } from "@/lib/student-auth";
import { logoutStudent, changeStudentPassword, updateRoom, updateEmailPrefs } from "../student-actions";
import { getEmailPrefs } from "@/lib/reminders";

type SearchParams = Promise<{ msg?: string; error?: string }>;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

export default function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <Suspense fallback={<div className="card p-8 animate-pulse-subtle"><div className="h-32 rounded bg-muted-bg" /></div>}>
        <ProfileContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ProfileContent({ searchParams }: { searchParams: SearchParams }) {
  const student = await requireStudent();
  const { msg, error } = await searchParams;
  const loans = await getStudentLoans(student.registration_no);
  const borrowedNow = loans.filter((l) => !l.return_date).length;
  const prefs = await getEmailPrefs(student.id);

  const label = "mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted";
  const row = "flex items-center justify-between gap-3 border-b border-border/70 py-2.5 text-sm";

  return (
    <div className="animate-fade-in">
      <header className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary font-display text-xl font-semibold text-primary-fg">
            {initials(student.name)}
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold">{student.name}</h1>
            <div className="mt-1 flex items-center gap-2">
              <span className="badge badge-success">Approved resident</span>
              <span className="font-mono text-xs text-muted">{student.registration_no}</span>
            </div>
          </div>
        </div>
        <form action={logoutStudent}>
          <button className="btn-secondary text-sm">Log out</button>
        </form>
      </header>

      {msg && <div className="alert alert-success mb-4">{msg}</div>}
      {error && <div className="alert alert-danger mb-4">{error}</div>}
      {!student.room_no && (
        <div className="alert alert-warning mb-6">
          Please add your room number below so the committee can reach you if needed.
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold mb-3">Resident details</h2>
          <div className={row}>
            <span className="text-muted">Registration no.</span>
            <span className="font-mono">{student.registration_no}</span>
          </div>
          <div className={row}>
            <span className="text-muted">Books borrowed now</span>
            <Link href="/my-books" className="font-medium underline decoration-accent underline-offset-4">
              {borrowedNow}
            </Link>
          </div>
          <form action={updateRoom} className="mt-4">
            <label htmlFor="room_no" className={label}>Room number</label>
            <div className="flex gap-2">
              <input id="room_no" name="room_no" defaultValue={student.room_no ?? ""} required maxLength={10} autoComplete="off" className="input font-mono" />
              <button className="btn-secondary shrink-0">Save</button>
            </div>
          </form>
          <p className="mt-3 text-xs text-muted">
            Name and registration number can only be updated by the committee.
          </p>
        </section>

        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold mb-4">Change password</h2>
          <form action={changeStudentPassword} className="space-y-3.5">
            <div>
              <label htmlFor="current" className={label}>Current password</label>
              <input id="current" name="current" type="password" required autoComplete="current-password" className="input" />
            </div>
            <div>
              <label htmlFor="next" className={label}>New password (8+ characters)</label>
              <input id="next" name="next" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="input" />
            </div>
            <div>
              <label htmlFor="confirm" className={label}>Repeat new password</label>
              <input id="confirm" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="input" />
            </div>
            <button className="btn-primary w-full sm:w-auto">Update password</button>
          </form>
        </section>

        <section className="card p-6 md:col-span-2">
          <h2 className="font-display text-lg font-semibold mb-1">Email reminders (optional)</h2>
          <p className="mb-4 text-sm text-muted">
            Receive an email when a book is due soon, overdue, or when a reserved copy becomes ready. Turning this off deletes your stored email.
          </p>
          <form action={updateEmailPrefs} className="space-y-4 max-w-md">
            <div>
              <label htmlFor="email" className={label}>Email address</label>
              <input id="email" name="email" type="email" defaultValue={prefs.email ?? ""} maxLength={254} autoComplete="email" className="input" />
            </div>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input type="checkbox" name="email_reminders" defaultChecked={Boolean(prefs.email_reminders)} className="h-4 w-4 accent-primary" />
              <span>Send me email reminders</span>
            </label>
            <button className="btn-primary">Save preferences</button>
          </form>
        </section>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-5 text-sm">
        <Link href="/my-books" className="text-muted hover:text-foreground transition-colors">
          My books
        </Link>
        <Link href="/" className="text-muted hover:text-foreground transition-colors">
          ← Back to the library
        </Link>
      </div>
    </div>
  );
}