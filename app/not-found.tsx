import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-6">
      <div className="max-w-md text-center animate-fade-in-up">
        <p className="eyebrow mb-2">404</p>
        <h1 className="font-display text-3xl font-semibold mb-3">
          Page not found
        </h1>
        <p className="text-sm text-muted mb-6">
          The page you requested could not be located in the archive.
        </p>
        <Link href="/" className="btn-primary">
          ← Back to the library
        </Link>
      </div>
    </main>
  );
}