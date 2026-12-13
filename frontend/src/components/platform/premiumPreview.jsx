import { ArrowRight, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function PremiumPreview({ title, description, children }) {
  return (
    <div className="isolate grid overflow-hidden">
      <div
        inert
        aria-hidden="true"
        className="pointer-events-none col-start-1 row-start-1 min-w-0 max-h-[36rem] select-none overflow-hidden opacity-75 blur-[3px] mask-b-from-80% mask-b-to-100%"
      >
        {children}
      </div>
      <section className="wisen-panel z-10 col-start-1 row-start-1 mx-2 mt-20 w-[calc(100%-1rem)] max-w-md self-start justify-self-center p-5 text-center shadow-[0_12px_32px_-14px_rgb(16_26_64/32%)] sm:mt-24 sm:p-7">
        <span className="mx-auto grid size-11 place-items-center rounded-xl bg-wisen-destaque-suave text-wisen-titulo dark:text-primary-foreground">
          <LockKeyhole aria-hidden="true" size={19} />
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-wisen-titulo">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-wisen-texto-suave">{description}</p>
        <p className="mt-3 text-xs font-medium text-wisen-texto-suave">
          Prévia ilustrativa · Planos Pro e Max
        </p>
        <Link
          href="/pagamento?step=plans"
          className={buttonVariants({ size: "lg", className: "mt-5 w-full sm:w-auto" })}
        >
          Comparar planos
          <ArrowRight aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
