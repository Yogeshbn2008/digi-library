"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-6">
      <div className="max-w-md text-center animate-fade-in-up">
        <p className="eyebrow mb-2">Service Notice</p>
        <h1 className="font-display text-3xl font-semibold mb-3">
          Temporarily unavailable
        </h1>
        <p className="text-sm text-muted mb-6 leading-relaxed">
          Something went wrong while loading the archive. This usually resolves within a few minutes.
        </p>
        <button onClick={() => reset()} className="btn-primary">
          Try again
        </button>
      </div>
    </main>
  );
}