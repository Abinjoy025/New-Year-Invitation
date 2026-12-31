import WishStudio from "@/components/WishStudio";
import { getWishCount } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let count = 0;
  try {
    count = await getWishCount();
  } catch (err) {
    console.error("Failed to fetch wish count:", err);
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://newyearwish.glorosolutions.com"
  ).replace(/\/+$/, "");

  return <WishStudio initialCount={count} siteUrl={siteUrl} />;
}
