import { neon } from "@neondatabase/serverless";
import crypto from "node:crypto";

export interface WishRecord {
  id: number;
  slug: string;
  sender_name: string;
  custom_message: string | null;
  theme: string;
  created_at: string;
}

let schemaReadyPromise: Promise<void> | null = null;

function getSql() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured on the server.");
  }
  return neon(url);
}

async function ensureSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const sql = getSql();
      await sql`
        CREATE TABLE IF NOT EXISTS new_year_wishes (
          id SERIAL PRIMARY KEY,
          slug TEXT UNIQUE NOT NULL,
          sender_name TEXT NOT NULL,
          custom_message TEXT,
          theme TEXT NOT NULL DEFAULT 'ivory',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_new_year_wishes_slug
        ON new_year_wishes (slug)
      `;
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

export function toBaseSlug(input: string): string {
  const cleaned = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return cleaned || "friend";
}

export async function createWish(input: {
  senderName: string;
  customMessage?: string | null;
  theme?: string;
}): Promise<WishRecord> {
  await ensureSchema();
  const sql = getSql();

  const senderName = input.senderName.trim().slice(0, 80);
  const customMessage = input.customMessage?.trim().slice(0, 280) || null;
  const theme = input.theme === "night" ? "night" : "ivory";
  const baseSlug = toBaseSlug(senderName);

  // Reserved paths that cannot be used as wish slugs
  const reserved = new Set(["api", "favicon.ico", "robots.txt", "sitemap.xml"]);
  const safeBase = reserved.has(baseSlug) ? `${baseSlug}-wish` : baseSlug;

  // Find existing slugs matching base or salted variants
  const existing = await sql`
    SELECT slug FROM new_year_wishes
    WHERE slug = ${safeBase} OR slug LIKE ${safeBase + "-%"}
  `;
  const used = new Set(existing.map((r) => String(r.slug)));

  let candidate = safeBase;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${safeBase}-${suffix}`;
    suffix++;
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const rows = await sql`
        INSERT INTO new_year_wishes (slug, sender_name, custom_message, theme)
        VALUES (${candidate}, ${senderName}, ${customMessage}, ${theme})
        RETURNING id, slug, sender_name, custom_message, theme, created_at
      `;
      return rows[0] as unknown as WishRecord;
    } catch (err: unknown) {
      const pgErr = err as { code?: string };
      if (pgErr?.code === "23505") {
        const salt = crypto.randomBytes(2).toString("hex");
        candidate = `${safeBase}-${salt}`;
        continue;
      }
      throw err;
    }
  }

  throw new Error("Could not allocate a unique wish link. Please try again.");
}

export async function getWishBySlug(slug: string): Promise<WishRecord | null> {
  await ensureSchema();
  const sql = getSql();
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const rows = await sql`
    SELECT id, slug, sender_name, custom_message, theme, created_at
    FROM new_year_wishes
    WHERE slug = ${normalized}
    LIMIT 1
  `;

  if (!rows.length) return null;
  return rows[0] as unknown as WishRecord;
}

export async function getWishCount(): Promise<number> {
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`SELECT COUNT(*)::int AS count FROM new_year_wishes`;
  return Number(rows[0]?.count ?? 0);
}
