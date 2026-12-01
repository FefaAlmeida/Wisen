import { paidPlans } from "../../../backend/src/modules/billing/catalog.js";

const reais = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export const formatarPreco = (centavos) => reais.format(centavos / 100);

const recursosFree = [
  "Feed de notícias de economia por tema",
  "Contexto e linha do tempo das notícias",
  "Links para as fontes originais",
  "Biblioteca de conceitos com exemplos",
  "Notícias e conceitos salvos",
];

const recursosPagos = [
  "Tudo do Free",
  "Explicações personalizadas de notícias, conceitos e trechos",
  "Revisões com quizzes e flashcards",
  "Acompanhamento do progresso de aprendizado",
];

export const planos = [
  {
    id: "free",
    nome: "Free",
    descricao: "Para acompanhar economia e explorar os conceitos por trás das notícias.",
    recursos: recursosFree,
  },
  {
    id: "pro",
    nome: "Pro",
    descricao: "Para estudar com explicações personalizadas e revisar o que aprendeu.",
    preco: formatarPreco(paidPlans.pro.amountCents),
    recursos: recursosPagos,
    limite: paidPlans.pro.quota,
    destaque: true,
  },
  {
    id: "max",
    nome: "Max",
    descricao: "Os mesmos recursos do Pro, com 5× mais explicações personalizadas.",
    preco: formatarPreco(paidPlans.max.amountCents),
    recursos: recursosPagos,
    limite: paidPlans.max.quota,
  },
];

export function obterPlano(id) {
  return planos.find((plano) => plano.id === id);
}
