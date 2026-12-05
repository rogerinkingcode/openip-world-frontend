import type { UpdateRecord, UpdatesOverview } from "./types";

// As cinco tabelas de controle, na ordem em que viram abas. O rótulo aqui é só
// um fallback: quando o grupo tem registros, o título da aba é o "source" deles.
export const UPDATE_GROUPS: {
  key: keyof UpdatesOverview;
  fallbackLabel: string;
}[] = [
  { key: "marcas_atualizacoes", fallbackLabel: "Marcas" },
  { key: "patentes_atualizacoes", fallbackLabel: "Patentes" },
  {
    key: "programas_computador_atualizacoes",
    fallbackLabel: "Programas de computador",
  },
  {
    key: "contratos_transferencia_tecnologia_atualizacoes",
    fallbackLabel: "Contratos de transferência de tecnologia",
  },
  {
    key: "desenhos_industriais_atualizacoes",
    fallbackLabel: "Desenhos industriais",
  },
];

// O "source" vem do subsistema no formato de chave ("contratos_de_transferência_de_tecnologia").
// Para exibir, troca separadores por espaço e deixa só a primeira letra maiúscula,
// como uma frase: "Contratos de transferência de tecnologia".
export function formatSourceLabel(source: string) {
  const text = source.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// date_update é DATE puro no banco e chega como "2026-08-30T00:00:00.000Z".
// Formatar no fuso local jogaria para o dia anterior no Brasil (UTC-3),
// então lemos a data em UTC.
export function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("pt-BR", { timeZone: "UTC" });
}

// updated_at é timestamp de verdade: aqui o fuso local é o correto.
export function formatDateTime(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// As datas de um candidato chegam como { data_deposito: "2020-02-01" }. Para a
// lista do modal viram "depósito 01/02/2020, concessão 30/11/2022": o nome da
// coluna sem o prefixo, e o dia montado à mão — passar por Date leria a data
// em UTC e, no Brasil, mostraria o dia anterior.
const NOMES_DE_DATA: Record<string, string> = {
  deposito: "depósito",
  publicacao: "publicação",
  concessao: "concessão",
  vigencia: "vigência",
};

export function formatDatasDoProcesso(datas: Record<string, string>): string {
  return Object.entries(datas)
    .map(([coluna, dia]) => {
      const nome = coluna.replace(/^data_/, "");
      const [ano, mes, diaDoMes] = dia.split("-");
      return `${NOMES_DE_DATA[nome] ?? nome.replace(/_/g, " ")} ${diaDoMes}/${mes}/${ano}`;
    })
    .join(", ");
}

// Começo fixo do motivo que a carga grava quando o freio a recusa. É o único
// sinal que separa "retida pelo freio" das outras pendências; o backend usa o
// mesmo texto para decidir se aceita a liberação (help/protecoesDaCarga.ts).
const PREFIXO_FREIO = "Freio da carga:";

// Marca que a API grava no lugar do motivo quando a carga é liberada (mesmo
// texto de help/protecoesDaCarga.ts no backend). Traz a data em ISO.
const PREFIXO_LIBERADA = "Carga liberada em ";
const DEPOIS_DA_DATA = "; aguardando a execução. ";
// Depois deste prazo a marca deixa de valer e a tabela volta a contar como
// retida, com o botão: a carga liberada pode nunca ter gravado o resultado. O
// backend usa o mesmo prazo para aceitar uma nova liberação.
const VALIDADE_DA_LIBERACAO_MS = 6 * 60 * 60 * 1000;

function liberadaEm(detail: string | null | undefined): Date | null {
  if (!detail?.startsWith(PREFIXO_LIBERADA)) return null;

  const data = new Date(detail.slice(PREFIXO_LIBERADA.length).split(";")[0]);
  return Number.isNaN(data.getTime()) ? null : data;
}

function motivoDoFreio(detail: string): string {
  const posicao = detail.indexOf(DEPOIS_DA_DATA);
  return posicao < 0 ? detail : detail.slice(posicao + DEPOIS_DA_DATA.length);
}

// O motivo como a pessoa deve ler: a marca de liberada vem do servidor com a
// data em ISO (para dar para ler de volta), e aqui ela vira data e hora locais.
export function formatStatusDetail(detail: string | null | undefined): string | null {
  if (!detail) return null;

  const quando = liberadaEm(detail);
  if (!quando) return detail;

  return `Carga liberada em ${formatDateTime(quando.toISOString())}, aguardando a execução. ${motivoDoFreio(detail)}`;
}

// Uma tabela cuja carga o freio recusou.
export type CargaRetida = {
  table: string;
  // Publicação do INPI que foi recusada.
  date_update: string;
  motivo: string;
  // Quando a carga foi liberada, se já foi e ainda está no prazo. Com isto
  // preenchido a carga está na fila ou rodando, e não há o que liberar.
  liberadaEm: string | null;
};

// As tabelas retidas pelo freio agora, tiradas do que /list-all-updates já
// devolve: as que esperam liberação e as já liberadas que ainda não rodaram.
// Uma por tabela: a mesma tabela pode ter mais de uma linha de controle, mas a
// liberação é da tabela.
export function cargasRetidasPeloFreio(overview: UpdatesOverview): CargaRetida[] {
  const retidas = new Map<string, CargaRetida>();
  const agora = Date.now();

  for (const { key } of UPDATE_GROUPS) {
    for (const row of overview[key] ?? []) {
      if (row.update_status || !row.status_detail) continue;
      if (retidas.has(row.table)) continue;

      const quando = liberadaEm(row.status_detail);
      if (!quando && !row.status_detail.startsWith(PREFIXO_FREIO)) continue;

      const noPrazo = quando !== null && agora - quando.getTime() < VALIDADE_DA_LIBERACAO_MS;

      retidas.set(row.table, {
        table: row.table,
        date_update: row.date_update,
        motivo: quando ? motivoDoFreio(row.status_detail) : row.status_detail,
        liberadaEm: noPrazo ? quando.toISOString() : null,
      });
    }
  }

  return [...retidas.values()];
}

export type UpdatesSummary = {
  total: number;
  upToDate: number;
  pending: number;
  awaitingDownload: number;
  awaitingDatabase: number;
  lastCheck: string | null;
};

export function summarizeUpdates(rows: UpdateRecord[]): UpdatesSummary {
  const pending = rows.filter((row) => !row.update_status).length;

  // Dentro do que está pendente, separa quem nem baixou ainda de quem já tem o
  // arquivo no servidor e só espera a carga na base — são etapas diferentes e
  // travam por motivos diferentes.
  const awaitingDownload = rows.filter(
    (row) => !row.update_status && !row.download_status,
  ).length;

  // A verificação roda para o grupo inteiro, mas cada linha guarda seu próprio
  // updated_at; mostramos o mais recente como "última verificação" do grupo.
  const lastCheck = rows.reduce<string | null>((latest, row) => {
    if (!row.updated_at) return latest;
    if (!latest || new Date(row.updated_at) > new Date(latest)) {
      return row.updated_at;
    }
    return latest;
  }, null);

  return {
    total: rows.length,
    upToDate: rows.length - pending,
    pending,
    awaitingDownload,
    awaitingDatabase: pending - awaitingDownload,
    lastCheck,
  };
}
