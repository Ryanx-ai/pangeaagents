import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Pangea — Gamify your workflow",
  description:
    "Build your team. Give every agent a role. See your work happen in one visual office.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
