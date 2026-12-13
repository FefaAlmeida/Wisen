import { Reviews } from "@/components/platform/learning";

export default async function TodayReviewsPage({ searchParams }) {
  const { id } = await searchParams;
  return <Reviews reviewId={typeof id === "string" ? id : undefined} />;
}
