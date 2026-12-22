import assert from "node:assert/strict";
import { test } from "node:test";

import {
  claimSendOnce,
  isSendOnceTemplate,
  scopeFromPayload,
  type SendLedger,
} from "./automation/send-once.ts";

/** In-memory stand-in for the AutomationSend collection, unique index included. */
function memoryLedger(): SendLedger & { rows: string[] } {
  const rows = new Set<string>();
  const key = (userId: string, courseId: string | null, templateId: string) =>
    `${userId}|${courseId ?? "-"}|${templateId}`;
  return {
    get rows() {
      return [...rows];
    },
    async has(userId, courseId, templateId) {
      return rows.has(key(userId, courseId, templateId));
    },
    async hasAny(userId, templateId) {
      return [...rows].some((row) => {
        const [u, , t] = row.split("|");
        return u === userId && t === templateId;
      });
    },
    async claim(userId, courseId, templateId) {
      const k = key(userId, courseId, templateId);
      if (rows.has(k)) return false;
      rows.add(k);
      return true;
    },
  };
}

function progressPayload(percentage: number) {
  return {
    user: { id: "user-1", name: "Rasel", email: "rasel@example.com" },
    course: { id: "course-1", slug: "french-for-beginners-a1", title: "French A1" },
    progress: { overallPercentage: percentage, passed: false, certificateIssued: false },
  };
}

test("three consecutive progress updates at 55%, 60% and 70% send exactly one email", async () => {
  const ledger = memoryLedger();
  let sent = 0;

  for (const percentage of [55, 60, 70]) {
    const payload = progressPayload(percentage);
    const shouldSend = await claimSendOnce(
      ledger,
      scopeFromPayload(payload, "nurture-certificate"),
    );
    if (shouldSend) sent += 1;
  }

  assert.equal(sent, 1);
  assert.equal(ledger.rows.length, 1);
});

test("a learner gets the certificate email once per course", async () => {
  const ledger = memoryLedger();
  const courseA = scopeFromPayload(progressPayload(55), "nurture-certificate");
  const courseB = scopeFromPayload(
    { ...progressPayload(55), course: { id: "course-2", slug: "spanish", title: "Spanish" } },
    "nurture-certificate",
  );

  assert.equal(await claimSendOnce(ledger, courseA), true);
  assert.equal(await claimSendOnce(ledger, courseA), false, "same course again is suppressed");
  assert.equal(await claimSendOnce(ledger, courseB), true, "a different course may send");
});

test("the Day-12 nurture step does not resend a template the learner already got", async () => {
  const ledger = memoryLedger();

  // The 50% progress automation sends first.
  const progress = scopeFromPayload(progressPayload(55), "nurture-certificate");
  assert.equal(await claimSendOnce(ledger, progress), true);

  // Day 12 of the nurture sequence has no course in its payload.
  const nurtureDay12 = scopeFromPayload(
    { user: { id: "user-1", name: "Rasel", email: "rasel@example.com" } },
    "nurture-certificate",
  );
  assert.equal(await claimSendOnce(ledger, nurtureDay12), false);
});

test("a course send is suppressed when the course-less nurture step already sent it", async () => {
  const ledger = memoryLedger();
  const nurtureDay12 = scopeFromPayload({ user: { id: "user-1" } }, "nurture-certificate");
  assert.equal(await claimSendOnce(ledger, nurtureDay12), true);

  const progress = scopeFromPayload(progressPayload(60), "nurture-certificate");
  assert.equal(await claimSendOnce(ledger, progress), false);
});

test("templates that are not send-once are unaffected", () => {
  assert.equal(isSendOnceTemplate("nurture-certificate"), true);
  assert.equal(isSendOnceTemplate("nurture-certificate", false), true);
  assert.equal(isSendOnceTemplate("seminar-announcement"), false);
  assert.equal(isSendOnceTemplate("welcome", true), true, "a node can opt in explicitly");
});

test("a payload without a user or template is allowed through", async () => {
  const ledger = memoryLedger();
  assert.equal(await claimSendOnce(ledger, { userId: null, courseId: null, templateId: "x" }), true);
  assert.equal(await claimSendOnce(ledger, { userId: "u", courseId: null, templateId: null }), true);
  assert.equal(ledger.rows.length, 0, "nothing is recorded when there is no key");
});

test("a second concurrent claim loses", async () => {
  const ledger = memoryLedger();
  const scope = scopeFromPayload(progressPayload(55), "nurture-certificate");
  const [first, second] = await Promise.all([
    claimSendOnce(ledger, scope),
    claimSendOnce(ledger, scope),
  ]);
  assert.equal([first, second].filter(Boolean).length, 1);
});
