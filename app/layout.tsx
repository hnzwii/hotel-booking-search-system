import type { Metadata } from "next";
import { I18nProvider } from "@/components/hotel/i18n";
import "./globals.css";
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
      <body>
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
