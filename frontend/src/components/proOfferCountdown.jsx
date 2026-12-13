import { Clock3 } from "lucide-react";

import styles from "./authForm.module.css";

export function ProOfferCountdown({ seconds, compact = true }) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const display = [hours, minutes, remainder]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

  return (
    <div
      className={
        compact
          ? "mt-2 flex w-fit flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-wisen-destaque-suave px-2 py-1 text-xs font-semibold text-wisen-titulo dark:text-primary-foreground"
          : styles.planOfferClock
      }
    >
      <span className="flex items-center gap-1.5">
        <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
        Oferta termina em
      </span>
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
