import type { Metadata } from "next";
import {
  Playfair_Display,
  Inter,
  Noto_Sans_Kannada,
  JetBrains_Mono,
} from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const kannada = Noto_Sans_Kannada({
  variable: "--font-kannada",
  subsets: ["kannada"],
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Digi Library — Hostel Reading Room",
  description: "Search the hostel library and see which books are available.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${inter.variable} ${kannada.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        {/* Subtle brass-accented hairline rule */}
        <div className="h-[2px] bg-gradient-to-r from-primary via-accent to-primary" />

        <div className="flex-1">{children}</div>

        {/* Restrained editorial footer */}
        <footer className="border-t border-border py-6 mt-16">
          <div className="mx-auto max-w-5xl px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted">
            <p className="tracking-wide">
              <span className="font-display text-sm text-foreground font-semibold">
                Digi Library
              </span>{" "}
              · Hostel Reading Room Archive
            </p>
            <p>© 2026 Hostel Library Committee</p>
          </div>
        </footer>
      </body>
    </html>
  );
}