import type { Metadata } from "next";
import { FloatingAssistant } from "@/components/floating-assistant";
import "./globals.css";

export const metadata: Metadata = {
  title: "MediBot| Your healthcare, made clearer",
  description:
    "Find trusted care, understand treatment costs, and plan your next steps with MediBot.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
      <FloatingAssistant />
    </html>
  );
}
