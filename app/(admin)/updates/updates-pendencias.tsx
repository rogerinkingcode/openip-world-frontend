import { TableCell, TableRow } from "@/components/ui/table";
import type { CargaPendencias } from "@/lib/types";
import { formatDate, formatDateTime } from "@/lib/updates";
import {
  CELL,
  MUTED_CELL,
  TableCard,
  TableFrame,
} from "./updates-table";

const COLUMNS = [
  "Tabela",
  "Publicação no INPI",
  "Número",
  "Código",
  "Motivo",
  "Registrada em",
];

// O motivo é uma frase (até 500 caracteres): quebra em linhas em vez de
// empurrar a tabela para o lado, ao contrário das outras células.
const MOTIVO_CELL =
  "px-5 py-4 text-start text-theme-sm text-gray-700 dark:text-gray-300 min-w-[320px] max-w-[520px] whitespace-normal break-words";

// Quarentena da carga. Só é renderizada quando há pendência (quem decide é a
// updates-view): na imensa maioria dos dias não há nenhuma, e um cartão vazio
// permanente ensinaria o admin a ignorar a seção.
export default function UpdatesPendencias({ data }: { data: CargaPendencias }) {
  const { total, pendencias } = data;

  return (
    <TableCard
      title="Pendências da carga"
      description={
        <>
          <p className="mt-1 max-w-3xl text-sm text-gray-500 dark:text-gray-400">
            <span className="font-medium text-warning-600 dark:text-orange-400">
              {total} {total === 1 ? "linha deixada" : "linhas deixadas"} de fora
            </span>{" "}
            pela carga, por não ser possível ligá-{total === 1 ? "la" : "las"} a
            um processo com certeza. O banco segue com a versão anterior do
            processo, e a pendência some sozinha quando o INPI corrigir numa
            publicação seguinte.
          </p>
          {total > pendencias.length && (
            <p className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
              Mostrando as {pendencias.length} mais recentes.
            </p>
          )}
        </>
      }
    >
      <TableFrame columns={COLUMNS} minWidthClass="min-w-[900px]">
        {pendencias.map((pendencia) => (
          <TableRow key={pendencia.id}>
            <TableCell
              className={`${CELL} font-mono text-theme-xs text-gray-800 dark:text-white/90`}
            >
              {pendencia.table}
            </TableCell>
            <TableCell className={MUTED_CELL}>
              {formatDate(pendencia.date_update)}
            </TableCell>
            <TableCell className={MUTED_CELL}>
              {pendencia.numero_inpi || "—"}
            </TableCell>
            <TableCell className={MUTED_CELL}>
              {pendencia.codigo || "—"}
            </TableCell>
            <TableCell className={MOTIVO_CELL}>{pendencia.motivo}</TableCell>
            <TableCell className={MUTED_CELL}>
              {formatDateTime(pendencia.created_at)}
            </TableCell>
          </TableRow>
        ))}
      </TableFrame>
    </TableCard>
  );
}
