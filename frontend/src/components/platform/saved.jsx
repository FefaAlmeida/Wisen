"use client";

import { useState } from "react";
import { CartoesGuardados } from "@/components/guardados/painelGuardados";
import { Frame, requisitar, State, useResource } from "./shared";

const savedDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "medium",
  timeZone: "America/Sao_Paulo",
});

function card(item) {
  const type = item.concept_id ? "concept" : item.article_id ? "article" : "event";
  const target = item[`${type}_id`];
  const route = { concept: "paginaConceito", article: "artigo", event: "paginaEvento" }[type];
  return {
    id: item.id,
    type,
    target,
    contentKey: `${type}:${target}`,
    titulo: item.title,
    descricao: item.description,
    categoria: item.category,
    data: savedDate.format(new Date(item.created_at)),
    imagem: "/noticias/geral-cidade.webp",
    href: `/${route}?id=${encodeURIComponent(target)}`,
  };
}

export default function Saved() {
  const resource = useResource("/saved");
  const [overrides, setOverrides] = useState({});
  const original = (resource.data?.items ?? []).map(card);
  const items = [
    ...Object.values(overrides).filter(Boolean).reverse(),
    ...original.filter(({ contentKey }) => !Object.hasOwn(overrides, contentKey)),
  ];
  const concepts = items.filter(({ type }) => type === "concept");
  const news = items.filter(({ type }) => type !== "concept");

  async function change(item, saved) {
    let replacement = null;
    if (saved) {
      const { id } = await requisitar("/saved", {
        method: "POST",
        body: { type: item.type, id: item.target },
      });
      replacement = { ...item, id, data: savedDate.format(new Date()) };
    } else {
      await requisitar(`/saved/${item.id}`, { method: "DELETE" });
    }
    setOverrides((current) => {
      const { [item.contentKey]: _previous, ...other } = current;
      return { ...other, [item.contentKey]: replacement };
    });
  }

  return (
    <Frame
      title={
        <>
          Meus <span className="text-wisen-destaque">salvos</span>
        </>
      }
      active="Salvos"
    >
      <State resource={resource}>
        <CartoesGuardados
          eventosSalvos={news}
          conceitosSalvos={concepts}
          onChange={change}
          initialTab={news.length || !concepts.length ? "eventos" : "conceitos"}
        />
      </State>
    </Frame>
  );
}
