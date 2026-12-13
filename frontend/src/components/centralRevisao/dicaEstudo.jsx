import { Card, CardContent } from "@/components/ui/card";

export default function DicaEstudo() {
  return (
    <Card className="gap-0 rounded-xl border-0 bg-accent p-0 shadow-none">
      <CardContent className="flex items-start gap-4 rounded-xl px-4 py-5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-2xl">
          💡
        </span>

        <div>
          <h3 className="text-[17px] font-semibold text-[#263343]">Dica de estudo</h3>

          <p className="mt-2 text-[13px] leading-5 text-wisen-texto-suave">
            Ao revisar, tente explicar o conceito com suas próprias palavras. Isso ajuda a fixar o
            conteúdo no longo prazo.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
