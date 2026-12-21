import { Card, CardContent } from "@/components/ui/card";

const conceitos = [
  { nome: "Política monetária", questoes: 4, cor: "bg-chart-2" },
  { nome: "Inflação", questoes: 3, cor: "bg-chart-3" },
  { nome: "Crescimento econômico", questoes: 2, cor: "bg-chart-1" },
  { nome: "Mercado financeiro", questoes: 2, cor: "bg-chart-4" },
];

export default function SessaoHoje() {
  return (
    <Card className="gap-0 rounded-xl border-0 bg-card p-0 shadow-none">
      <CardContent className="p-5">
        <div className="mb-5 flex items-center gap-3">
          <span className="h-[2px] w-6 bg-wisen-destaque" />
          <h2 className="text-[19px] font-semibold text-wisen-titulo">Sua sessão de hoje</h2>
        </div>

        <div className="space-y-5">
          {[
            { icone: "◷", titulo: "Tempo estimado", valor: "~ 15 minutos" },
            { icone: "◎", titulo: "Questões restantes", valor: "8 de 12" },
            { icone: "▥", titulo: "Conceitos em revisão", valor: "4 temas" },
          ].map((item) => (
            <div key={item.titulo} className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-2xl text-wisen-titulo">
                {item.icone}
              </span>
              <div>
                <p className="text-[12px] text-wisen-texto-suave">{item.titulo}</p>
                <p className="text-[15px] font-semibold text-wisen-titulo">{item.valor}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 border-t border-wisen-borda pt-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="h-[2px] w-6 bg-wisen-destaque" />
              <h3 className="text-[17px] font-semibold text-wisen-titulo">Conceitos de hoje</h3>
            </div>
            <span className="text-[12px] text-wisen-texto-forte">Ver todos →</span>
          </div>

          <div>
            {conceitos.map((conceito, index) => (
              <div
                key={conceito.nome}
                className={`group flex items-center gap-3 py-3 ${
                  index !== conceitos.length - 1 ? "border-b border-wisen-borda" : ""
                }`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted">
                  <span className={`h-3 w-3 rounded-full ${conceito.cor}`} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-wisen-texto-forte">
                    {conceito.nome}
                  </p>
                  <p className="text-[12px] text-wisen-texto-suave">{conceito.questoes} questões</p>
                </div>

                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-wisen-destaque-suave text-wisen-titulo dark:text-primary-foreground transition-all group-hover:translate-x-1 group-hover:bg-wisen-hover dark:group-hover:text-foreground">
                  →
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
