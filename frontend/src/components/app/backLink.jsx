import { cn } from "cn";
import { ArrowLeft } from "lucide-react";
import Link from "@/components/demo/link";

export function BackLink({ href, className, children }) {
  return (
    <Link
      href={href}
      data-wisen-hover="preserve"
      className={cn(
        "inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-medium text-wisen-texto-suave underline-offset-4 transition-colors hover:text-wisen-link-hover hover:underline focus-visible:text-wisen-link-hover focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-wisen-titulo",
        className,
      )}
    >
      <ArrowLeft size={16} aria-hidden="true" className="shrink-0" />
      {children}
    </Link>
  );
}
