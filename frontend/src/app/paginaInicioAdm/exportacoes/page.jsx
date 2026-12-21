import { Download } from "lucide-react";
import {
  AdminTable,
  AdminTableCell,
  AdminTablePanel,
  AdminTableRow,
  adminTableAction,
} from "@/components/admin/adminTable";
import { Frame } from "@/components/platform/shared";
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
    <Frame
      admin
      active="Exportações do TCC"
      title={
        <>
          Exportações do <span className="text-wisen-destaque">TCC</span>
        </>
      }
    >
      <AdminTablePanel title="Arquivos CSV">
        <AdminTable title="Arquivos CSV" columns={["Conjunto de dados", "Download"]}>
          {datasets.map(([dataset, label]) => (
            <AdminTableRow key={dataset}>
              <AdminTableCell className="font-medium text-wisen-titulo">{label}</AdminTableCell>
              <AdminTableCell className="@min-[44rem]/admin-table:w-px">
                <a
                  aria-label={`Baixar CSV de ${label}`}
                  className={buttonVariants({
                    variant: "outline",
                    size: "sm",
                    className: adminTableAction,
                  })}
                  href={`/api/admin/export/results?dataset=${dataset}`}
                >
                  <Download aria-hidden="true" className="size-3.5" />
                  Baixar CSV
                </a>
              </AdminTableCell>
            </AdminTableRow>
          ))}
        </AdminTable>
      </AdminTablePanel>
    </Frame>
  );
}
