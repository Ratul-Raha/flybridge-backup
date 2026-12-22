import "server-only";

import { connectDb } from "@/lib/db";
import { User } from "@/lib/models/user";

/**
 * Addresses that must never receive announcement/automation email.
 *
 * Backed by `User.emailOptOut`. Fails closed: if the lookup cannot run we
 * would rather abort the send than risk mailing someone who unsubscribed.
 */
export async function suppressedEmails(emails: string[]): Promise<string[]> {
  const wanted = [...new Set(emails.map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
  if (wanted.length === 0) return [];

  await connectDb();
  const users = await User.find({ email: { $in: wanted }, emailOptOut: true })
    .select("email")
    .lean();
  return users.map((u) => String(u.email ?? "").toLowerCase()).filter(Boolean);
}
