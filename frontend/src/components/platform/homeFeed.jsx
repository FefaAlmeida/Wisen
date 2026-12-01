"use client";
import ListaNoticias from "@/components/homeCliente/listaNoticias";
import { State, useResource } from "./shared";
export default function HomeFeed() {
  const resource = useResource("/feed?limit=3");
  return (
    <State resource={resource}>
      <ListaNoticias
        items={resource.data?.items ?? []}
        onDismiss={resource.reload}
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      />
      {resource.data?.items?.length === 0 && (
        <p>Novas notícias aparecerão aqui quando estiverem disponíveis.</p>
      )}
    </State>
  );
}
