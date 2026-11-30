import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "tethr — Gamify your workflow",
  applicationName: "tethr",
  description:
    "Build your team. Give every agent a role. See your work happen in one visual office.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Keep SVG/Apple metadata file-based; an icons metadata override suppresses them. */}
        <link rel="shortcut icon" href="/pangea-agents/favicon.ico" />
      </head>
      <body>{children}</body>
    </html>
  );
}
