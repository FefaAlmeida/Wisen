import { Download } from "lucide-react";
import { Frame, Panel } from "@/components/platform/shared";
import { buttonVariants } from "@/components/ui/button";

export const metadata = { title: "Exportações do TCC | Wisen" };

const datasets = [
  ["interactions", "Interações"],
  ["reviews", "Revisões"],
  ["knowledge", "Conhecimento"],
  ["feedback", "Feedback"],
  ["generation", "Consumo de IA"],
];

export default function Page() {
  return (
    <Frame admin active="Exportações do TCC" title="Exportações do TCC">
      <Panel title="Arquivos CSV">
        <ul className="divide-y divide-wisen-borda">
          {datasets.map(([dataset, label]) => (
            <li key={dataset} className="flex items-center justify-between gap-4 py-3">
              <span className="font-medium">{label}</span>
              <a
                aria-label={`Baixar CSV de ${label}`}
                className={buttonVariants({ variant: "outline", size: "lg" })}
                href={`/api/admin/export/results?dataset=${dataset}`}
              >
                <Download aria-hidden="true" />
                Baixar CSV
              </a>
            </li>
          ))}
        </ul>
      </Panel>
    </Frame>
  );
}
