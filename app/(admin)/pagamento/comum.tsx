import type { ReactNode } from "react";
import Skeleton from "@/components/ui/skeleton/Skeleton";

// Partes que a página da conta e a pública (app/(publico)/checkout) usam.

export const CARD_CLASS =
  "overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]";
export const SECAO_CORPO = "border-t border-gray-100 p-5 dark:border-gray-800 sm:p-6";

export function data(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

export function CabecalhoDoCard({ titulo, descricao, acao }: { titulo: string; descricao: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5">
      <div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">{titulo}</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{descricao}</p>
      </div>
      {acao}
    </div>
  );
}

export function PagamentoSkeleton() {
  return (
    <div role="status" aria-label="Carregando pagamento" className="space-y-6">
      <Skeleton className="h-20 w-full rounded-2xl" />
      <div className={CARD_CLASS}>
        <div className="px-5 py-5 sm:px-6">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-2 h-4 w-80" />
        </div>
        <div className={`${SECAO_CORPO} grid gap-4 lg:grid-cols-3`}>
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      </div>
      <Skeleton className="h-48 w-full rounded-2xl" />
    </div>
  );
}
