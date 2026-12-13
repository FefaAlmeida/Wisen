import { redirect } from "next/navigation";
import { Suspense } from "react";
import ArticlePage from "@/components/platform/article";

function LivePage() {
  return (
    <Suspense fallback={<p>Carregando…</p>}>
      <ArticlePage />
    </Suspense>
  );
}

export default async function Page({ searchParams }) {
  const { id } = await searchParams;
  if (!id) redirect("/paginaExplorar");
  return <LivePage />;
}
