import Link from "next/link";
import { getCurrentStudent } from "@/lib/student-auth";
import { getCurrentAdmin } from "@/lib/auth";
import { getStudentAlerts } from "@/lib/reservations";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

export default async function AccountNav() {
  const [student, admin] = await Promise.all([getCurrentStudent(), getCurrentAdmin()]);

  if (student) {
    const alerts = await getStudentAlerts(student.id, student.registration_no);
    return (
      <div className="flex items-center gap-3 text-sm">
        <Link
          href="/my-books"
          className="btn-secondary py-1.5 px-3.5 text-sm"
        >
          My books
          {alerts > 0 && (
            <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-[11px] font-semibold text-white">
              {alerts}
            </span>
          )}
        </Link>
        <Link
          href="/profile"
          aria-label="Open my profile"
          className="flex items-center gap-2.5 rounded-full border border-border bg-card py-1 pl-1 pr-3.5 shadow-xs transition-colors hover:border-accent/60"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-fg">
            {initials(student.name)}
          </span>
          <span className="hidden max-w-[8.5rem] truncate font-medium sm:inline">
            {student.name}
          </span>
        </Link>
      </div>
    );
  }

  if (admin) {
    return (
      <Link href="/admin" className="btn-primary py-2 px-4 text-sm">
        Committee dashboard
      </Link>
    );
  }

  return (
    <Link href="/login" className="btn-primary py-2 px-4 text-sm">
      Log in
    </Link>
  );
}