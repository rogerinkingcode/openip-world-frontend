"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { useUser } from "@/context/UserContext";
import { InfoIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { reais } from "@/lib/dinheiro";
import type { MinhaConta, TipoDeUso } from "@/lib/types";

const CARD_CLASS =
  "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] md:p-6";

// O uso muda a cada requisição; o painel acompanha sem recarregar a página.
const ATUALIZA_A_CADA_MS = 15_000;

const TIPOS: { id: TipoDeUso; nome: string; descricao: string }[] = [
  { id: "api", nome: "API", descricao: "tokens da API" },
  { id: "mcp", nome: "MCP", descricao: "credenciais do MCP" },
];

function Cartao({ titulo, children, rodape }: { titulo: string; children: ReactNode; rodape?: ReactNode }) {
  return (
    <div className={`${CARD_CLASS} flex flex-col`}>
      <span className="text-sm text-gray-500 dark:text-gray-400">{titulo}</span>
      <div className="mt-3 flex-1">{children}</div>
      {rodape && <div className="mt-4 text-theme-xs text-gray-500 dark:text-gray-400">{rodape}</div>}
    </div>
  );
}

function Numero({ children, unidade }: { children: ReactNode; unidade?: string }) {
  return (
    <p className="text-title-sm font-bold text-gray-800 dark:text-white/90">
      {children}
      {unidade && <span className="ml-1.5 text-sm font-normal text-gray-500 dark:text-gray-400">{unidade}</span>}
    </p>
  );
}

export default function DashboardView() {
  const { user } = useUser();
  const [conta, setConta] = useState<MinhaConta | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoDeUso>("api");

  const carrega = useCallback(async () => {
    try {
      const body = await (await backendFetch("/minha-conta")).json();
      if (body?.status !== 200) {
        setErro(body?.message ?? "Não foi possível carregar o dashboard.");
        return;
      }
      setConta(body.conta as MinhaConta);
      setErro(null);
    } catch {
      setErro("Erro de conexão com o servidor.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial vinda da API
    void carrega();
    const timer = setInterval(() => {
      // Aba escondida não precisa de número novo; volta a atualizar quando reaparece.
      if (document.visibilityState === "visible") void carrega();
    }, ATUALIZA_A_CADA_MS);
    return () => clearInterval(timer);
  }, [carrega]);

  if (!conta) {
    return erro ? <Alert variant="error" title="Não foi possível carregar o dashboard" message={erro} /> : <DashboardSkeleton />;
  }

  const limite = conta.plano.requisicoesPorMinuto;
  const uso = conta.uso?.[tipo] ?? null;
  const usoNoMinutoDaConta = conta.uso ? conta.uso.api.minuto + conta.uso.mcp.minuto : null;
  const percentual = uso ? Math.min(100, Math.round((uso.minuto / limite) * 100)) : 0;
  const tipoAtual = TIPOS.find((t) => t.id === tipo)!;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-gray-800 dark:text-white/90">
          Olá{user ? `, ${user.firstName}` : ""}
        </h2>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Seu plano, a situação do pagamento e o uso da conta.</p>
      </div>

      {conta.isento && (
        <Alert
          variant="info"
          title="Conta de administrador"
          message="Administradores não pagam nem são limitados pelo plano. Os números abaixo mostram o plano cadastrado e o uso real da conta."
        />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Cartao
          titulo="Plano atual"
          rodape={conta.plano.precoCentavos > 0 ? `${reais(conta.plano.precoCentavos)} por mês` : undefined}
        >
          <Numero>{conta.plano.nome}</Numero>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{conta.plano.servico}</p>
        </Cartao>

        <Cartao
          titulo="Situação do pagamento"
          rodape={
            <Link href="/pagamento" className="font-medium text-brand-500 hover:text-brand-600">
              {conta.acesso.ativo ? "Renovar ou trocar de plano" : "Contratar plano"} →
            </Link>
          }
        >
          {conta.isento ? (
            <Badge color="info">Isento</Badge>
          ) : conta.acesso.ativo && conta.acesso.validaAte ? (
            <>
              <Badge color="success">Ativo</Badge>
              <p className="mt-2 text-sm text-gray-800 dark:text-white/90">
                Válido até{" "}
                <span className="font-semibold">{new Date(conta.acesso.validaAte).toLocaleDateString("pt-BR")}</span>
                {conta.acesso.origem === "cortesia" ? " (cortesia)" : conta.acesso.periodicidade ? ` (${conta.acesso.periodicidade})` : ""}
              </p>
            </>
          ) : (
            <>
              <Badge color="warning">Pagamento pendente</Badge>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                A API e o MCP estão bloqueados até a contratação de um plano.
              </p>
            </>
          )}
        </Cartao>
      </div>

      <div className={CARD_CLASS}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Limites e uso</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Atualizado a cada 15 segundos.</p>
          </div>
          <div role="radiogroup" aria-label="Origem do uso" className="inline-flex rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
            {TIPOS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={t.id === tipo}
                onClick={() => setTipo(t.id)}
                className={`rounded-md px-4 py-2 text-sm font-medium transition ${
                  t.id === tipo
                    ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                    : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                }`}
              >
                {t.nome}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex gap-2 rounded-lg bg-blue-light-50 p-3 text-theme-sm text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-400">
          <InfoIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            O limite é <strong>por conta</strong>: vale para a API e o MCP somados, com todos os tokens e credenciais
            juntos. Por isso o limite é o mesmo nas duas opções; o que muda é o uso de cada uma.
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <Cartao titulo="Limite por minuto" rodape="Da conta, API e MCP somados.">
            <Numero unidade="requisições">{limite.toLocaleString("pt-BR")}</Numero>
          </Cartao>

          <Cartao
            titulo={`Uso neste minuto · ${tipoAtual.nome}`}
            rodape={
              usoNoMinutoDaConta !== null
                ? `A conta inteira usou ${usoNoMinutoDaConta.toLocaleString("pt-BR")} de ${limite.toLocaleString("pt-BR")}. O minuto zera em ${conta.minutoReiniciaEm} s.`
                : undefined
            }
          >
            {uso ? (
              <>
                <Numero unidade={`de ${limite.toLocaleString("pt-BR")}`}>{uso.minuto.toLocaleString("pt-BR")}</Numero>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${
                      percentual >= 90 ? "bg-error-500" : percentual >= 70 ? "bg-warning-500" : "bg-brand-500"
                    }`}
                    style={{ width: `${percentual}%` }}
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">Indisponível no momento.</p>
            )}
          </Cartao>

          <Cartao titulo={`Requisições hoje · ${tipoAtual.nome}`} rodape={`Feitas com ${tipoAtual.descricao}, no horário de Brasília.`}>
            {uso ? (
              <Numero>{uso.hoje.toLocaleString("pt-BR")}</Numero>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">Indisponível no momento.</p>
            )}
          </Cartao>
        </div>
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Carregando dashboard" className="space-y-6">
      <div>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="mt-2 h-4 w-72" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}
