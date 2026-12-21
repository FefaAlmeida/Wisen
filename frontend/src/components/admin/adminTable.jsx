// biome-ignore-all lint/a11y/noRedundantRoles: Keep native table roles when the stacked mobile layout changes CSS display.
import { cn } from "cn";
import { adminActionHover } from "./adminButtonStyles";

export function AdminTablePanel({ title, toolbar, children }) {
  return (
    <section
      aria-label={title}
      className="@container/admin-table min-w-0 overflow-hidden rounded-2xl border border-wisen-borda bg-card shadow-2xs"
    >
      <div className="space-y-4 px-4 py-4 sm:px-5">
        <div>
          <h2 className="text-base font-semibold text-wisen-titulo">{title}</h2>
          <span
            aria-hidden="true"
            className="mt-1 block h-0.5 w-8 rounded-full bg-wisen-destaque"
          />
        </div>
        {toolbar}
      </div>
      {children}
    </section>
  );
}

export function AdminTable({ title, columns, children }) {
  return (
    <table role="table" className="block w-full text-left text-sm @min-[44rem]/admin-table:table">
      <caption className="sr-only">{title}</caption>
      <thead className="sr-only border-y border-wisen-borda bg-secondary @min-[44rem]/admin-table:not-sr-only">
        <tr className="text-[10px] font-semibold tracking-wider text-wisen-titulo uppercase">
          {columns.map((column) => (
            <th key={column} scope="col" className="px-4 py-3 first:pl-5 last:pr-5">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody
        role="rowgroup"
        className="block divide-y divide-wisen-borda border-t border-wisen-borda @min-[44rem]/admin-table:table-row-group @min-[44rem]/admin-table:border-t-0"
      >
        {children}
      </tbody>
    </table>
  );
}

export const adminTableAction = `h-10 border-wisen-borda bg-card text-xs text-wisen-texto-suave shadow-none @min-[44rem]/admin-table:h-8 ${adminActionHover}`;

export function AdminTableRow({ children }) {
  return (
    <tr
      role="row"
      className="grid min-w-0 gap-3 p-4 transition-colors hover:bg-wisen-admin-hover sm:p-5 @min-[44rem]/admin-table:table-row @min-[44rem]/admin-table:p-0"
    >
      {children}
    </tr>
  );
}

export function AdminTableCell({ label, className, children, ...props }) {
  return (
    <td
      role="cell"
      className={cn(
        "block min-w-0 wrap-anywhere @min-[44rem]/admin-table:table-cell @min-[44rem]/admin-table:px-4 @min-[44rem]/admin-table:py-4 @min-[44rem]/admin-table:align-middle @min-[44rem]/admin-table:first:pl-5 @min-[44rem]/admin-table:last:pr-5",
        className,
      )}
      {...props}
    >
      {label && (
        <span
          aria-hidden="true"
          className="mb-1 block text-xs text-wisen-texto-suave @min-[44rem]/admin-table:hidden"
        >
          {label}
        </span>
      )}
      {children}
    </td>
  );
}
