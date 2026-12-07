import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/components/hotel/language";
export const metadata: Metadata = {
  title: "Hotel Booking System",
  description: "BIS hotel booking project",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
