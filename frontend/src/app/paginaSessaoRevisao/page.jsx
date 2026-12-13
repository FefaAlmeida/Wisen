import { Suspense } from "react";
import LiveReviews from "@/components/centralRevisao/live";

function LivePage({ sessionId }) {
  return (
    <Suspense fallback={<p>Carregando…</p>}>
      <LiveReviews key={sessionId || "none"} view="sessao" />
    </Suspense>
  );
}

export default async function Page({ searchParams }) {
  const params = await searchParams;
  return <LivePage sessionId={params.sessao} />;
}
