import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ConceptPage } from "@/components/platform/learning";

function LivePage() {
  return (
    <Suspense fallback={<p>Carregando…</p>}>
      <ConceptPage />
    </Suspense>
  );
}

export default async function Page({ searchParams }) {
  const { id } = await searchParams;
  if (id) return <LivePage />;
  redirect("/paginaBiblioteca");
}
