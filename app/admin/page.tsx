import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { searchAdminBooks, getOverdue } from "@/lib/loans";
import { logout } from "./actions";
import { addBook, deleteBook } from "./book-actions";
import { returnBook } from "./loan-actions";
import { getGenres } from "@/lib/books";
import DeleteButton from "@/components/DeleteButton";
import Pager from "@/components/Pager";
import { countPendingStudents } from "@/lib/students";

type SearchParams = Promise<{
  msg?: string;
  error?: string;
  q?: string;
  page?: string;
}>;

const fmt = (d: Date | null) =>
  d ? new Date(d).toLocaleDateString("en-IN") : "N/A";

export default function AdminHome({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <Suspense
        fallback={
          <div className="space-y-4 animate-pulse-subtle">
            <div className="h-8 w-56 rounded bg-muted-bg" />
            <div className="mt-6 grid grid-cols-3 gap-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="card p-6"><div className="h-14 rounded bg-muted-bg" /></div>
              ))}
            </div>
          </div>
        }
      >
        <AdminContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AdminContent({ searchParams }: { searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const { msg, error, q, page } = await searchParams;
  const [result, overdue, genres, pendingStudents] = await Promise.all([
    searchAdminBooks({ q, page: Number(page) || 1 }),
    getOverdue(),
    getGenres(),
    countPendingStudents(),
  ]);
  const books = result.books;

  const tile = "card card-interactive flex items-center justify-between gap-3 p-4 text-left animate-fade-in";

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="eyebrow mb-1.5">Committee Desk</p>
          <h1 className="font-display text-3xl font-semibold">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-muted">Signed in as {admin.name}</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/" className="btn-secondary text-sm">View Catalog</Link>
          <form action={logout}>
            <button className="btn-secondary text-sm text-danger">Log out</button>
          </form>
        </div>
      </header>

      {msg && <div className="alert alert-success mb-4 animate-slide-in">{msg}</div>}
      {error && <div className="alert alert-danger mb-4 animate-slide-in">{error}</div>}

      {/* Overdue Alert */}
      {overdue.length > 0 && (
        <section className="card mb-8 border-danger/35 p-5 animate-slide-in">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-danger">
              Overdue returns ({overdue.length})
            </h2>
            <Link href="/admin/reminders" className="text-xs font-medium text-muted underline underline-offset-4 hover:text-foreground">
              Open reminder list →
            </Link>
          </div>
          <div className="divide-y divide-border/60">
            {overdue.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <strong className="font-medium">{b.title}</strong>
                  <span className="text-muted">
                    {" "}— {b.borrower_name ?? "unknown"}
                    {b.registration_no ? ` (${b.registration_no})` : ""}
                  </span>
                </span>
                <span className="badge badge-danger">Due {fmt(b.due_date)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Navigation Grid */}
      <nav aria-label="Committee sections" className="mb-10 grid grid-cols-1 sm:grid-cols-3 gap-3 stagger">
        <Link href="/admin/students" className={tile}>
          <div>
            <div className="text-sm font-semibold">Student requests</div>
            <div className="text-xs text-muted">Approve, block &amp; reset passwords</div>
          </div>
          {pendingStudents > 0 ? (
            <span className="badge badge-warning">{pendingStudents} waiting</span>
          ) : (
            <span className="text-muted text-sm">→</span>
          )}
        </Link>

        <Link href="/admin/reminders" className={tile}>
          <div>
            <div className="text-sm font-semibold">Reminders &amp; reservations</div>
            <div className="text-xs text-muted">Due soon &amp; hold queues</div>
          </div>
          <span className="text-muted text-sm">→</span>
        </Link>

        <Link href="/admin/loans" className={tile}>
          <div>
            <div className="text-sm font-semibold">Loan history</div>
            <div className="text-xs text-muted">All open, overdue &amp; returned</div>
          </div>
          <span className="text-muted text-sm">→</span>
        </Link>

        <Link href="/admin/reports" className={tile}>
          <div>
            <div className="text-sm font-semibold">Reports</div>
            <div className="text-xs text-muted">Summary counts &amp; trends</div>
          </div>
          <span className="text-muted text-sm">→</span>
        </Link>

        <Link href="/admin/audit" className={tile}>
          <div>
            <div className="text-sm font-semibold">Audit log</div>
            <div className="text-xs text-muted">Committee action trail</div>
          </div>
          <span className="text-muted text-sm">→</span>
        </Link>

        <Link href="/admin/admins" className={tile}>
          <div>
            <div className="text-sm font-semibold">Committee accounts</div>
            <div className="text-xs text-muted">Manage admins &amp; passwords</div>
          </div>
          <span className="text-muted text-sm">→</span>
        </Link>

        <Link href="/admin/import" className={tile}>
          <div>
            <div className="text-sm font-semibold">Import CSV</div>
            <div className="text-xs text-muted">Bulk upload catalog rows</div>
          </div>
          <span className="text-muted text-sm">→</span>
        </Link>

        <a href="/admin/export/books" className={tile}>
          <div>
            <div className="text-sm font-semibold">Export books</div>
            <div className="text-xs text-muted">Download full register (CSV)</div>
          </div>
          <span className="text-muted text-sm">↓</span>
        </a>

        <a href="/admin/export/loans" className={tile}>
          <div>
            <div className="text-sm font-semibold">Export loans</div>
            <div className="text-xs text-muted">Download loan archive (CSV)</div>
          </div>
          <span className="text-muted text-sm">↓</span>
        </a>
      </nav>

      {/* Add a Book */}
      <section className="card mb-10 p-6">
        <h2 className="font-display text-lg font-semibold mb-4">Add a new book</h2>
        <form action={addBook} className="grid gap-3 sm:grid-cols-2">
          <input name="book_code" placeholder="Book code (e.g. MBBS-120)" required maxLength={30} className="input font-mono" />
          <input name="title" placeholder="Title" required maxLength={255} className="input" />
          <input name="author" placeholder="Author (optional)" maxLength={255} className="input" />
          <input name="genre" list="categories" placeholder="Category" required maxLength={100} className="input" />
          <datalist id="categories">
            {genres.map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
          <input name="isbn" placeholder="ISBN (optional)" maxLength={20} className="input font-mono" />
          <button className="btn-primary sm:col-span-2">Add to register</button>
        </form>
      </section>

      {/* All Books */}
      <section>
        <div className="mb-4 flex items-center gap-2.5">
          <h2 className="font-display text-xl font-semibold">All books</h2>
          <span className="badge badge-muted font-mono">{result.total}</span>
        </div>

        <form className="card mb-4 flex flex-col gap-3 p-3.5 sm:flex-row">
          <div className="relative flex-1">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" strokeLinecap="round" />
            </svg>
            <input
              name="q"
              defaultValue={q}
              placeholder="Search title, author, code, borrower, or registration no."
              className="input pl-9"
            />
          </div>
          <button className="btn-primary shrink-0 px-6">Search</button>
        </form>

        <div className="table-wrapper">
          <table className="min-w-[740px]">
            <thead>
              <tr>
                <th>Title</th>
                <th>Category</th>
                <th>Status</th>
                <th>Borrower</th>
                <th>Due</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {books.map((b) => (
                <tr key={b.id}>
                  <td>
                    <span className="font-medium text-foreground">{b.title}</span>
                    <div className="mt-0.5 text-xs text-muted">
                      <span className="font-mono">{b.book_code ?? "no code"}</span> · {b.author ?? "no author"}
                    </div>
                  </td>
                  <td><span className="badge badge-muted">{b.genre}</span></td>
                  <td>
                    {b.status === "available" ? (
                      <span className="badge badge-success">Available</span>
                    ) : b.status === "borrowed" ? (
                      <span className="badge badge-warning">Borrowed</span>
                    ) : (
                      <span className="badge badge-muted">{b.status}</span>
                    )}
                  </td>
                  <td className="text-sm">
                    {b.borrower_name ? (
                      <>
                        <span className="font-medium">{b.borrower_name}</span>{" "}
                        <span className="font-mono text-xs text-muted">({b.registration_no})</span>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="text-sm text-muted">
                    {b.status === "borrowed" ? fmt(b.due_date) : "—"}
                  </td>
                  <td>
                    <div className="flex flex-wrap items-center gap-2">
                      {b.status === "available" && (
                        <Link href={`/admin/books/${b.id}/issue`} className="btn-primary py-1 px-3 text-xs">
                          Issue
                        </Link>
                      )}
                      {b.status === "borrowed" && (
                        <form action={returnBook}>
                          <input type="hidden" name="bookId" value={b.id} />
                          <button className="btn-secondary py-1 px-3 text-xs text-warning">Return</button>
                        </form>
                      )}
                      <Link href={`/admin/books/${b.id}/edit`} className="btn-secondary py-1 px-3 text-xs">
                        Edit
                      </Link>
                      <form action={deleteBook}>
                        <input type="hidden" name="id" value={b.id} />
                        <DeleteButton />
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pager basePath="/admin" params={{ q }} page={result.page} pages={result.pages} />
      </section>
    </div>
  );
}