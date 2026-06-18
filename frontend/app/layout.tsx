import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MailGenie — Email Generation Assistant",
  description: "Generate professional emails and evaluate prompting strategies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
