"use client";

import { Bookmark, BookOpen, ListFilter, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { segmentCountStyle } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SegmentedTab, Tabs, TabsContent, TabsList } from "@/components/ui/tabs";
import { conceitosDetalhados } from "@/data/conceitoDetalhes";
import { stories } from "@/data/noticiasDemo";
import { useDemoSavedItems } from "@/hooks/use-demo-saved-concepts";
import { toast } from "@/lib/toast";
import CardConceitoMarcado from "./cardConceitoMarcado";
import CardEventoSalvo from "./cardEventoSalvo";

const opcoesOrdenacao = [
  { value: "recentes", label: "Mais recentes" },
  { value: "alfabetica", label: "Ordem alfabética" },
];

function CampoBusca({ valor, aoAlterar, placeholder }) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-wisen-texto-suave"
        aria-hidden="true"
      />

      <Input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={valor}
        onChange={(event) => aoAlterar(event.target.value)}
        className="h-9 border-wisen-borda pl-8 text-wisen-titulo placeholder:text-wisen-texto-suave focus-visible:border-wisen-destaque focus-visible:ring-wisen-destaque/25 md:text-xs"
      />
    </div>
  );
}

function Ordenacao({ valor, aoAlterar }) {
  return (
    <Select items={opcoesOrdenacao} value={valor} onValueChange={aoAlterar}>
      <SelectTrigger
        aria-label="Ordenar resultados"
        className="w-full cursor-pointer border-wisen-borda text-xs font-medium text-wisen-texto-forte select-none hover:bg-wisen-superficie focus-visible:border-wisen-destaque focus-visible:ring-wisen-destaque/25 data-[size=default]:h-9 sm:w-[165px]"
      >
        <ListFilter className="size-3.5 text-wisen-texto-suave" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>

      <SelectContent align="end" alignItemWithTrigger={false} className="rounded-lg p-1">
        {opcoesOrdenacao.map(({ value, label }) => (
          <SelectItem key={value} value={value} className="text-xs">
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function SecaoGuardados({ titulo, descricao, busca, ordenacao, children }) {
  return (
    <Card className="gap-0 rounded-xl border-wisen-borda bg-card p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
        <div>
          <h2 className="text-base font-semibold text-wisen-titulo">{titulo}</h2>
          <span
            aria-hidden="true"
            className="mt-2 block h-0.5 w-8 rounded-full bg-wisen-destaque"
          />
          <p className="mt-0.5 text-xs leading-5 text-wisen-texto-suave">{descricao}</p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row sm:w-96">
          <CampoBusca {...busca} />
          <Ordenacao {...ordenacao} />
        </div>
      </div>

      <div className="space-y-2 border-t border-wisen-borda bg-wisen-superficie/60 p-2 sm:p-3">
        {children}
      </div>
    </Card>
  );
}

export default function PainelGuardados() {
  const savedNews = useDemoSavedItems("news");
  const savedConcepts = useDemoSavedItems("concepts");
  const eventosSalvos = savedNews.items.flatMap((id) => {
    const story = stories.find((item) => item.id === id);
    return story
      ? [
          {
            id,
            titulo: story.title,
            descricao: story.summary,
            categoria: story.category,
            data: story.age,
            imagem: story.image,
            href: `/paginaEvento?id=${id}`,
          },
        ]
      : [];
  });
  const conceitosSalvos = savedConcepts.items.flatMap((titulo) => {
    const conceito = conceitosDetalhados.find((item) => item.titulo === titulo);
    return conceito ? [{ ...conceito, id: titulo }] : [];
  });
  return (
    <CartoesGuardados
      eventosSalvos={eventosSalvos}
      conceitosSalvos={conceitosSalvos}
      onChange={(item, saved) => (item.href ? savedNews : savedConcepts).setSaved(item.id, saved)}
    />
  );
}

export function CartoesGuardados({
  eventosSalvos,
  conceitosSalvos,
  onChange,
  initialTab = "eventos",
}) {
  const [aba, setAba] = useState(initialTab);
  const pendingUndo = useRef(new Set());
  const changing = useRef(new Set());
  const [buscaEventos, setBuscaEventos] = useState("");
  const [buscaConceitos, setBuscaConceitos] = useState("");
  const [ordemEventos, setOrdemEventos] = useState("recentes");
  const [ordemConceitos, setOrdemConceitos] = useState("recentes");

  useEffect(() => {
    const toastIds = pendingUndo.current;
    return () => {
      for (const toastId of toastIds) toast.close(toastId);
    };
  }, []);

  async function removerSalvo(item, mensagem) {
    if (changing.current.has(item.id)) return;
    changing.current.add(item.id);
    try {
      await onChange(item, false);
    } catch (error) {
      toast.error(error.message);
      return;
    } finally {
      changing.current.delete(item.id);
    }
    let restoring = false;
    const toastId = toast.success(mensagem, {
      timeout: 8000,
      actionProps: {
        children: "Desfazer",
        onClick: async () => {
          if (restoring) return;
          restoring = true;
          try {
            await onChange(item, true);
            toast.close(toastId);
          } catch (error) {
            toast.error(error.message);
          } finally {
            restoring = false;
          }
        },
      },
      onClose: () => pendingUndo.current.delete(toastId),
    });
    pendingUndo.current.add(toastId);
  }

  const eventosFiltrados = eventosSalvos
    .filter((evento) =>
      `${evento.titulo} ${evento.categoria} ${evento.descricao}`
        .toLocaleLowerCase("pt-BR")
        .includes(buscaEventos.toLocaleLowerCase("pt-BR")),
    )
    .sort((a, b) =>
      ordemEventos === "alfabetica" ? a.titulo.localeCompare(b.titulo, "pt-BR") : 0,
    );

  const conceitosFiltrados = conceitosSalvos
    .filter((conceito) =>
      `${conceito.titulo} ${conceito.descricao}`
        .toLocaleLowerCase("pt-BR")
        .includes(buscaConceitos.toLocaleLowerCase("pt-BR")),
    )
    .sort((a, b) =>
      ordemConceitos === "alfabetica" ? a.titulo.localeCompare(b.titulo, "pt-BR") : 0,
    );

  return (
    <Tabs value={aba} onValueChange={setAba} className="w-full gap-3">
      <TabsList aria-label="Guardados">
        <SegmentedTab value="eventos">
          <Bookmark className="size-[18px]" aria-hidden="true" />
          Notícias salvas
          <span className={segmentCountStyle}>{eventosSalvos.length}</span>
        </SegmentedTab>

        <SegmentedTab value="conceitos">
          <BookOpen className="size-[18px]" aria-hidden="true" />
          Conceitos marcados
          <span className={segmentCountStyle}>{conceitosSalvos.length}</span>
        </SegmentedTab>
      </TabsList>

      <TabsContent value="eventos" className="mt-0">
        <SecaoGuardados
          titulo="Notícias salvas"
          descricao="Notícias que você salvou para ler ou revisar mais tarde."
          busca={{
            valor: buscaEventos,
            aoAlterar: setBuscaEventos,
            placeholder: "Buscar notícias",
          }}
          ordenacao={{ valor: ordemEventos, aoAlterar: setOrdemEventos }}
        >
          {eventosFiltrados.map((evento) => (
            <CardEventoSalvo
              key={evento.id}
              evento={evento}
              aoRemover={() => removerSalvo(evento, "Notícia removida dos salvos.")}
            />
          ))}

          {eventosFiltrados.length === 0 && (
            <p role="status" className="py-6 text-center text-xs text-wisen-texto-suave">
              {eventosSalvos.length === 0
                ? "Nenhuma notícia salva."
                : "Nenhuma notícia encontrada."}
            </p>
          )}
        </SecaoGuardados>
      </TabsContent>

      <TabsContent value="conceitos" className="mt-0">
        <SecaoGuardados
          titulo="Conceitos marcados"
          descricao="Temas que você marcou para estudar depois."
          busca={{
            valor: buscaConceitos,
            aoAlterar: setBuscaConceitos,
            placeholder: "Buscar conceitos",
          }}
          ordenacao={{ valor: ordemConceitos, aoAlterar: setOrdemConceitos }}
        >
          {conceitosFiltrados.map((conceito) => (
            <CardConceitoMarcado
              key={conceito.id}
              conceito={conceito}
              aoRemover={() => removerSalvo(conceito, "Conceito removido dos salvos.")}
            />
          ))}

          {conceitosFiltrados.length === 0 && (
            <p role="status" className="py-6 text-center text-xs text-wisen-texto-suave">
              {conceitosSalvos.length === 0
                ? "Nenhum conceito marcado."
                : "Nenhum conceito encontrado."}
            </p>
          )}
        </SecaoGuardados>
      </TabsContent>
    </Tabs>
  );
}
