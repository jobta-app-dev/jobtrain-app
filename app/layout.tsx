import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobTrain Reporter",
  description: "Daily attendance and reports for workshop placements.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
