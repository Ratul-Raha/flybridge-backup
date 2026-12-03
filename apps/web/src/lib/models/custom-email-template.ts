import mongoose, { Schema, type InferSchemaType } from "mongoose";

/**
 * An admin-created, reusable email template. Unlike `EmailTemplateOverride`
 * (which patches a built-in template), these are standalone templates created
 * from the admin Email Templates page and picked from the email composer's
 * "Start from a template" list.
 */
const customEmailTemplateSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    subject: { type: String, default: "" },
    body: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

customEmailTemplateSchema.index({ updatedAt: -1 });

export type CustomEmailTemplateDoc = InferSchemaType<typeof customEmailTemplateSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const CustomEmailTemplate =
  (mongoose.models.CustomEmailTemplate as mongoose.Model<CustomEmailTemplateDoc>) ??
  mongoose.model<CustomEmailTemplateDoc>("CustomEmailTemplate", customEmailTemplateSchema);
