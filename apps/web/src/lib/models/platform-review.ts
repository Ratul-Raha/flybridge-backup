import mongoose, { Schema, type InferSchemaType } from "mongoose";

const platformReviewSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200 },
    phone: { type: String, trim: true, maxlength: 40 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    text: { type: String, trim: true, maxlength: 2000, default: "" },
    source: {
      type: String,
      enum: ["app", "facebook", "google"],
      default: "app",
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved",
      index: true,
    },
    user: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

platformReviewSchema.index({ source: 1, status: 1, createdAt: -1 });

export type PlatformReviewDoc = InferSchemaType<typeof platformReviewSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const PlatformReview =
  (mongoose.models.PlatformReview as mongoose.Model<PlatformReviewDoc>) ??
  mongoose.model<PlatformReviewDoc>("PlatformReview", platformReviewSchema);
