import "server-only";

import { connectDb } from "@/lib/db";
import { AutomationSend } from "@/lib/models/automation-send";
import type { SendLedger } from "./send-once";

const DUPLICATE_KEY = 11000;

function courseFilter(courseId: string | null) {
  return courseId ? { course: courseId } : { course: null };
}

/**
 * Mongo-backed implementation of the send-once ledger.
 *
 * `claim` is an upsert against the unique (user, course, templateId) index, so
 * a race between two automation runs resolves to exactly one sender; the loser
 * sees a duplicate-key error and is told the send already happened.
 */
export const dbSendLedger: SendLedger = {
  async has(userId, courseId, templateId) {
    await connectDb();
    return !!(await AutomationSend.exists({
      user: userId as never,
      ...courseFilter(courseId),
      templateId,
    }));
  },

  async hasAny(userId, templateId) {
    await connectDb();
    return !!(await AutomationSend.exists({ user: userId as never, templateId }));
  },

  async claim(userId, courseId, templateId) {
    await connectDb();
    const filter = {
      user: userId as never,
      ...courseFilter(courseId),
      templateId,
    };
    try {
      const existing = await AutomationSend.findOneAndUpdate(
        filter,
        { $setOnInsert: { ...filter, sentAt: new Date() } },
        { upsert: true, new: false },
      );
      // `new: false` returns the document as it was before the update, so a
      // freshly inserted claim comes back as null.
      return existing === null;
    } catch (error) {
      if ((error as { code?: number })?.code === DUPLICATE_KEY) return false;
      throw error;
    }
  },
};
