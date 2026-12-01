import { Clock3 } from "lucide-react";

export function ProOfferCountdown({ seconds }) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const display = [hours, minutes, remainder]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  return (
    <div className="mt-2 flex w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-wisen-destaque-suave px-2 py-1 text-xs font-semibold text-wisen-titulo">
      <Clock3 className="size-3.5" aria-hidden="true" />
      <span>Oferta termina em</span>
      <span
        role="timer"
        aria-label={`${hours} horas, ${minutes} minutos e ${remainder} segundos`}
        className="font-bold tabular-nums"
      >
        {display}
      </span>
    </div>
  );
}
