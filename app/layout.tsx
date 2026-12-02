import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VeriPulse AI · Autonomous Multi-Agent Supply-Chain Due-Diligence SaaS",
  description:
    "Fault-isolated 4-Agent DAG orchestrating GitHub reconnaissance, Google OSV batch CVE scanning, operational pulse intelligence, and unified diff remediation patches.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-obsidian text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
