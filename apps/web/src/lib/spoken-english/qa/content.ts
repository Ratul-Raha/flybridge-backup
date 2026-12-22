import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { QaPack, type QaItem, type QaPack as QaPackType } from "./schema.ts";

const PACK_FILE = path.join(
  process.cwd(),
  "content",
  "spoken-english",
  "u1-qa.json"
);

let cached: Promise<QaPackType> | null = null;

async function readPack(): Promise<QaPackType> {
  const raw = await readFile(PACK_FILE, "utf8");
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new Error(`u1-qa.json is not valid JSON: ${(err as Error).message}`);
  }
  const parsed = QaPack.safeParse(json);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`u1-qa.json failed validation: ${detail}`);
  }
  return parsed.data;
}

/** The pack is fixed content, so it is read and validated once per process. */
export function getQaPack(): Promise<QaPackType> {
  cached ??= readPack();
  return cached;
}

export async function getQaItem(itemId: string): Promise<QaItem | null> {
  const pack = await getQaPack();
  return pack.items.find((item) => item.id === itemId) ?? null;
}
