"use client";

import { useEffect, useState } from "react";
import Alert from "@/components/ui/alert/Alert";
import { Modal } from "@/components/ui/modal";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { backendFetch } from "@/lib/api";
import type { CotaDoCiclo, ManagedUser, UsoDaApi } from "@/lib/types";

const PERIODOS = [7, 15, 30];

const numero = (valor: number) => valor.toLocaleString("pt-BR");

// O dia vem como AAAA-MM-DD, já no fuso de Brasília: montar um Date o deslocaria.
const dia = (texto: string) => texto.split("-").reverse().join("/");

function Cartao({
  rotulo,
  valor,
  detalhe,
  alerta = false,
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  alerta?: boolean;
}) {
  return (
    <div className="rounded-xl border border-gray-200 p-4 dark:border-gray-800">
      <p className="text-theme-xs text-gray-500 dark:text-gray-400">{rotulo}</p>
      <p
        className={`mt-1 text-xl font-semibold ${
          alerta ? "text-error-600 dark:text-error-500" : "text-gray-800 dark:text-white/90"
        }`}
      >
        {valor}
      </p>
      {detalhe && (
        <p className="mt-0.5 text-theme-xs text-gray-400 dark:text-gray-500">{detalhe}</p>
      )}
    </div>
  );
}

// A leitura que o admin precisa fazer: a recusa pede plano maior (bom para o
// negócio) ou é o nosso limite de conexões que está baixo (ajuste nosso)?
function Diagnostico({ dados }: { dados: UsoDaApi }) {
  const { uso, plano } = dados;
  if (!dados.disponivel) {
    return (
      <Alert
        variant="warning"
        title="Registro de uso desligado"
        message="A API está sem o registro de uso em arquivo (API_USO_DIR) neste ambiente, então não há o que mostrar."
      />
    );
  }
  if (uso.requisicoes === 0) {
    return (
      <Alert
        variant="info"
        title="Sem uso no período"
        message="Esta conta não fez nenhuma requisição com token de API ou credencial do MCP nesses dias."
      />
    );
  }

  const avisos = [];
  if (uso.conexoesApertadas) {
    avisos.push(
      <Alert
        key="conexoes"
        variant="error"
        title="Limite de conexões apertado para esta conta"
        message={`${numero(uso.recusadasComFolga)} requisições foram recusadas por conexões simultâneas em minutos em que a conta usava menos da metade das ${numero(plano.requisicoesPorMinuto)} requisições por minuto do plano. O volume cabe no plano: quem barrou foi o limite de ${plano.conexoesSimultaneas} conexões. É ajuste nosso, não caso de plano maior.`}
      />,
    );
  }
  if (uso.tetoDoPlano) {
    const noTeto = uso.recusadasSimultaneas - uso.recusadasComFolga;
    avisos.push(
      <Alert
        key="teto"
        variant="warning"
        title="Conta no teto do plano"
        message={`${numero(uso.recusadasMensal)} requisições recusadas porque a cota do mês acabou, ${numero(uso.recusadasMinuto)} pelo limite por minuto e ${numero(noTeto)} por conexões com o minuto já cheio. O uso passou do que o plano ${plano.nome} oferece: é caso de plano maior.`}
      />,
    );
  }
  if (avisos.length > 0) return <div className="space-y-3">{avisos}</div>;

  // Admin não passa pelos limites: sem recusas, o que há para ver são os picos.
  if (dados.isenta) {
    const acima =
      uso.picoPorMinuto > plano.requisicoesPorMinuto ||
      uso.picoSimultaneas > plano.conexoesSimultaneas;
    return (
      <Alert
        variant={acima ? "warning" : "info"}
        title="Conta de administrador: isenta dos limites"
        message={
          acima
            ? `Nada foi recusado porque admin não é limitado, mas os picos passaram do que o plano ${plano.nome} permite. Um cliente com este uso teria sido recusado.`
            : `Nada é recusado para admin. Os picos ficaram dentro do que o plano ${plano.nome} permite.`
        }
      />
    );
  }
  return (
    <Alert
      variant="success"
      title="Tudo certo"
      message="Nenhuma requisição foi recusada por limite do plano no período."
    />
  );
}

// Quanto da cota do ciclo mensal já foi, e quando ela renova.
function CotaDoMes({ cota }: { cota: CotaDoCiclo }) {
  const percentual =
    cota.usadas === null ? 0 : Math.min(100, Math.round((cota.usadas / cota.limite) * 100));
  return (
    <div className="mt-5 rounded-xl border border-gray-200 p-4 dark:border-gray-800">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">Cota do ciclo mensal</p>
        <p className="text-theme-xs text-gray-400 dark:text-gray-500">
          desde {new Date(cota.cicloInicio).toLocaleDateString("pt-BR")} · renova em{" "}
          {new Date(cota.renovaEm).toLocaleDateString("pt-BR")}
        </p>
      </div>
      <p className="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">
        {cota.usadas === null ? "Indisponível" : numero(cota.usadas)}
        <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
          {" "}
          de {numero(cota.limite)} ({percentual}%)
        </span>
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
        <div
          className={`h-full rounded-full ${
            percentual >= 100 ? "bg-error-500" : percentual >= 80 ? "bg-warning-500" : "bg-brand-500"
          }`}
          style={{ width: `${percentual}%` }}
        />
      </div>
    </div>
  );
}

const TH = "px-3 py-2 text-start text-theme-xs font-medium text-gray-500 dark:text-gray-400";
const TD = "px-3 py-2 text-theme-sm text-gray-700 dark:text-gray-300";
const TD_ALERTA = "px-3 py-2 text-theme-sm font-medium text-error-600 dark:text-error-500";

/**
 * Como a conta usou a API nos últimos dias, lido do registro de uso da API.
 * Serve para o admin conferir se os limites do plano estão servindo.
 */
export default function UsoApiDialog({
  user,
  onClose,
}: {
  user: ManagedUser | null;
  onClose: () => void;
}) {
  const [dias, setDias] = useState(PERIODOS[0]);
  // Guarda o último usuário para o texto não sumir durante a animação de saída.
  const [shown, setShown] = useState<ManagedUser | null>(user);
  if (user && user !== shown) {
    setShown(user);
    setDias(PERIODOS[0]);
  }

  // A chave diz de qual consulta é o resultado: trocando o período ou a conta,
  // o que está na tela vira "carregando" sem um setState dentro do efeito.
  const chave = user ? `${user.id}:${dias}` : null;
  const [resultado, setResultado] = useState<{
    chave: string;
    dados: UsoDaApi | null;
    erro: string | null;
  } | null>(null);

  useEffect(() => {
    if (!chave || !user) return;
    let ativo = true;
    (async () => {
      try {
        const res = await backendFetch(`/users/${user.id}/uso-api?dias=${dias}`);
        const body = await res.json();
        if (!ativo) return;
        if (body?.status === 200) {
          setResultado({ chave, dados: body as UsoDaApi, erro: null });
        } else {
          setResultado({ chave, dados: null, erro: body?.message ?? "Não foi possível carregar o uso." });
        }
      } catch {
        if (ativo) setResultado({ chave, dados: null, erro: "Erro de conexão com o servidor." });
      }
    })();
    return () => {
      ativo = false;
    };
  }, [chave, user, dias]);

  const atual = resultado && resultado.chave === chave ? resultado : null;
  const dados = atual?.dados ?? null;

  return (
    <Modal isOpen={user !== null} onClose={onClose} className="max-w-[860px]">
      <h4 className="mb-1 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Uso da API
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        <span className="font-medium text-gray-800 dark:text-white/90">
          {shown?.firstName} {shown?.lastName}
        </span>
        {dados && (
          <>
            {" "}
            · plano {dados.plano.nome}: {numero(dados.plano.requisicoesPorMinuto)} requisições
            por minuto e {dados.plano.conexoesSimultaneas} conexões simultâneas
          </>
        )}
      </p>

      <div className="mt-5 flex items-center gap-2" role="group" aria-label="Período">
        {PERIODOS.map((periodo) => (
          <button
            key={periodo}
            type="button"
            aria-pressed={periodo === dias}
            onClick={() => setDias(periodo)}
            className={`rounded-lg px-3 py-1.5 text-theme-sm font-medium ${
              periodo === dias
                ? "bg-brand-500 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10"
            }`}
          >
            {periodo} dias
          </button>
        ))}
      </div>

      <div className="mt-5">
        {atual?.erro ? (
          <Alert variant="error" title="Não foi possível carregar" message={atual.erro} />
        ) : !dados ? (
          <div role="status" aria-label="Carregando o uso" className="space-y-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : (
          <>
            <Diagnostico dados={dados} />
            {dados.cota && <CotaDoMes cota={dados.cota} />}

            {dados.disponivel && dados.uso.requisicoes > 0 && (
              <>
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <Cartao rotulo="Requisições" valor={numero(dados.uso.requisicoes)} />
                  <Cartao
                    rotulo="Pico por minuto"
                    valor={numero(dados.uso.picoPorMinuto)}
                    detalhe={`limite do plano: ${numero(dados.plano.requisicoesPorMinuto)}`}
                    alerta={dados.uso.picoPorMinuto > dados.plano.requisicoesPorMinuto}
                  />
                  <Cartao
                    rotulo="Pico de simultâneas"
                    valor={numero(dados.uso.picoSimultaneas)}
                    detalhe={`limite do plano: ${dados.plano.conexoesSimultaneas}`}
                    alerta={dados.uso.picoSimultaneas > dados.plano.conexoesSimultaneas}
                  />
                  <Cartao
                    rotulo="Recusadas por conexões"
                    valor={numero(dados.uso.recusadasSimultaneas)}
                    detalhe={`${numero(dados.uso.recusadasComFolga)} com o plano folgado`}
                    alerta={dados.uso.conexoesApertadas}
                  />
                  <Cartao
                    rotulo="Recusadas pelo plano"
                    valor={numero(dados.uso.recusadasMinuto + dados.uso.recusadasMensal)}
                    detalhe={`${numero(dados.uso.recusadasMinuto)} por minuto · ${numero(dados.uso.recusadasMensal)} pela cota do mês`}
                  />
                  <Cartao
                    rotulo="Erros da API"
                    valor={numero(dados.uso.erros)}
                    detalhe="respostas 5xx"
                    alerta={dados.uso.erros > 0}
                  />
                </div>

                <div className="mt-5 max-h-72 overflow-auto rounded-xl border border-gray-200 custom-scrollbar dark:border-gray-800">
                  <table className="w-full min-w-[740px]">
                    <thead className="sticky top-0 bg-gray-50 dark:bg-gray-800">
                      <tr>
                        <th className={TH}>Dia</th>
                        <th className={TH}>Requisições</th>
                        <th className={TH}>Pico/min</th>
                        <th className={TH}>Pico simultâneas</th>
                        <th className={TH}>Recusadas (conexões)</th>
                        <th className={TH}>Recusadas (minuto)</th>
                        <th className={TH}>Recusadas (cota)</th>
                        <th className={TH}>Erros</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {dados.uso.porDia.map((d) => (
                        <tr key={d.dia}>
                          <td className={TD}>{dia(d.dia)}</td>
                          <td className={TD}>{numero(d.requisicoes)}</td>
                          <td className={d.picoPorMinuto > dados.plano.requisicoesPorMinuto ? TD_ALERTA : TD}>
                            {numero(d.picoPorMinuto)}
                          </td>
                          <td className={d.picoSimultaneas > dados.plano.conexoesSimultaneas ? TD_ALERTA : TD}>
                            {numero(d.picoSimultaneas)}
                          </td>
                          <td className={d.recusadasSimultaneas > 0 ? TD_ALERTA : TD}>
                            {numero(d.recusadasSimultaneas)}
                          </td>
                          <td className={d.recusadasMinuto > 0 ? TD_ALERTA : TD}>
                            {numero(d.recusadasMinuto)}
                          </td>
                          <td className={d.recusadasMensal > 0 ? TD_ALERTA : TD}>
                            {numero(d.recusadasMensal)}
                          </td>
                          <td className={d.erros > 0 ? TD_ALERTA : TD}>{numero(d.erros)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-3 text-theme-xs text-gray-400 dark:text-gray-500">
                  Só o uso por token de API e credencial do MCP; o painel fica de fora. Os
                  limites comparados são os do plano de hoje.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
