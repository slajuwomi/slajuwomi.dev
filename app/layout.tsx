import { SandNavigation } from "@/components/sand-navigation";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://slajuwomi.dev"),
  title: {
    default: "Stephen Lajuwomi",
    template: "%s | Stephen Lajuwomi",
  },
  description:
    "Stephen Lajuwomi is a software developer building practical web tools and learning in public.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link
          rel="preload"
          as="font"
          href="/fonts/space-grotesk.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          href="/fonts/syncopate.woff2"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link rel="icon" href="/favicon/portrait/favicon.ico" sizes="any" />
        <link
          rel="icon"
          type="image/png"
          sizes="16x16"
          href="/favicon/portrait/favicon-16x16.png"
        />
        <link
          rel="icon"
          type="image/png"
          sizes="32x32"
          href="/favicon/portrait/favicon-32x32.png"
        />
        <link
          rel="apple-touch-icon"
          href="/favicon/portrait/apple-touch-icon.png"
        />
      </head>
      <body className="min-h-full antialiased">
        <SandNavigation />
        <main className="site-canvas">{children}</main>
      </body>
    </html>
  );
}
