import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { searchBooks, getGenres } from "@/lib/books";
import { canViewCatalog, getCurrentStudent } from "@/lib/student-auth";
import { getMyReservations } from "@/lib/reservations";
import { reserveBook } from "./reservation-actions";
import AccountNav from "@/components/AccountNav";
import Pager from "@/components/Pager";

type SearchParams = Promise<{ q?: string; genre?: string; page?: string }>;

const fmt = (d: Date | string) => new Date(d).toLocaleDateString("en-IN");

export default function Home({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      {/* Editorial Header */}
      <header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6 animate-fade-in">
        <div>
          <p className="eyebrow mb-1.5">Resident Archive</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-foreground">
            Hostel Library
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Search the collection, check availability, or reserve borrowed volumes.
          </p>
        </div>
        <Suspense fallback={null}>
          <AccountNav />
        </Suspense>
      </header>

      <Suspense
        fallback={
          <div className="grid gap-4 sm:grid-cols-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="card p-5 animate-pulse-subtle">
                <div className="h-5 w-3/4 rounded bg-muted-bg" />
                <div className="mt-3 h-4 w-1/2 rounded bg-muted-bg" />
              </div>
            ))}
          </div>
        }
      >
        <Catalog searchParams={searchParams} />
      </Suspense>

      <div className="mt-10 border-t border-border pt-6">
        <Link
          href="/login?as=committee"
          className="text-xs font-medium tracking-wide text-muted transition-colors hover:text-foreground"
        >
          Committee Portal →
        </Link>
      </div>
    </main>
  );
}

async function Catalog({ searchParams }: { searchParams: SearchParams }) {
  if (!(await canViewCatalog())) redirect("/login");

  const { q, genre, page } = await searchParams;
  const student = await getCurrentStudent();
  const [result, genres, myRes] = await Promise.all([
    searchBooks({ q, genre, page: Number(page) || 1 }),
    getGenres(),
    student ? getMyReservations(student.id) : Promise.resolve([]),
  ]);
  const { books, total } = result;
  const mine = new Map(myRes.map((r) => [r.book_id, r]));

  return (
    <div className="animate-fade-in-up">
      {/* Search & Filter */}
      <form className="card mb-6 flex flex-col gap-3 p-3.5 sm:flex-row">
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
            placeholder="Search title, author, or book code..."
            className="input pl-9"
          />
        </div>
        <select name="genre" defaultValue={genre ?? ""} className="input sm:w-52">
          <option value="">All categories</option>
          {genres.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        <button className="btn-primary shrink-0 px-6">Search</button>
      </form>

      {/* Result Count */}
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <p>
          <span className="font-medium text-foreground">{total}</span>{" "}
          book{total === 1 ? "" : "s"} in view
          {q && (
            <>
              {" "}
              matching &ldquo;<span className="text-foreground">{q}</span>&rdquo;
            </>
          )}
          {genre && (
            <>
              {" "}
              in <span className="text-foreground">{genre}</span>
            </>
          )}
        </p>
      </div>

      {/* Empty State */}
      {books.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="font-display text-lg font-medium text-foreground">
            No matching volumes found
          </p>
          <p className="mt-1 text-sm text-muted">
            Try another keyword or clear the category filter.
          </p>
          {(q || genre) && (
            <Link href="/" className="btn-secondary mt-5 inline-flex text-xs">
              Reset filters
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 stagger">
          {books.map((b) => {
            const held = b.hold_until ? new Date(b.hold_until) : null;
            const my = mine.get(b.id);
            const waiting = Number(b.queue_length);

            return (
              <li
                key={b.id}
                className="card card-interactive flex flex-col justify-between p-5 animate-fade-in"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display text-lg font-semibold leading-snug text-foreground">
                      {b.title}
                    </h2>

                    {my?.status === "ready" ? (
                      <span className="badge badge-success shrink-0">Ready for you</span>
                    ) : b.status === "available" && !held ? (
                      <span className="badge badge-success shrink-0">Available</span>
                    ) : b.status === "available" && held ? (
                      <span className="badge badge-warning shrink-0">On hold</span>
                    ) : b.status === "borrowed" ? (
                      <span className="badge badge-danger shrink-0">Borrowed</span>
                    ) : (
                      <span className="badge badge-muted shrink-0">Unavailable</span>
                    )}
                  </div>

                  <p className="mt-1 text-sm text-muted">
                    {b.author ?? "Author not listed"}
                  </p>
                </div>

                <div className="mt-4 border-t border-border/70 pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span className="badge badge-muted">{b.genre}</span>
                    <span className="font-mono">{b.book_code ?? "No code"}</span>
                  </div>

                  {my?.status === "ready" && (
                    <p className="mt-2.5 text-xs font-medium text-success">
                      Held until {fmt(my.expires_at as Date)} — collect from the committee.
                    </p>
                  )}

                  {b.status === "available" && held && my?.status !== "ready" && (
                    <p className="mt-2.5 text-xs text-warning">
                      Held for another student until {fmt(held)}.
                    </p>
                  )}

                  {b.status === "borrowed" && (
                    <p className="mt-2.5 text-xs text-danger">
                      Due back {b.due_date ? fmt(b.due_date) : "N/A"}
                      {waiting > 0 && (
                        <span className="text-muted"> · {waiting} waiting</span>
                      )}
                    </p>
                  )}

                  {my?.status === "waiting" && (
                    <p className="mt-2 text-xs font-medium text-muted">
                      Your queue position: #{Number(my.position)}
                    </p>
                  )}

                  {student && !my && (b.status === "borrowed" || held) && (
                    <form action={reserveBook} className="mt-3">
                      <input type="hidden" name="bookId" value={b.id} />
                      <button className="btn-secondary w-full py-1.5 text-xs">
                        Reserve copy
                      </button>
                    </form>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Pager basePath="/" params={{ q, genre }} page={result.page} pages={result.pages} />
    </div>
  );
}