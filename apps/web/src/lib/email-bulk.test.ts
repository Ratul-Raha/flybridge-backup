import assert from "node:assert/strict";
import { test } from "node:test";

import {
  MAX_TO_PER_SEND,
  prepareRecipients,
  sendBulk,
  type BatchLogEntry,
  type BulkRecipient,
  type MailerSend,
} from "./email/bulk.ts";

function recipients(count: number, prefix = "user"): BulkRecipient[] {
  return Array.from({ length: count }, (_v, i) => ({
    email: `${prefix}${i + 1}@example.com`,
    name: `User ${i + 1}`,
    id: String(i + 1),
  }));
}

/** Mock mailer: records calls and can be told to fail specific batches. */
function mockMailer(options: { failFor?: (to: string[]) => boolean; failTimes?: number } = {}) {
  const calls: { to: string[]; subject: string; html: string }[] = [];
  let failures = 0;
  const send: MailerSend = async ({ to, subject, html }) => {
    calls.push({ to, subject, html });
    const shouldFail = options.failFor ? options.failFor(to) : false;
    if (shouldFail && failures < (options.failTimes ?? Number.POSITIVE_INFINITY)) {
      failures += 1;
      return { error: { message: "Field `to` has a maximum of 50 items." } };
    }
    return { error: null };
  };
  return { send, calls, get failures() { return failures; } };
}

const noSleep = async () => {};

test("500 recipients go out as 10 batches of at most 50", async () => {
  const mailer = mockMailer();
  const result = await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: recipients(500),
      subject: "New resource available",
      html: "<p>Hi</p>",
    },
    { send: mailer.send, sleep: noSleep },
  );

  assert.equal(result.ok, true);
  assert.equal(result.total, 500);
  assert.equal(result.sent, 500);
  assert.equal(result.failed.length, 0);
  assert.equal(result.batches.length, 10);
  assert.equal(mailer.calls.length, 10);
  for (const call of mailer.calls) {
    assert.ok(call.to.length <= MAX_TO_PER_SEND, `batch of ${call.to.length} exceeds the limit`);
  }
  assert.equal(mailer.calls.reduce((sum, c) => sum + c.to.length, 0), 500);
});

test("a dry run of the resource announcement logs one row per batch", async () => {
  const mailer = mockMailer();
  const logged: BatchLogEntry[] = [];
  const result = await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: recipients(500),
      subject: "New resource available",
      html: "<p>Hi</p>",
    },
    { send: mailer.send, log: (entry) => void logged.push(entry), sleep: noSleep },
  );

  assert.equal(result.batches.length, 10);
  assert.equal(logged.length, 10);
  assert.deepEqual(
    logged.map((b) => b.status),
    Array.from({ length: 10 }, () => "sent"),
  );
  assert.equal(
    logged.reduce((sum, b) => sum + b.recipients, 0),
    500,
  );
});

test("a failed batch is retried and the send is not reported as fully sent", async () => {
  let failedOnce = false;
  const mailer = mockMailer({
    failFor: (to) => {
      if (!failedOnce && to.includes("user1@example.com")) {
        failedOnce = true;
        return true;
      }
      return false;
    },
  });
  const logged: BatchLogEntry[] = [];

  const result = await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: recipients(120),
      subject: "Announcement",
      html: "<p>Hi</p>",
    },
    { send: mailer.send, log: (entry) => void logged.push(entry), sleep: noSleep },
  );

  assert.equal(result.ok, true, "the retry should recover the batch");
  assert.equal(result.sent, 120);
  assert.equal(logged[0].attempts, 2);
  assert.equal(logged[0].status, "sent");
});

test("a batch that keeps failing is reported, not counted as sent", async () => {
  const mailer = mockMailer({ failFor: (to) => to.includes("user1@example.com") });
  const logged: BatchLogEntry[] = [];

  const result = await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: recipients(100),
      subject: "Announcement",
      html: "<p>Hi</p>",
      retries: 1,
    },
    { send: mailer.send, log: (entry) => void logged.push(entry), sleep: noSleep },
  );

  assert.equal(result.ok, false);
  assert.equal(result.sent, 50);
  assert.deepEqual(result.failed.length, 50);
  assert.equal(logged[0].status, "failed");
  assert.equal(logged[0].attempts, 2);
  assert.equal(logged[1].status, "sent");
  assert.match(result.error ?? "", /maximum of 50 items/);
});

test("per-recipient rendering sends one email per person with their own name", async () => {
  const mailer = mockMailer();
  const result = await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: recipients(120),
      subject: "Hi {{user.name}}",
      html: "<p>Hello {{user.name}}</p>",
      render: (r) => ({
        subject: `Hi ${r.name}`,
        html: `<p>Hello ${r.name}</p>`,
      }),
    },
    { send: mailer.send, sleep: noSleep },
  );

  assert.equal(result.ok, true);
  assert.equal(result.sent, 120);
  assert.equal(mailer.calls.length, 120);
  assert.ok(mailer.calls.every((c) => c.to.length === 1));
  assert.equal(mailer.calls[0].subject, "Hi User 1");
  assert.equal(mailer.calls[119].html, "<p>Hello User 120</p>");
  // Still paced and logged in batches of 50.
  assert.equal(result.batches.length, 3);
});

test("recipients without an email, duplicates and unsubscribed users are skipped", async () => {
  const { sendable, skipped } = await prepareRecipients(
    [
      { email: "a@example.com" },
      { email: "" },
      { email: "not-an-email" },
      { email: "A@Example.com" },
      { email: "b@example.com" },
      { email: "c@example.com" },
    ],
    (emails) => emails.filter((e) => e === "b@example.com"),
  );

  assert.deepEqual(
    sendable.map((r) => r.email),
    ["a@example.com", "c@example.com"],
  );
  assert.equal(skipped.invalid, 2);
  assert.equal(skipped.duplicate, 1);
  assert.equal(skipped.suppressed, 1);
});

test("suppressed recipients never reach the mailer", async () => {
  const mailer = mockMailer();
  const result = await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: [...recipients(10), { email: "gone@example.com" }],
      subject: "Announcement",
      html: "<p>Hi</p>",
    },
    {
      send: mailer.send,
      sleep: noSleep,
      suppressed: (emails) => emails.filter((e) => e === "gone@example.com"),
    },
  );

  assert.equal(result.ok, true);
  assert.equal(result.total, 10);
  assert.equal(result.skipped.suppressed, 1);
  assert.ok(!mailer.calls.some((c) => c.to.includes("gone@example.com")));
});

test("batches are paced with a delay between them", async () => {
  const mailer = mockMailer();
  const sleeps: number[] = [];
  await sendBulk(
    {
      from: "FlyBridge <hello@example.com>",
      recipients: recipients(120),
      subject: "Announcement",
      html: "<p>Hi</p>",
    },
    {
      send: mailer.send,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    },
  );

  // Two gaps between three batches; none after the last one.
  assert.deepEqual(sleeps, [250, 250]);
});
