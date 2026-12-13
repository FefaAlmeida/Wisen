import { Suspense } from "react";
import LiveReviews from "@/components/centralRevisao/live";
export default function Page() {
  return (
    <Suspense fallback={<p>Carregando…</p>}>
      <LiveReviews view="painel" />
    </Suspense>
  );
}
