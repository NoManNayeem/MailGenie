import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MailGenie — Email Generation & Evaluation",
  description: "Agentic email generation and evaluation dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {/* Thin brand accent bar */}
        <div className="brand-rule h-1 w-full" />

        <header className="sticky top-0 z-20 border-b bg-[--color-background]/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-[--radius] bg-[--color-accent] text-lg font-bold text-[--color-accent-foreground] shadow-sm">
                ✦
              </span>
              <div>
                <h1 className="text-lg font-bold leading-none tracking-tight">
                  Mail<span className="text-[--color-accent]">Genie</span>
                </h1>
                <p className="mt-0.5 text-xs text-[--color-muted-foreground]">
                  Email generation &amp; evaluation
                </p>
              </div>
            </div>
            <nav className="hidden items-center gap-6 text-sm font-medium text-[--color-muted-foreground] sm:flex">
              <a href="#generate" className="transition-colors hover:text-[--color-foreground]">Generate</a>
              <a href="#metrics" className="transition-colors hover:text-[--color-foreground]">Metrics</a>
              <a href="#benchmark" className="transition-colors hover:text-[--color-foreground]">Benchmark</a>
              <a href="#analysis" className="transition-colors hover:text-[--color-foreground]">Analysis</a>
            </nav>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-6 py-10">{children}</div>
      </body>
    </html>
  );
}
