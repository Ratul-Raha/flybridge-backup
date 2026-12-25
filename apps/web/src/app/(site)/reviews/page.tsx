import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { ReviewsExperience } from "@/components/reviews/reviews-experience";
import type { WallReview } from "@/components/reviews/types";
import { socialMediaReviews } from "@/lib/social-reviews";
import {
  getPlatformReviewStats,
  getPlatformReviews,
  type PlatformReviewItem,
  type PlatformReviewStats,
} from "@/lib/platform-reviews";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reviews | FlyBridge Education Group",
  description:
    "Real learner voices — FlyBridge app ratings and years of community reviews, in their own words.",
};

const PAGE_SIZE = 9;

const EMPTY_STATS: PlatformReviewStats = {
  average: 0,
  total: 0,
  distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: { page?: string; rating?: string };
}) {
  const parsedPage = Number.parseInt(searchParams?.page ?? "1", 10);
  let page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const parsedRating = Number.parseInt(searchParams?.rating ?? "", 10);
  const rating: number | null =
    Number.isFinite(parsedRating) && parsedRating >= 1 && parsedRating <= 5
      ? parsedRating
      : null;

  let stats = EMPTY_STATS;
  let reviews: PlatformReviewItem[] = [];
  let pages = 1;
  let total = 0;
  let error = false;

  try {
    const [statsResult, list] = await Promise.all([
      getPlatformReviewStats(),
      getPlatformReviews(page, PAGE_SIZE, rating),
    ]);
    stats = statsResult;
    reviews = list.reviews;
    page = list.page;
    pages = Math.max(1, list.pages);
    total = list.total;
  } catch (loadError) {
    console.error("reviews page load error", loadError);
    error = true;
  }

  const appReviews: WallReview[] = reviews.map((review) => ({
    id: `app-${review.id}`,
    name: review.name,
    text: review.text,
    source: "app",
    rating: review.rating,
    date: formatDate(review.createdAt),
    dateTime: review.createdAt,
  }));

  const socialReviews: WallReview[] = socialMediaReviews.map((review) => ({
    id: `social-${review.id}`,
    name: review.name,
    text: review.text,
    source: "facebook",
    rating: null,
    date: review.date,
    dateTime: review.dateTime,
    url: review.url,
    image: review.image,
  }));

  return (
    <>
      <Nav />
      <ReviewsExperience
        appReviews={appReviews}
        socialReviews={socialReviews}
        stats={stats}
        page={page}
        pages={pages}
        total={total}
        rating={rating}
        error={error}
      />
    </>
  );
}
