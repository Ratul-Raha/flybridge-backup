import mongoose, { Schema, type InferSchemaType } from "mongoose";

/** One document per learner: completed speaking lessons + streak/goal state. */
const completedLessonSchema = new Schema(
  {
    lessonId: { type: String, required: true },
    unit: { type: Number, required: true },
    number: { type: Number, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    totalPrompts: { type: Number, required: true },
    passedPrompts: { type: Number, required: true },
    attempts: { type: Number, default: 1 },
    completedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const spokenEnglishProgressSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    completedLessons: { type: [completedLessonSchema], default: [] },
    /** Consecutive UTC days with at least one completed speaking lesson. */
    streakCount: { type: Number, default: 0 },
    /** UTC day (YYYY-MM-DD) of the most recent completion. */
    lastCompletedDay: { type: String, default: null },
    /** Lessons a learner wants to finish per day; used for the daily goal badge. */
    dailyGoal: { type: Number, default: 1, min: 1, max: 20 },
    /** Units whose Can-Do boxes were ticked and whose unit check was passed. */
    masteredUnits: { type: [Number], default: [] },
  },
  { timestamps: true }
);

spokenEnglishProgressSchema.index({ user: 1 }, { unique: true });

export type SpokenEnglishProgressDoc = InferSchemaType<
  typeof spokenEnglishProgressSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const SpokenEnglishProgress =
  (mongoose.models.SpokenEnglishProgress as mongoose.Model<SpokenEnglishProgressDoc>) ??
  mongoose.model<SpokenEnglishProgressDoc>(
    "SpokenEnglishProgress",
    spokenEnglishProgressSchema
  );

/** One document per (learner, trap): how often a trap was hit + review state. */
const spokenEnglishTrapHitSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    trapId: { type: String, required: true },
    lessonId: { type: String, required: true },
    /** The model answer shown in a review drill. */
    right: { type: String, required: true },
    hits: { type: Number, default: 1 },
    lastHitAt: { type: Date, default: Date.now },
    reviewedAt: { type: Date, default: null },
    reviewCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

spokenEnglishTrapHitSchema.index({ user: 1, trapId: 1 }, { unique: true });
spokenEnglishTrapHitSchema.index({ user: 1, hits: -1 });

export type SpokenEnglishTrapHitDoc = InferSchemaType<
  typeof spokenEnglishTrapHitSchema
> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const SpokenEnglishTrapHit =
  (mongoose.models.SpokenEnglishTrapHit as mongoose.Model<SpokenEnglishTrapHitDoc>) ??
  mongoose.model<SpokenEnglishTrapHitDoc>(
    "SpokenEnglishTrapHit",
    spokenEnglishTrapHitSchema
  );
