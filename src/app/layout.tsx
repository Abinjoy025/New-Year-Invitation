import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Cormorant_Garamond, Plus_Jakarta_Sans } from "next/font/google";
import "./card.css";

const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-bodoni",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jakarta",
});

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://newyearwish.glorosolutions.com"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "New Year Wish Studio 2027 · Gloro Solutions",
  description:
    "Create your own personalized musical New Year 2027 wish card with your name and share it instantly on WhatsApp.",
  openGraph: {
    type: "website",
    title: "Happy New Year 2027 ✨ — Create Your Personalized Wish",
    description:
      "Enter your name to create a magical musical New Year 2027 wish link ready for WhatsApp.",
    url: siteUrl,
    images: [
      {
        url: "/preview.jpg",
        width: 1086,
        height: 1448,
        alt: "Happy New Year 2027 greeting card",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Happy New Year 2027 ✨",
    description:
      "Enter your name to create a magical musical New Year 2027 wish link ready for WhatsApp.",
    images: ["/preview.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#3b0b18",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${bodoni.variable} ${cormorant.variable} ${jakarta.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
