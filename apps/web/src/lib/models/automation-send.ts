import mongoose, { Schema, type InferSchemaType } from "mongoose";

/**
 * Ledger of automation emails that must only be sent once.
 *
 * One row per (user, course, template). `course` is null for course-less steps
 * such as the Day-12 nurture email. The compound unique index is what makes the
 * claim atomic: two concurrent automation runs cannot both send.
 */
const automationSendSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", default: null },
    templateId: { type: String, required: true, trim: true },
    automation: { type: Schema.Types.ObjectId, ref: "Automation", default: null },
    nodeId: { type: String, default: "" },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

automationSendSchema.index({ user: 1, course: 1, templateId: 1 }, { unique: true });
automationSendSchema.index({ user: 1, templateId: 1 });

export type AutomationSendDoc = InferSchemaType<typeof automationSendSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const AutomationSend =
  (mongoose.models.AutomationSend as mongoose.Model<AutomationSendDoc>) ??
  mongoose.model<AutomationSendDoc>("AutomationSend", automationSendSchema);
