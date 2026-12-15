import { Suspense } from "react";
import Link from "next/link";
import { loginStudent } from "../student-actions";
import { login as loginAdmin } from "../admin/actions";
import PasswordInput from "@/components/PasswordInput";

type SearchParams = Promise<{ as?: string; error?: string; msg?: string }>;

const STUDENT_MESSAGES: Record<string, string> = {
  "1": "Invalid registration number or password.",
  locked: "Too many failed attempts. Please wait 15 minutes and try again.",
  pending: "Your request is still waiting for approval by the committee.",
  rejected: "Your request was not approved. Please contact the committee, then request access again.",
  blocked: "This account is blocked. Please contact the committee.",
};

const ADMIN_MESSAGES: Record<string, string> = {
  "1": "Invalid username or password.",
  locked: "Too many failed attempts. Please wait 15 minutes and try again.",
};

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-[80vh] items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm animate-fade-in-up">
        <div className="mb-7 text-center">
          <p className="eyebrow mb-2">Resident Archive</p>
          <h1 className="font-display text-3xl font-semibold text-foreground">
            Hostel Library
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Sign in to browse the catalog and manage your loans
          </p>
        </div>

        <div className="card p-6">
          <Suspense>
            <LoginPanel searchParams={searchParams} />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-sm">
          <Link href="/" className="text-muted transition-colors hover:text-foreground">
            ← Back to the library
          </Link>
        </p>
      </div>
    </main>
  );
}

async function LoginPanel({ searchParams }: { searchParams: SearchParams }) {
  const { as, error, msg } = await searchParams;
  const committee = as === "committee";

  const tab = "flex-1 rounded-md py-2 text-center text-sm font-medium transition-colors";
  const active = "bg-primary text-primary-fg shadow-xs";
  const idle = "text-muted hover:text-foreground";
  const label = "mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted";

  const messages = committee ? ADMIN_MESSAGES : STUDENT_MESSAGES;

  return (
    <>
      <nav
        role="tablist"
        aria-label="Login type"
        className="mb-5 flex gap-1 rounded-lg border border-border bg-muted-bg p-1"
      >
        <Link role="tab" aria-selected={!committee} href="/login" className={`${tab} ${!committee ? active : idle}`}>
          Student
        </Link>
        <Link role="tab" aria-selected={committee} href="/login?as=committee" className={`${tab} ${committee ? active : idle}`}>
          Committee
        </Link>
      </nav>

      {!committee && msg && <div className="alert alert-success mb-4">{msg}</div>}
      {error && (
        <div className="alert alert-danger mb-4">
          {messages[error] ?? messages["1"]}
        </div>
      )}

      {committee ? (
        <>
          <form action={loginAdmin} className="space-y-4">
            <div>
              <label htmlFor="username" className={label}>Username</label>
              <input id="username" name="username" required autoComplete="username" className="input" />
            </div>
            <div>
              <label htmlFor="password" className={label}>Password</label>
              <PasswordInput id="password" name="password" required autoComplete="current-password" />
            </div>
            <button className="btn-primary w-full">Log in as committee</button>
          </form>
          <p className="mt-4 text-center text-xs text-muted">
            Authorized library committee members only.
          </p>
        </>
      ) : (
        <>
          <form action={loginStudent} className="space-y-4">
            <div>
              <label htmlFor="registration_no" className={label}>Registration number</label>
              <input id="registration_no" name="registration_no" required maxLength={30} autoComplete="username" className="input font-mono" />
            </div>
            <div>
              <label htmlFor="password" className={label}>Password</label>
              <PasswordInput id="password" name="password" required autoComplete="current-password" />
            </div>
            <button className="btn-primary w-full">Sign in</button>
          </form>
          <p className="mt-5 text-center text-sm text-muted">
            New resident?{" "}
            <Link href="/register" className="font-medium text-foreground underline decoration-accent underline-offset-4 hover:text-accent">
              Request access
            </Link>
          </p>
        </>
      )}
    </>
  );
}