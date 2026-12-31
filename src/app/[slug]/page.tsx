import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import NewYearCard from "@/components/NewYearCard";
import { getWishBySlug } from "@/lib/db";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (slug.includes(".")) {
    return {};
  }
  const wish = await getWishBySlug(slug);
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://newyearwish.glorosolutions.com"
  ).replace(/\/+$/, "");

  if (!wish) {
    return {
      title: "Wish Not Found · New Year Wish Studio",
      description: "Create your own personalized New Year 2027 wish card.",
    };
  }

  const title = `Happy New Year 2027 from ${wish.sender_name} ✨`;
  const description = `A little New Year 2027 wish for you — tap the envelope to open! With love and warm wishes, ${wish.sender_name} ❤️`;
  const url = `${siteUrl}/${wish.slug}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: `${wish.sender_name} · Gloro Solutions`,
      images: [
        {
          url: "/preview.jpg",
          width: 1086,
          height: 1448,
          alt: `Happy New Year 2027 greeting card from ${wish.sender_name}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/preview.jpg"],
    },
  };
}

export default async function WishPage({ params }: PageProps) {
  const { slug } = await params;
  if (slug.includes(".")) {
    notFound();
  }
  const wish = await getWishBySlug(slug);

  if (!wish) {
    return (
      <main className="studio-page">
        <div className="grain" aria-hidden="true" />
        <div className="studio-card">
          <div className="studio-badge">✦ 2027 ✦</div>
          <h1 className="studio-title">Wish Not Found</h1>
          <p className="studio-subtitle">
            This New Year wish link doesn&apos;t exist yet — but you can create
            your own in seconds!
          </p>
          <Link
            href="/"
            className="studio-submit"
            style={{ textDecoration: "none", display: "block" }}
          >
            Create Your Wish Card ✦
          </Link>
        </div>
      </main>
    );
  }

  return (
    <NewYearCard
      senderName={wish.sender_name}
      customMessage={wish.custom_message}
      initialTheme={wish.theme}
      showMakeYours={true}
    />
  );
}
