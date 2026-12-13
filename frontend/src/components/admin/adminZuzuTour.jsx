"use client";

import { useEffect, useState } from "react";
import { ZuzuTour } from "@/components/app/zuzuTour";
import { requisitar } from "@/services/api";

const steps = [
  {
    href: "/paginaInicioAdm",
    portrait: "/tour-admin/boas-vindas.png",
    owlPosition: "-mt-2",
    title: "Boas-vindas à administração do Wisen",
    description:
      "Olá, eu sou a Zuzu! Na Visão geral, acompanhe usuários ativos, conteúdos publicados e engajamento. Em Integrações, confira se a geração por IA e o envio de e-mails estão configurados.",
  },
  {
    href: "/paginaCuradoriaEventosAdm",
    portrait: "/tour-admin/revisao-eventos.png",
    owlPosition: "self-end",
    title: "Revisão de eventos",
    description:
      "Abra um evento para conferir os artigos associados e corrigir o agrupamento. Em Publicação da matéria, busque e aprove as fontes, gere um rascunho e revise o texto antes de publicar.",
  },
  {
    href: "/paginaGestaoUsuariosAdm",
    portrait: "/tour-admin/gestao-usuarios.png",
    owlPosition: "self-center",
    title: "Gestão de usuários",
    description:
      "Para localizar uma conta, busque pelo nome ou e-mail. Abra a conta para gerenciar o acesso ou ajustar o limite diário de gerações. Se precisar conferir mudanças anteriores, veja o Histórico de alterações.",
  },
  {
    href: "/paginaGestaoFonteAdm",
    portrait: "/tour-admin/gestao-fontes.png",
    owlPosition: "-mt-2",
    title: "Gestão de fontes",
    description:
      "Use Adicionar fonte para cadastrar um feed RSS. Em Fontes cadastradas, você pode pausar uma fonte ou solicitar uma coleta manual. Abra Registros de coleta para conferir os resultados e investigar falhas.",
  },
  {
    href: "/paginaGestaoCategoriasAdm",
    portrait: "/tour-admin/gestao-categorias.png",
    owlPosition: "self-center -translate-y-2",
    title: "Gestão de categorias",
    description:
      "Aqui você escolhe os assuntos que os usuários podem selecionar nas preferências. Depois de marcar as categorias que devem ficar disponíveis, selecione Salvar disponibilidade para aplicar as mudanças.",
  },
  {
    href: "/paginaMonitorIa",
    portrait: "/tour-admin/monitor-ia.png",
    owlPosition: "self-end",
    title: "Monitor de IA",
    description:
      "Confira o orçamento mensal e a última geração confirmada. Em Consumo de IA, veja as reservas e os custos estimados. Em Processamento, acompanhe as tarefas e tente executar novamente as que falharam ou foram pausadas.",
  },
  {
    href: "/paginaInicioAdm/catalogo",
    portrait: "/tour-admin/gestao-usuarios.png",
    owlPosition: "self-center",
    title: "Catálogo e histórico",
    description:
      "Consulte artigos, eventos, conceitos e entidades nas seções do catálogo. Abra Histórico de alterações para conferir as ações registradas no painel.",
  },
  {
    href: "/paginaInicioAdm/exportacoes",
    portrait: "/tour-admin/monitor-ia.png",
    owlPosition: "self-end",
    title: "Exportações do TCC",
    description:
      "Escolha o conjunto de dados e clique em Baixar CSV. Há arquivos de interações, revisões, conhecimento, feedback e consumo de IA.",
  },
];

export function AdminZuzuTour() {
  const [accountId, setAccountId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    requisitar("/auth/session", { signal: controller.signal })
      .then(({ user }) => {
        if (!controller.signal.aborted && user?.role === "admin") setAccountId(user.id);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  if (accountId == null) return null;

  return (
    <ZuzuTour
      steps={steps}
      storageKey={`wisen:admin-tour:v1:${accountId}`}
      portrait="/zuzu-admin.png"
    />
  );
}
