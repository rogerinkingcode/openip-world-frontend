"use client";

import { useState, type FormEvent } from "react";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { TableCell, TableRow } from "@/components/ui/table";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import type {
  AcaoDaCarga,
  CargaPendencias,
  LiberacaoDoFreio,
  ProcessoRemovido,
  ProcessosRemovidos,
} from "@/lib/types";
import { formatDate, formatDateTime, type CargaRetida } from "@/lib/updates";
import UpdatesPendencias from "./updates-pendencias";
import {
  BlockEmpty,
  BlockError,
  BlockLoading,
  CELL,
  MUTED_CELL,
  TableCard,
  TableFrame,
} from "./updates-table";

const BLOCK_TEXT = "mt-1 max-w-3xl text-sm text-gray-500 dark:text-gray-400";
const TABLE_NAME_CELL = `${CELL} font-mono text-theme-xs text-gray-800 dark:text-white/90`;
// Frases longas (motivo do freio, nome do processo): quebram em linhas em vez de
// empurrar a tabela para o lado.
const TEXT_CELL =
  "px-5 py-4 text-start text-theme-sm text-gray-700 dark:text-gray-300 min-w-[280px] max-w-[520px] whitespace-normal break-words";

// Um bloco: o dado (null enquanto carrega ou quando falhou) e se a busca falhou.
type Loaded<T> = { data: T | null; failed: boolean };

// As três proteções da carga, sempre na tela — mesmo sem nada a mostrar. Não
// seguem a aba ativa: são da carga inteira, e escondê-las atrás de uma aba (ou
// só mostrá-las quando há algo) faria o admin não saber que existem.
export default function UpdatesProtecoes({
  pendencias,
  retidas,
  removidos,
  onPendenciasChanged,
  onRemovidosChanged,
}: {
  pendencias: Loaded<CargaPendencias>;
  retidas: Loaded<CargaRetida[]>;
  removidos: Loaded<ProcessosRemovidos>;
  // Pedem ao pai para buscar a lista de novo depois de uma ação mudá-la.
  onPendenciasChanged: () => void;
  onRemovidosChanged: () => void;
}) {
  return (
    <section aria-labelledby="protecoes-da-carga" className="space-y-6">
      <div>
        <h3
          id="protecoes-da-carga"
          className="text-xl font-semibold text-gray-800 dark:text-white/90"
        >
          Proteções da carga
        </h3>
        <p className={BLOCK_TEXT}>
          O que a atualização da base fez para não gravar dado errado: o que
          deixou de fora, o que se recusou a gravar e o que removeu.
        </p>
      </div>

      <UpdatesPendencias
        data={pendencias.data}
        failed={pendencias.failed}
        onChanged={onPendenciasChanged}
      />
      <FreioBlock data={retidas.data} failed={retidas.failed} />
      <LixeiraBlock
        data={removidos.data}
        failed={removidos.failed}
        onChanged={onRemovidosChanged}
      />
    </section>
  );
}

const FREIO_COLUMNS = ["Tabela", "Publicação no INPI", "Motivo", "Ação"];

function FreioBlock({ data, failed }: Loaded<CargaRetida[]>) {
  // Tabela aguardando a confirmação no modal.
  const [pending, setPending] = useState<CargaRetida | null>(null);
  // Tabelas já liberadas nesta visita. A situação só muda quando a carga
  // enfileirada terminar (a de patentes passa de três horas), então até lá a
  // linha continua "retida" no servidor: sem esta marca o botão seguiria ali,
  // pedindo um segundo clique que enfileiraria outra carga.
  const [released, setReleased] = useState<string[]>([]);

  return (
    <TableCard
      title="Freio"
      description={
        <p className={BLOCK_TEXT}>
          Quando o arquivo novo do INPI mudaria coisa demais de uma vez (muitos
          processos ou linhas sumindo, arquivo vazio ou bem menor que o
          anterior, muitos números repetidos), a carga para e não grava nada,
          porque isso costuma ser erro no arquivo. Vale para todas as tabelas,
          e cada uma é liberada pelo próprio nome. A tabela fica como estava
          até um administrador conferir e liberar.
        </p>
      }
    >
      {failed ? (
        <BlockError what="as cargas retidas pelo freio" />
      ) : !data ? (
        <BlockLoading label="Carregando as cargas retidas pelo freio" />
      ) : data.length === 0 ? (
        <BlockEmpty>Nenhuma carga retida pelo freio.</BlockEmpty>
      ) : (
        <TableFrame columns={FREIO_COLUMNS} minWidthClass="min-w-[820px]">
          {data.map((retida) => (
            <TableRow key={retida.table}>
              <TableCell className={TABLE_NAME_CELL}>{retida.table}</TableCell>
              <TableCell className={MUTED_CELL}>
                {formatDate(retida.date_update)}
              </TableCell>
              <TableCell className={TEXT_CELL}>{retida.motivo}</TableCell>
              <TableCell className={CELL}>
                {retida.liberadaEm || released.includes(retida.table) ? (
                  // Já liberada: a carga está na fila ou rodando. Sem botão — o
                  // servidor também recusa uma segunda liberação até ela terminar.
                  <div className="flex flex-col items-start gap-1">
                    <Badge size="sm" color="info">
                      Carga liberada, em execução
                    </Badge>
                    <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                      {retida.liberadaEm
                        ? `Liberada em ${formatDateTime(retida.liberadaEm)}. `
                        : ""}
                      A situação muda quando ela terminar.
                    </span>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPending(retida)}
                  >
                    Liberar carga
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableFrame>
      )}

      {/* Sempre montado: o <dialog> precisa continuar no DOM durante a animação
          de saída. Fechado, ele é `display: none` e não renderiza nada. */}
      <LiberarFreioDialog
        pending={pending}
        onClose={() => setPending(null)}
        onReleased={(table) => setReleased((prev) => [...prev, table])}
      />
    </TableCard>
  );
}

// Confirmação da liberação. É a única ação da tela que grava algo, e grava
// justamente o que a proteção recusou — por isso não sai num clique só.
function LiberarFreioDialog({
  pending,
  onClose,
  onReleased,
}: {
  pending: CargaRetida | null;
  onClose: () => void;
  onReleased: (table: string) => void;
}) {
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Guarda a última tabela para o texto não sumir durante a animação de saída
  // (o pai zera `pending` assim que o modal começa a fechar). A troca de tabela
  // também limpa o erro da tentativa anterior, que era de outra tabela.
  const [shown, setShown] = useState<CargaRetida | null>(pending);
  if (pending && pending !== shown) {
    setShown(pending);
    setError(null);
  }

  async function handleConfirm() {
    if (!shown) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await backendFetch("/liberar-freio", {
        method: "POST",
        body: JSON.stringify({ table: shown.table }),
      });
      // Esta rota responde com o código HTTP de verdade (202, 400, 409, 502...),
      // ao contrário das listagens da tela, que mandam o erro em HTTP 200.
      const body = (await res.json().catch(() => null)) as LiberacaoDoFreio | null;

      if (res.status === 202) {
        toast.success(
          "Carga enfileirada. A situação da tabela muda quando ela terminar.",
        );
        onReleased(shown.table);
        onClose();
      } else {
        // A mensagem da API fica em inglês, como ela sai.
        setError(body?.message ?? `A API respondeu HTTP ${res.status}.`);
      }
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={pending !== null} onClose={onClose}>
      <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Liberar carga
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        A carga de{" "}
        <span className="font-mono text-theme-xs font-medium text-gray-800 dark:text-white/90">
          {shown?.table}
        </span>{" "}
        será gravada mesmo com a mudança fora do normal que fez o freio pará-la.
      </p>
      {shown && (
        <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 text-theme-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
          {shown.motivo}
        </p>
      )}

      {error && (
        <div className="mt-5">
          <Alert
            variant="error"
            title="Não foi possível liberar a carga"
            message={error}
          />
        </div>
      )}

      <div className="flex items-center gap-3 mt-8 lg:justify-end">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          size="sm"
          variant="danger"
          onClick={handleConfirm}
          disabled={submitting}
        >
          {submitting ? "Liberando..." : "Liberar carga"}
        </Button>
      </div>
    </Modal>
  );
}

const LIXEIRA_COLUMNS = [
  "Tabela",
  "Número",
  "Código",
  "Rótulo",
  "Removido em",
  "Expira em",
  "Ação",
];

function LixeiraBlock({
  data,
  failed,
  onChanged,
}: Loaded<ProcessosRemovidos> & { onChanged: () => void }) {
  // Processo aguardando a confirmação no modal.
  const [pending, setPending] = useState<ProcessoRemovido | null>(null);
  // Restaurados nesta visita. A lista é recarregada em seguida, mas até a
  // resposta chegar a linha ainda estaria na tela, com um botão que só daria
  // "não existe mais".
  const [restored, setRestored] = useState<string[]>([]);

  const removidos = (data?.removidos ?? []).filter(
    (removido) => !restored.includes(removido.id),
  );
  // O total vem do servidor; desconta o que saiu daqui e a recarga ainda não
  // trouxe de volta.
  const hidden = (data?.removidos.length ?? 0) - removidos.length;
  const total = Math.max((data?.total ?? 0) - hidden, 0);

  return (
    <TableCard
      title="Lixeira"
      description={
        <>
          <p className={BLOCK_TEXT}>
            Processos que saíram do INPI e por isso foram removidos da base. Uma
            cópia de cada um fica guardada por 30 dias, para o caso de a remoção
            ter sido engano. Se o processo continua na base com outro número e
            outro código, Restaurar junta os dois.
          </p>
          {total > 0 && (
            <p className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
              {total} {total === 1 ? "processo guardado" : "processos guardados"}
              {total > removidos.length &&
                ` — mostrando os ${removidos.length} mais recentes`}
              .
            </p>
          )}
        </>
      }
    >
      {failed ? (
        <BlockError what="a lixeira" />
      ) : !data ? (
        <BlockLoading label="Carregando a lixeira" />
      ) : removidos.length === 0 ? (
        <BlockEmpty>Nenhum processo na lixeira.</BlockEmpty>
      ) : (
        <TableFrame columns={LIXEIRA_COLUMNS} minWidthClass="min-w-[1020px]">
          {removidos.map((removido) => (
            <TableRow key={removido.id}>
              <TableCell className={TABLE_NAME_CELL}>{removido.table}</TableCell>
              <TableCell className={MUTED_CELL}>
                {removido.numero_inpi || "—"}
              </TableCell>
              <TableCell className={MUTED_CELL}>
                {removido.codigo || "—"}
              </TableCell>
              <TableCell className={TEXT_CELL}>
                {removido.rotulo || "—"}
              </TableCell>
              <TableCell className={MUTED_CELL}>
                {formatDateTime(removido.removido_em)}
              </TableCell>
              <TableCell className={MUTED_CELL}>
                {formatDateTime(removido.expira_em)}
              </TableCell>
              <TableCell className={CELL}>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPending(removido)}
                >
                  Restaurar
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableFrame>
      )}

      {/* Sempre montado, pelo mesmo motivo do modal do freio. */}
      <RestaurarRemovidoDialog
        pending={pending}
        onClose={() => setPending(null)}
        onRestored={(id) => {
          setRestored((prev) => [...prev, id]);
          onChanged();
        }}
      />
    </TableCard>
  );
}

// Restauração de um processo da lixeira. Não é "desfazer a remoção": o processo
// volta juntando-se ao que está na base agora, e quem diz qual é esse processo
// é o admin — a carga viu os dois como processos diferentes.
function RestaurarRemovidoDialog({
  pending,
  onClose,
  onRestored,
}: {
  pending: ProcessoRemovido | null;
  onClose: () => void;
  onRestored: (id: string) => void;
}) {
  const toast = useToast();
  const [processo, setProcesso] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Guarda o último processo para o texto não sumir durante a animação de
  // saída. A troca limpa o campo e o erro, que eram do processo anterior.
  const [shown, setShown] = useState<ProcessoRemovido | null>(pending);
  if (pending && pending !== shown) {
    setShown(pending);
    setProcesso("");
    setError(null);
  }

  const informado = processo.trim();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!shown || !informado) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await backendFetch("/restaurar-removido", {
        method: "POST",
        body: JSON.stringify({ id: shown.id, processo: informado }),
      });
      // Esta rota responde com o código HTTP de verdade (200, 400, 404, 409,
      // 502...), ao contrário das listagens da tela.
      const body = (await res.json().catch(() => null)) as AcaoDaCarga | null;

      if (res.status === 200 && body?.resultado === "restaurado") {
        toast.success(`Processo restaurado com o id id_${body.processo_id}.`);
        onRestored(shown.id);
        onClose();
      } else {
        // A mensagem da API fica em inglês, como ela sai — inclusive a do
        // número repetido, que pede o id no lugar do número.
        setError(body?.message ?? `A API respondeu HTTP ${res.status}.`);
      }
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal isOpen={pending !== null} onClose={onClose}>
      <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Restaurar processo
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Use isto quando o processo removido é, na verdade, um processo que está
        na base com outro número e outro código. Os dois são juntados: ficam os
        dados atuais, com o id antigo e a imagem e os PDFs que eram dele.
      </p>
      {shown && (
        <p className="mt-3 rounded-lg bg-gray-50 px-4 py-3 text-theme-xs text-gray-600 dark:bg-white/[0.03] dark:text-gray-400">
          Removido de <span className="font-mono">{shown.table}</span>: id
          antigo <span className="font-mono">id_{shown.processo_id}</span>,
          número {shown.numero_inpi || "—"}, código {shown.codigo || "—"}
          {shown.rotulo ? ` — ${shown.rotulo}` : ""}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <div className="mt-5">
          <Label htmlFor="processo-atual">
            Processo atual (id ou número do INPI)
          </Label>
          <Input
            id="processo-atual"
            value={processo}
            onChange={(e) => setProcesso(e.target.value)}
            placeholder="id_62024 ou o número do INPI"
            autoComplete="off"
            disabled={submitting}
          />
        </div>

        {error && (
          <div className="mt-5">
            <Alert
              variant="error"
              title="Não foi possível restaurar o processo"
              message={error}
            />
          </div>
        )}

        <div className="flex items-center gap-3 mt-8 lg:justify-end">
          <Button size="sm" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="sm" type="submit" disabled={submitting || !informado}>
            {submitting ? "Restaurando..." : "Restaurar"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
