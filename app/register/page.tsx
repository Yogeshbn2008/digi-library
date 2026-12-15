import { Suspense } from "react";
import Link from "next/link";
import { registerStudent } from "../student-actions";

type SearchParams = Promise<{ error?: string }>;

export default function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-[80vh] items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm animate-fade-in-up">
        <div className="mb-7 text-center">
          <p className="eyebrow mb-2">Membership</p>
          <h1 className="font-display text-3xl font-semibold text-foreground">
            Request access
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Submit your hostel details. You can sign in once the committee approves your request.
          </p>
        </div>

        <div className="card p-6">
          <Suspense>
            <RegisterForm searchParams={searchParams} />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-sm text-muted">
          Already approved?{" "}
          <Link href="/login" className="font-medium text-foreground underline decoration-accent underline-offset-4 hover:text-accent">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

async function RegisterForm({ searchParams }: { searchParams: SearchParams }) {
  const { error } = await searchParams;
  const needsCode = Boolean(process.env.JOIN_CODE);
  const label = "mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted";

  return (
    <>
      {error && <div className="alert alert-danger mb-4">{error}</div>}
      <form action={registerStudent} className="space-y-4">
        {needsCode && (
          <div>
            <label htmlFor="join_code" className={label}>Hostel code (ask committee)</label>
            <input id="join_code" name="join_code" required maxLength={64} autoComplete="off" className="input font-mono" />
          </div>
        )}
        <div>
          <label htmlFor="registration_no" className={label}>Registration number</label>
          <input id="registration_no" name="registration_no" required maxLength={30} autoComplete="username" className="input font-mono" />
        </div>
        <div>
          <label htmlFor="name" className={label}>Full name</label>
          <input id="name" name="name" required maxLength={100} autoComplete="name" className="input" />
        </div>
        <div>
          <label htmlFor="room_no" className={label}>Room number (e.g. B-214)</label>
          <input id="room_no" name="room_no" required maxLength={10} autoComplete="off" className="input font-mono" />
        </div>
        <div>
          <label htmlFor="password" className={label}>Password (8+ characters)</label>
          <input id="password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="input" />
        </div>
        <div>
          <label htmlFor="confirm" className={label}>Repeat password</label>
          <input id="confirm" name="confirm" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className="input" />
        </div>
        <button className="btn-primary w-full">Send request</button>
      </form>
    </>
  );
}