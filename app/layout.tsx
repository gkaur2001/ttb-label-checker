import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TTB Label Checker",
  description: "AI-powered verification for alcohol beverage labels.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">
        <div className="flex min-h-screen flex-col">
          <div className="h-1.5 bg-gov-gold" aria-hidden="true" />

          <header className="bg-navy text-white">
            <div className="mx-auto max-w-5xl px-4 py-6">
              <h1 className="text-2xl font-bold tracking-tight">TTB Label Checker</h1>
              <p className="mt-1 text-sm text-white/70">
                Alcohol beverage label compliance verification
              </p>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          <footer className="mt-16 bg-navy text-white/70">
            <div className="mx-auto max-w-5xl px-4 py-6 text-sm">
              Prototype system — not an official government website. For evaluation only.
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
