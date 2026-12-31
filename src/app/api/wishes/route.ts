import { NextResponse } from "next/server";
import { createWish, getWishCount } from "@/lib/db";

export async function GET() {
  try {
    const count = await getWishCount();
    return NextResponse.json({ count });
  } catch (err) {
    console.error("GET /api/wishes error:", err);
    return NextResponse.json(
      { error: "Failed to load wish count." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const rawName =
      typeof body?.senderName === "string" ? body.senderName.trim() : "";

    if (!rawName || rawName.length < 1) {
      return NextResponse.json(
        { error: "Please enter your name to create your wish link." },
        { status: 400 }
      );
    }

    if (rawName.length > 80) {
      return NextResponse.json(
        { error: "Name must be 80 characters or fewer." },
        { status: 400 }
      );
    }

    const customMessage =
      typeof body?.customMessage === "string"
        ? body.customMessage.trim()
        : null;
    const theme = body?.theme === "night" ? "night" : "ivory";

    const wish = await createWish({
      senderName: rawName,
      customMessage,
      theme,
    });

    const siteUrl = (
      process.env.NEXT_PUBLIC_SITE_URL || "https://newyearwish.glorosolutions.com"
    ).replace(/\/+$/, "");

    return NextResponse.json(
      {
        slug: wish.slug,
        senderName: wish.sender_name,
        customMessage: wish.custom_message,
        theme: wish.theme,
        url: `${siteUrl}/${wish.slug}`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/wishes error:", err);
    return NextResponse.json(
      { error: "Could not create your wish link. Please try again." },
      { status: 500 }
    );
  }
}
