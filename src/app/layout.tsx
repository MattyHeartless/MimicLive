import type { Metadata, Viewport } from "next";
import "@fontsource/bungee/latin-400.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-700.css";
import "./globals.css";
import { APP } from "@/config/app";
export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:4317",
  ),
  title: `${APP.name} — El concurso de imitación de sonidos`,
  description:
    "Reúne a tu pandilla, escucha un sonido y haz tu mejor imitación. El público decide quién se lleva la corona.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg" },
  other: { "page-type": "software", "site-kind": "gaming" },
  openGraph: {
    title: APP.name,
    description: APP.description,
    type: "website",
    images: [{ url: "/share.svg", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: APP.name,
    description: APP.description,
    images: ["/share.svg"],
  },
};
export const viewport: Viewport = { themeColor: "#fffdf3" };
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" data-type="software" data-motion="live">
      <body>{children}</body>
    </html>
  );
}
