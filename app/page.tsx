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
    <main className="mx-auto max-w-4xl p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Hostel Library</h1>
        <Suspense fallback={null}>
          <AccountNav />
        </Suspense>
      </div>
      <Suspense fallback={<p className="text-gray-500">Loading books...</p>}>
        <Catalog searchParams={searchParams} />
      </Suspense>
      <Link href="/login?as=committee" className="mt-8 inline-block text-sm text-gray-500 underline">
        Committee login
      </Link>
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

  const field = "rounded border border-gray-300 p-2.5 dark:border-gray-700 dark:bg-gray-900";

  return (
    <>
      <form className="mb-4 flex flex-col gap-2 sm:flex-row">
        <input name="q" defaultValue={q} placeholder="Search title, author or book code" className={`flex-1 ${field}`} />
        <select name="genre" defaultValue={genre ?? ""} className={field}>
          <option value="">All categories</option>
          {genres.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <button className="rounded-md bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-500">Search</button>
      </form>

      <p className="mb-3 text-sm text-gray-600 dark:text-gray-400">
        {total} book{total === 1 ? "" : "s"} found
      </p>

      <ul className="space-y-3">
        {books.map((b) => {
          const held = b.hold_until ? new Date(b.hold_until) : null;
          const my = mine.get(b.id);
          const waiting = Number(b.queue_length);

          return (
            <li key={b.id} className="rounded-lg border border-gray-300 p-4 dark:border-gray-700">
              <div className="font-semibold">{b.title}</div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {b.author ?? "Author not listed"} · {b.genre}
              </div>
              <div className="text-xs text-gray-500">Code: {b.book_code ?? "N/A"}</div>

              <div className="mt-1 text-sm">
                {my?.status === "ready" ? (
                  <span className="text-green-700 dark:text-green-400">
                    Ready for you until {fmt(my.expires_at as Date)}. Ask the committee for it.
                  </span>
                ) : b.status === "available" && !held ? (
                  <span className="text-green-600 dark:text-green-400">Available</span>
                ) : b.status === "available" && held ? (
                  <span className="text-amber-700 dark:text-amber-400">
                    On hold for another student until {fmt(held)}
                  </span>
                ) : b.status === "borrowed" ? (
                  <span className="text-red-600 dark:text-red-400">
                    Borrowed · due {b.due_date ? fmt(b.due_date) : "N/A"}
                  </span>
                ) : (
                  <span className="text-gray-500">Not available</span>
                )}
                {waiting > 0 && <span className="ml-2 text-gray-500">{waiting} waiting</span>}
              </div>

              {my?.status === "waiting" && (
                <p className="mt-2 text-sm text-gray-500">You are number {Number(my.position)} in line.</p>
              )}

              {student && !my && (b.status === "borrowed" || held) && (
                <form action={reserveBook} className="mt-2">
                  <input type="hidden" name="bookId" value={b.id} />
                  <button className="rounded-md border border-indigo-600 px-3 py-1.5 text-sm text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-gray-800">
                    Reserve
                  </button>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      <Pager basePath="/" params={{ q, genre }} page={result.page} pages={result.pages} />
    </>
  );
}