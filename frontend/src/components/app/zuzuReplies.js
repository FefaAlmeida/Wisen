import { requisitar } from "@/services/api";
import { buscarPorSignificado } from "@/services/buscaSemantica";

const progress = {
  text: "Em Aprendizado você vê seu nível estimado, os conceitos que já consolidou e os que precisa reforçar.",
  href: "/paginaConhecimento",
  label: "Abrir Aprendizado",
};
const revisions = {
  text: "Na Central de revisões você pode ver as sessões anteriores ou começar uma rodada de quiz ou flashcards.",
  href: "/paginaRevisoes",
  label: "Abrir Central de revisões",
  prompts: ["O que tenho para estudar hoje?", "Onde vejo meu progresso?"],
};
const concepts = {
  text: "Em Conceitos você pode buscar um termo, ler a explicação e explorar assuntos relacionados.",
  href: "/paginaBiblioteca",
  label: "Abrir Conceitos",
};
const news = {
  text: "Em Notícias você pode buscar por assunto, filtrar por tema e consultar as fontes.",
  href: "/paginaExplorar",
  label: "Abrir Notícias",
};
const saved = {
  text: "Em Salvos você encontra os conteúdos que guardou. Para guardar uma notícia ou um conceito, toque no ícone de marcador.",
  href: "/paginaGuardados",
  label: "Abrir Salvos",
};

export function zuzuPrompts(activity) {
  return [
    ...(activity ? ["Pode me dar uma dica?"] : []),
    "Onde vejo meu progresso?",
    "O que tenho para estudar hoje?",
  ];
}

export function activityReply(activity) {
  if (!activity) return { text: "Abra uma questão ou um flashcard para pedir uma dica." };
  if (activity.hint?.trim()) return { text: activity.hint.trim() };
  const topic = activity.title ? `o tema “${activity.title}”` : "o conceito da questão";
  if (activity.format === "flashcards")
    return {
      text: `Antes de virar o cartão, tente explicar ${topic} em uma frase e pensar em um exemplo seu.`,
    };
  if (activity.hasContext)
    return {
      text: "Releia o contexto e procure o trecho ligado ao que a pergunta pede. Use esse trecho para eliminar as alternativas que entram em conflito com ele.",
    };
  return {
    text: `Identifique o que a pergunta pede e pense em um exemplo que ajude a explicar ${topic}. Use esse exemplo para comparar as alternativas.`,
  };
}

async function todayReply(demo) {
  if (demo)
    return {
      ...revisions,
      text: "Na demonstração você pode visitar Revisões. Entre na sua conta para consultar suas revisões de hoje.",
    };
  try {
    const { total, items } = await requisitar("/reviews/today");
    if (!Number.isInteger(total) || total < 0) throw new Error("Total de revisões indisponível");
    if (total === 0)
      return {
        ...revisions,
        text: "Você não tem revisões pendentes para hoje. Se quiser praticar, abra a Central de revisões.",
        prompts: ["Onde vejo meu progresso?"],
      };
    return {
      text:
        total === 1
          ? "Você tem 1 revisão pendente para hoje."
          : `Você tem ${total} revisões pendentes para hoje.`,
      items: items?.map(({ id, concept_id, name }) => ({
        key: id ?? concept_id,
        name,
        href: id ? `/paginaRevisoes/hoje?id=${encodeURIComponent(id)}` : undefined,
      })),
      href: "/paginaRevisoes/hoje",
      label: "Abrir revisões de hoje",
      prompts: ["Onde vejo meu progresso?"],
    };
  } catch (error) {
    return {
      ...revisions,
      text:
        error.code === "PLAN_REQUIRED"
          ? "As revisões de hoje estão disponíveis nos planos Pro e Max."
          : "Não consegui carregar suas revisões agora. Você pode tentar de novo ou abrir a Central de revisões.",
    };
  }
}

const fold = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const preview = (text) => {
  const trimmed = text.trim();
  return trimmed.length > 420 ? `${trimmed.slice(0, 420).trimEnd()}…` : trimmed;
};

const resultPages = { article: "/artigo", concept: "/paginaConceito", event: "/paginaEvento" };
function resultLink(kind, id, name) {
  return { key: `${kind}-${id}`, name, href: `${resultPages[kind]}?id=${encodeURIComponent(id)}` };
}

async function conceptConnections(conceptId) {
  try {
    const { relations = [], events = [] } = await requisitar(
      `/concepts/${encodeURIComponent(conceptId)}`,
      { signal: AbortSignal.timeout(5000) },
    );
    const types = { REQUIRES: "Pré-requisito", PART_OF: "Faz parte de" };
    const links = new Map();
    for (const { to_id, name, relation } of relations) {
      if (to_id === conceptId || links.has(to_id)) continue;
      links.set(
        to_id,
        resultLink("concept", to_id, `${types[relation] ?? "Relacionado"} · ${name}`),
      );
    }
    return {
      related: [...links.values()].slice(0, 2),
      events: events.slice(0, 2).map(({ id, title }) => resultLink("event", id, title)),
    };
  } catch {
    return { related: [], events: [] };
  }
}

function linkedNews(concept, items) {
  return {
    text: `Estas notícias estão ligadas ao conceito de ${concept} no Wisen.`,
    items,
  };
}

const genericWords = new Set(
  `ainda algo aqui assim busca com como consigo das dos ela ele essa esse esta este isso mais meu
   minha muito nao noticia noticias onde para pelas pelos pode podem por porque posso quando quanto
   qual quais que quero sem seu sua sobre tem uma voce zuzu`.split(/\s+/),
);

function topicWords(text) {
  return (fold(text).match(/[a-z0-9]{3,}/g) ?? []).filter((word) => !genericWords.has(word));
}

async function semanticReply(query, kind) {
  try {
    const results = await buscarPorSignificado(query, { limit: 20, timeout: 16000 });
    const words = new Set(topicWords(query));
    const candidates = results.filter(({ kind, score, title, excerpt }) => {
      if (!Number.isFinite(score)) return false;
      if (kind === "concept") return Boolean(excerpt?.trim());
      // A similaridade do trecho pode ser alta mesmo quando a notícia trata de outro assunto.
      return (
        (kind === "article" || kind === "event") &&
        topicWords(title).some((word) => words.has(word))
      );
    });
    const bestScore = Math.max(...candidates.map(({ score }) => score));
    const relevant = candidates.filter(({ score }) => score >= Math.max(0.85, bestScore - 0.035));
    const concept = relevant.find(({ kind }) => kind === "concept");
    const sources = relevant.filter(({ kind }) => kind === "article" || kind === "event");
    if (concept) {
      const graph = await conceptConnections(concept.id);
      const link = resultLink("concept", concept.id, concept.title);
      const context = { kind: "concepts", term: concept.title, events: graph.events };
      if (kind === "news" && graph.events.length)
        return {
          ...linkedNews(concept.title, graph.events),
          href: link.href,
          label: "Abrir conceito",
          related: graph.related,
          context,
        };
      if (kind !== "news" || !sources.length)
        return {
          text: `Um conceito que ajuda a entender sua pergunta é ${concept.title}. ${preview(concept.excerpt)}`,
          href: link.href,
          label: "Ler explicação completa",
          related: [...graph.related, ...graph.events],
          prompts: ["E notícias sobre isso?"],
          context,
        };
    }
    if (sources.length) {
      return {
        text: "Encontrei estes conteúdos relacionados à sua pergunta no Wisen.",
        items: sources.slice(0, 3).map(({ kind, id, title }) => resultLink(kind, id, title)),
      };
    }
    return {
      text: "Não encontrei conteúdo próximo o suficiente da sua pergunta no Wisen. Você pode incluir o assunto ou dar um exemplo.",
    };
  } catch {
    return { text: "Não consegui concluir a busca no Wisen agora. Você pode tentar de novo." };
  }
}

async function catalogReply({ kind, term }, demo) {
  const section = kind === "news" ? news : concepts;
  const q = encodeURIComponent(term.slice(0, demo ? 120 : 200).trim());
  try {
    let entries;
    if (demo) {
      const data = await requisitar(`/public-preview/${kind}?q=${q}`);
      entries = data.items;
    } else {
      const data = await requisitar(`/discover?q=${q}`);
      entries = kind === "news" ? data.events : data.concepts;
    }

    if (!entries.length) {
      if (!demo && term.length >= 3) return semanticReply(term, kind);
      return {
        ...section,
        text: `Não encontrei ${kind === "news" ? "notícias" : "conceitos"} sobre “${term}” no Wisen. Você pode tentar um termo mais curto ou abrir a página para explorar.`,
      };
    }

    const items = entries.map((entry) => ({
      id: entry.id,
      key: entry.id,
      name: entry.name ?? entry.title,
      description: entry.description ?? entry.summary,
      href: `/${kind === "news" ? "paginaEvento" : "paginaConceito"}?id=${encodeURIComponent(entry.id)}`,
    }));
    const exact = items.find(({ name }) => fold(name) === fold(term));
    const concept = exact ?? (items.length === 1 ? items[0] : null);
    if (kind === "concepts" && concept?.description?.trim()) {
      const graph = demo ? { related: [], events: [] } : await conceptConnections(concept.id);
      return {
        text: `${concept.name}. ${preview(concept.description)}`,
        href: concept.href,
        label: "Ler explicação completa",
        related: [...graph.related, ...graph.events],
        prompts: ["E notícias sobre isso?"],
        context: { kind: "concepts", term: concept.name, events: graph.events },
      };
    }
    return {
      ...section,
      text: `Encontrei ${kind === "news" ? "estas notícias" : "estes conceitos"} sobre “${term}”.`,
      items: items.slice(0, 3),
      prompts:
        term.length <= 28
          ? [kind === "news" ? `O que é ${term}?` : `Notícias sobre ${term}`]
          : undefined,
    };
  } catch {
    return {
      ...section,
      text: "Não consegui consultar o catálogo agora. Você pode tentar de novo ou abrir a página.",
    };
  }
}

const greeting =
  /^(?:[óo]i+|ol[áa]|e\s+a[íi]|opa|bom\s+dia|boa\s+(?:tarde|noite))(?=$|[^\p{L}\p{N}])/iu;
const separators = /^[\s,!.?…:;—–-]+/u;
const newsSearch = /^(?:(?:tem|busque|procure|quero\s+ver)\s+)?not[íi]cias?\s+(?:sobre|de)\s+/iu;
const conceptSearch =
  /^(?:(?:o\s+que|o?q)\s+(?:[ée]|significa)|qual\s+[ée]\s+o\s+significado\s+de|(?:me\s+)?expli(?:ca|que)|(?:busque|procure)(?:\s+por)?|conceitos?\s+sobre)\s+/iu;
const identityQuestion =
  /^(?:qual (?:que )?(?:e )?(?:o )?(?:seu|teu) nome|como (?:voce )?se chama|como (?:eu )?(?:(?:posso|devo) te chamar|te chamo)|voce tem (?:um )?nome|quem (?:e voce|voce e))(?:[ ,]+zuzu)?$/;

export function planZuzuReply(question, { activity, demo, context }) {
  const message = question
    .normalize("NFC")
    .replace(greeting, "")
    .replace(separators, "")
    .replace(/^zuzu(?=$|[^\p{L}\p{N}])/iu, "")
    .replace(separators, "")
    .replace(/[\s.!?…]+$/u, "");
  const normalized = fold(message).replace(/\s+/g, " ");
  const respond = (reply, nextContext) => ({ reply, nextContext });
  const loadToday = () => ({
    load: () => todayReply(demo),
    pending: "Consultando suas revisões…",
    nextContext: { kind: "revisions" },
  });
  const lookup = (kind, term) => ({
    load: () => catalogReply({ kind, term }, demo),
    pending: "Buscando no catálogo do Wisen…",
    nextContext: { kind, term },
  });

  if (!message || /^(?:tudo bem|como vai|beleza)(?:,? zuzu)?$/.test(normalized))
    return respond({
      text: activity
        ? "Oi! Quer uma dica para a atividade que você está fazendo?"
        : "Oi! Estou aqui. Quer conferir suas revisões ou explorar um assunto no Wisen?",
    });
  if (/^(?:obrigad[oa]|valeu|agradeco|show|entendi)(?:[ ,]+zuzu)?$/.test(normalized))
    return respond({ text: "De nada! Se precisar de mais alguma coisa, é só chamar." });
  if (activity && /^(?:me ajuda|estou travad[oa]|nao sei|como resolvo)(?:\b|$)/.test(normalized))
    return respond(activityReply(activity), null);
  if (
    identityQuestion.test(normalized) ||
    /^(?:ajuda|me ajuda|o que (?:voce (?:faz|pode fazer)|da para fazer aqui))$/.test(normalized)
  )
    return respond({
      text: "Sou a Zuzu. Posso consultar suas revisões, levar você às áreas do Wisen ou buscar uma explicação. Experimente perguntar “O que é inflação?”.",
      prompts: [...zuzuPrompts(activity), "O que é inflação?"],
    });

  const followUp = normalized.replace(/^e\s+/, "");
  if (
    /^(?:hoje|quantas (?:faltam|tenho|estao pendentes))$/.test(followUp) &&
    context?.kind === "revisions"
  )
    return loadToday();
  if (context?.term) {
    if (
      /^(?:tem\s+)?noticias(?:\s+sobre\s+(?:isso|(?:esse|o)\s+(?:assunto|tema)))?$/.test(followUp)
    ) {
      if (context.events?.length) return respond(linkedNews(context.term, context.events));
      return lookup("news", context.term);
    }
    if (/^(?:o que (?:e|significa) isso|qual (?:e )?o conceito|o conceito)$/.test(followUp))
      return lookup("concepts", context.term);
  }

  const newsPrefix = newsSearch.exec(message);
  const conceptPrefix = conceptSearch.exec(message);
  const prefix = newsPrefix ?? conceptPrefix;
  if (prefix) {
    const term = message
      .slice(prefix[0].length)
      .replace(/^[“"]|[”"]$/gu, "")
      .trim();
    if (/[\p{L}\p{N}]{2}/u.test(term)) return lookup(newsPrefix ? "news" : "concepts", term);
  }
  if (
    /\bhoje\b/.test(normalized) &&
    /\b(estud\w*|revis\w*|atividades?|fazer|pratic\w*|pend\w*)\b/.test(normalized)
  )
    return loadToday();
  const navigation = /^(?:onde\b|(?:me )?(?:leva|leve|mostra|mostre|abre|abra|abrir)\b)/.test(
    normalized,
  );
  if (
    (navigation || normalized.length < 14) &&
    /\b(salvos?|salvei|guardad[oa]s?|guardei|favoritos?)\b/.test(normalized)
  )
    return respond(saved, null);
  if (
    /\b(meu progresso|minha evolucao|meu desempenho|meu aprendizado|meu nivel)\b/.test(
      normalized,
    ) ||
    ((navigation || normalized.length < 14) &&
      /\b(progresso|aprendizado|desempenho|evolucao)\b/.test(normalized))
  )
    return respond(progress, null);
  if (
    (activity && /\b(dicas?|pistas?)\b/.test(normalized)) ||
    /^(?:dica|pista|pode me dar uma dica)$/.test(normalized)
  )
    return respond(activityReply(activity), null);
  if (
    /^(?:revisoes?|quiz|flashcards?|como (?:faco|inicio|comeco) (?:um |uma )?(?:quiz|revis[a-z]+|flashcards?))$/.test(
      normalized,
    ) ||
    /\b(minhas revisoes|central de revisoes)\b/.test(normalized)
  )
    return respond(revisions, { kind: "revisions" });
  if (
    (navigation || /^(?:conceitos?|biblioteca)$/.test(normalized)) &&
    /\b(conceitos?|biblioteca)\b/.test(normalized)
  )
    return respond(concepts, null);
  if (
    (navigation || /^(?:noticias?|feed)$/.test(normalized)) &&
    /\b(noticias?|feed)\b/.test(normalized)
  )
    return respond(news, null);

  if (!demo && /[\p{L}\p{N}]{3}/u.test(message))
    return {
      load: () => semanticReply(message),
      pending: "Buscando pelo significado da sua pergunta…",
      nextContext: { kind: "concepts", term: message },
    };

  return respond(
    {
      text: "Você quer encontrar algo no Wisen, revisar ou entender um assunto? Experimente “O que é…” seguido do termo.",
      prompts: [...zuzuPrompts(activity), "O que é inflação?"],
    },
    null,
  );
}
