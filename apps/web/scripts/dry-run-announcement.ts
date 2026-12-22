/**
 * Dry run of the "Resource announcement" automation email.
 *
 *   node --experimental-strip-types scripts/dry-run-announcement.ts [recipients]
 *
 * Exercises the real batching/pacing/retry layer (`src/lib/email/bulk.ts`) with
 * a mock mailer: nothing is delivered, no database is touched, no API key is
 * needed. With 500 recipients it must produce 10 batches of 50 with no errors.
 *
 * To dry-run the real mailer path against a live database instead, set
 * EMAIL_DRY_RUN=1 in the app environment — `sendBulkEmail` then swaps Resend
 * for a no-op that only logs.
 */
import { MAX_TO_PER_SEND, sendBulk } from "../src/lib/email/bulk.ts";

const count = Number(process.argv[2] ?? 500);
const recipients = Array.from({ length: count }, (_v, i) => ({
  id: String(i + 1),
  name: `Test User ${i + 1}`,
  email: `test-user-${i + 1}@example.invalid`,
}));

const calls: { to: number; subject: string }[] = [];
const result = await sendBulk(
  {
    from: "FlyBridge <hello@example.com>",
    recipients,
    subject: "New resource available",
    html: "<p>A new resource is live.</p>",
  },
  {
    send: async ({ to, subject }) => {
      calls.push({ to: to.length, subject });
      return { error: null };
    },
    sleep: async () => {}, // no real delay in a dry run
    log: () => {},
  },
);

console.log(`recipients:      ${count}`);
console.log(`provider limit:  ${MAX_TO_PER_SEND} per call`);
console.log(`batches:         ${result.batches.length}`);
console.log(`mailer calls:    ${calls.length}`);
console.log(`largest batch:   ${Math.max(...calls.map((c) => c.to))}`);
console.log(`sent:            ${result.sent}/${result.total}`);
console.log(`failed:          ${result.failed.length}`);
console.log(`ok:              ${result.ok}`);

const failures: string[] = [];
if (result.batches.length !== Math.ceil(count / MAX_TO_PER_SEND)) {
  failures.push(`expected ${Math.ceil(count / MAX_TO_PER_SEND)} batches, got ${result.batches.length}`);
}
if (calls.some((c) => c.to > MAX_TO_PER_SEND)) failures.push("a batch exceeded the provider limit");
if (!result.ok) failures.push(`send reported failure: ${result.error}`);
if (result.sent !== count) failures.push(`only ${result.sent} of ${count} were sent`);

if (failures.length > 0) {
  console.error("\nDRY RUN FAILED");
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}

console.log("\nDRY RUN OK — no emails were sent.");
