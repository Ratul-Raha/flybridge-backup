import { connectDb } from "./db";
import { PlatformReview } from "./models/platform-review";

export type PlatformReviewItem = {
  id: string;
  name: string;
  rating: number;
  text: string;
  createdAt: string;
};

export type PlatformReviewStats = {
  average: number;
  total: number;
  distribution: Record<number, number>;
};

const APPROVED_APP_FILTER = { source: "app" as const, status: "approved" as const };

export async function getPlatformReviewStats(): Promise<PlatformReviewStats> {
  await connectDb();

  const rows = await PlatformReview.aggregate([
    { $match: APPROVED_APP_FILTER },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
  ]);

  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  let sum = 0;

  for (const row of rows) {
    const rating = Number(row._id);
    if (rating >= 1 && rating <= 5) {
      const count = Number(row.count) || 0;
      distribution[rating] = count;
      total += count;
      sum += rating * count;
    }
  }

  const average = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

  return { average, total, distribution };
}

export async function getPlatformReviews(page = 1, limit = 12, rating?: number | null) {
  await connectDb();

  const activeRating =
    typeof rating === "number" && rating >= 1 && rating <= 5 ? Math.round(rating) : null;
  const filter = activeRating ? { ...APPROVED_APP_FILTER, rating: activeRating } : APPROVED_APP_FILTER;

  const safeLimit = Math.min(50, Math.max(1, limit));
  const total = await PlatformReview.countDocuments(filter);
  const pages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(Math.max(1, page), pages);
  const skip = (safePage - 1) * safeLimit;

  const reviews = await PlatformReview.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(safeLimit)
    .lean();

  return {
    reviews: reviews.map((review) => ({
      id: review._id.toString(),
      name: review.name,
      rating: review.rating,
      text: review.text ?? "",
      createdAt: (review.createdAt as Date).toISOString(),
    })) satisfies PlatformReviewItem[],
    total,
    page: safePage,
    pages,
  };
}
