"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { useToast } from "@/context/ToastContext";
import { PlusIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { corDaBandeira, nomeDaBandeira } from "@/lib/cartao";
import { reais } from "@/lib/dinheiro";
import type { CartaoSalvo, Catalogo, MinhaConta, PagamentoFeito } from "@/lib/types";
import AdicionarCartaoDialog from "./adicionar-cartao-dialog";

const CARD_CLASS =
  "overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]";
const SECAO_CORPO = "border-t border-gray-100 p-5 dark:border-gray-800 sm:p-6";

function data(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function CabecalhoDoCard({ titulo, descricao, acao }: { titulo: string; descricao: string; acao?: ReactNode }) {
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

interface Dados {
  conta: MinhaConta;
  catalogo: Catalogo;
  cartoes: CartaoSalvo[];
  historico: PagamentoFeito[];
}

async function lerJson(path: string) {
  const body = await (await backendFetch(path)).json();
  if (body?.status !== 200) throw new Error(body?.message ?? "Falha ao carregar.");
  return body;
}

export default function PagamentoView() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carrega = useCallback(async () => {
    try {
      const [conta, catalogo, cartoes, historico] = await Promise.all([
        lerJson("/minha-conta"),
        lerJson("/pagamento/catalogo"),
        lerJson("/pagamento/cartoes"),
        lerJson("/pagamento/historico"),
      ]);
      setDados({
        conta: conta.conta,
        catalogo: { servicos: catalogo.servicos, periodicidades: catalogo.periodicidades },
        cartoes: cartoes.items,
        historico: historico.items,
      });
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Erro de conexão com o servidor.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial vinda da API
    void carrega();
  }, [carrega]);

  if (!dados) {
    return erro ? (
      <Alert variant="error" title="Não foi possível carregar o pagamento" message={erro} />
    ) : (
      <PagamentoSkeleton />
    );
  }

  return (
    <div className="space-y-6">
      <Situacao conta={dados.conta} />
      <Contratar dados={dados} onMudou={carrega} />
      <FormasDePagamento cartoes={dados.cartoes} onMudou={carrega} />
      <Historico itens={dados.historico} />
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

// ------------------------------------------------------------------ situação

function Situacao({ conta }: { conta: MinhaConta }) {
  if (conta.isento) {
    return (
      <Alert
        variant="info"
        title="Conta de administrador"
        message="Administradores não pagam nem são limitados pelo plano. A página funciona normalmente para testar a compra."
      />
    );
  }
  if (conta.acesso.ativo && conta.acesso.validaAte) {
    const origem = conta.acesso.origem === "cortesia" ? " (cortesia)" : conta.acesso.periodicidade ? ` (${conta.acesso.periodicidade})` : "";
    return (
      <Alert
        variant="success"
        title={`Plano ${conta.plano.nome} ativo até ${data(conta.acesso.validaAte)}${origem}`}
        message="Para continuar sem interrupção, renove antes dessa data: comprar o mesmo plano soma o tempo novo ao que falta."
      />
    );
  }
  return (
    <Alert
      variant="warning"
      title="Pagamento pendente"
      message="Sua conta não tem um plano ativo, então a API e o MCP estão bloqueados. Contrate um plano abaixo para liberar o acesso na hora."
    />
  );
}

// ------------------------------------------------------------------ contratar

function novaChave() {
  return crypto.randomUUID();
}

function Contratar({ dados, onMudou }: { dados: Dados; onMudou: () => Promise<void> }) {
  const toast = useToast();
  const { catalogo, cartoes, conta } = dados;
  const [servicoId, setServicoId] = useState("");
  const [planoId, setPlanoId] = useState("");
  const [periodicidadeId, setPeriodicidadeId] = useState(catalogo.periodicidades[0]?.id ?? "");
  const [cartaoId, setCartaoId] = useState(cartoes[0]?.id ?? "");
  const [comprando, setComprando] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [chaveDoDialogo, setChaveDoDialogo] = useState(0);
  // Uma chave por tentativa de compra: reenviar a mesma (rede que falhou no
  // meio, duplo clique) não cobra duas vezes. Muda quando a escolha muda.
  const idempotencia = useRef(novaChave());

  const servico = catalogo.servicos.find((s) => s.id === servicoId) ?? null;
  const plano = servico?.planos.find((p) => p.id === planoId) ?? null;
  // Se o admin desligou a periodicidade escolhida, cai na primeira à venda.
  const periodicidade = catalogo.periodicidades.find((p) => p.id === periodicidadeId) ?? catalogo.periodicidades[0] ?? null;
  const preco = plano?.precos.find((p) => p.periodicidadeId === periodicidade?.id) ?? null;
  const cartao = cartoes.find((c) => c.id === cartaoId) ?? null;

  // A lista de cartões muda depois de adicionar/remover: mantém a escolha válida.
  const cartaoValido = cartao ?? cartoes[0] ?? null;

  useEffect(() => {
    idempotencia.current = novaChave();
  }, [servicoId, planoId, periodicidadeId, cartaoId]);

  function avisoDaTroca() {
    if (!plano || conta.isento || !conta.acesso.ativo || !conta.acesso.validaAte) return null;
    if (plano.id === conta.plano.id) {
      return `Você já tem este plano até ${data(conta.acesso.validaAte)}. O tempo comprado agora é somado ao que falta, e a cota do mês segue o ciclo atual.`;
    }
    const troca = `Seu plano atual (${conta.plano.nome}) vale até ${data(conta.acesso.validaAte)}. O plano novo o substitui na hora: a validade e a cota do mês contam a partir de hoje.`;
    // O crédito só existe na troca para um plano maior (a API decide e manda o valor).
    return preco && preco.creditoCentavos > 0
      ? `${troca} O que você ainda não usou do plano atual virou ${reais(preco.creditoCentavos)} de crédito nesta compra.`
      : `${troca} O tempo que falta no plano atual não é aproveitado.`;
  }
  const aviso = avisoDaTroca();

  async function comprar() {
    if (!plano || !periodicidade || !preco || !cartaoValido) return;
    setComprando(true);
    try {
      const res = await backendFetch("/pagamento/contratar", {
        method: "POST",
        body: JSON.stringify({
          planoId: plano.id,
          periodicidadeId: periodicidade.id,
          cartaoId: cartaoValido.id,
          valorCentavos: preco.valorCentavos,
          idempotencia: idempotencia.current,
        }),
      });
      const body = await res.json();
      if (body?.status === 200) {
        toast.success(`Plano ${plano.nome} contratado. Válido até ${data(body.validaAte)}.`);
        idempotencia.current = novaChave();
        setServicoId("");
        setPlanoId("");
        await onMudou();
      } else if (body?.error === "price_changed") {
        toast.warning("O preço mudou desde que a página abriu. Confira o novo valor e confirme de novo.");
        idempotencia.current = novaChave();
        await onMudou();
      } else {
        // Recusado: a próxima tentativa é outra cobrança.
        if (body?.error === "payment_declined") idempotencia.current = novaChave();
        toast.error(body?.message ?? "Não foi possível concluir a compra.");
      }
    } catch {
      // Sem resposta, a mesma chave fica: tentar de novo não cobra duas vezes.
      toast.error("Erro de conexão com o servidor. Tente de novo.");
    } finally {
      setComprando(false);
    }
  }

  const desconto = periodicidade?.descontoPercentual ?? 0;

  return (
    <div className={CARD_CLASS}>
      <CabecalhoDoCard
        titulo="Contratar plano"
        descricao="Pagamento pré-pago no cartão de crédito. O acesso é liberado assim que o pagamento é aprovado."
      />
      <div className={SECAO_CORPO}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <div className="max-w-md">
              <Label htmlFor="contratar-servico">Serviço</Label>
              <Select
                id="contratar-servico"
                value={servicoId}
                onChange={(e) => {
                  setServicoId(e.target.value);
                  setPlanoId("");
                }}
                options={[
                  { value: "", label: "Selecione o serviço" },
                  ...catalogo.servicos.map((s) => ({ value: s.id, label: s.nome })),
                ]}
              />
            </div>

            {servico && (
              <fieldset>
                <legend className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Plano</legend>
                {servico.planos.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">Nenhum plano à venda para este serviço.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {servico.planos.map((p) => {
                      const valor = p.precos.find((x) => x.periodicidadeId === periodicidade?.id);
                      const escolhido = p.id === planoId;
                      return (
                        <label
                          key={p.id}
                          className={`relative flex cursor-pointer flex-col rounded-xl border p-4 transition ${
                            escolhido
                              ? "border-brand-500 bg-brand-50/60 ring-3 ring-brand-500/10 dark:bg-brand-500/10"
                              : "border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700"
                          }`}
                        >
                          <input
                            type="radio"
                            name="contratar-plano"
                            value={p.id}
                            checked={escolhido}
                            onChange={() => setPlanoId(p.id)}
                            className="sr-only"
                          />
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-base font-semibold text-gray-800 dark:text-white/90">{p.nome}</span>
                            {p.id === conta.plano.id && conta.acesso.ativo && !conta.isento && (
                              <Badge size="sm" color="success">Atual</Badge>
                            )}
                          </span>
                          <span className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
                            {p.requisicoesPorMes.toLocaleString("pt-BR")} requisições por mês ·{" "}
                            {p.requisicoesPorMinuto.toLocaleString("pt-BR")} por minuto
                          </span>
                          <span className="mt-3 text-lg font-semibold text-gray-800 dark:text-white/90">
                            {reais(p.precoCentavos)}
                            <span className="text-theme-xs font-normal text-gray-500 dark:text-gray-400"> /mês</span>
                          </span>
                          {valor && periodicidade && (periodicidade.meses > 1 || desconto > 0) && (
                            <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                              {reais(valor.valorCentavos + valor.creditoCentavos)} no plano{" "}
                              {periodicidade.nome.toLowerCase()}
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            )}

            {plano && (
              <fieldset>
                <legend className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Periodicidade</legend>
                <div className="inline-flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-900">
                  {catalogo.periodicidades.map((p) => (
                    <label
                      key={p.id}
                      className={`cursor-pointer rounded-md px-3 py-2 text-sm font-medium transition ${
                        p.id === periodicidade?.id
                          ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white"
                          : "text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                      }`}
                    >
                      <input
                        type="radio"
                        name="contratar-periodicidade"
                        value={p.id}
                        checked={p.id === periodicidade?.id}
                        onChange={() => setPeriodicidadeId(p.id)}
                        className="sr-only"
                      />
                      {p.nome}
                      {p.descontoPercentual > 0 && (
                        <span className="ml-1.5 text-theme-xs font-semibold text-success-600 dark:text-success-500">
                          −{p.descontoPercentual}%
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            {plano && (
              <div className="max-w-md">
                <Label htmlFor="contratar-cartao">Cartão de crédito</Label>
                {cartoes.length > 0 ? (
                  <div className="flex gap-3">
                    <Select
                      id="contratar-cartao"
                      className="flex-1"
                      value={cartaoValido?.id ?? ""}
                      onChange={(e) => setCartaoId(e.target.value)}
                      options={cartoes.map((c) => ({
                        value: c.id,
                        label: `${nomeDaBandeira(c.bandeira)} •••• ${c.ultimos4}`,
                      }))}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => {
                        setChaveDoDialogo((k) => k + 1);
                        setAdicionando(true);
                      }}
                    >
                      Novo
                    </Button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    startIcon={<PlusIcon />}
                    onClick={() => {
                      setChaveDoDialogo((k) => k + 1);
                      setAdicionando(true);
                    }}
                  >
                    Adicionar cartão
                  </Button>
                )}
              </div>
            )}
          </div>

          <Resumo
            plano={plano?.nome ?? null}
            servico={servico?.nome ?? null}
            periodicidade={periodicidade}
            preco={plano ? preco : null}
            aviso={aviso}
            podeComprar={Boolean(plano && preco && cartaoValido)}
            semCartao={Boolean(plano) && !cartaoValido}
            comprando={comprando}
            onComprar={comprar}
          />
        </div>
      </div>

      <AdicionarCartaoDialog
        key={chaveDoDialogo}
        open={adicionando}
        onClose={() => setAdicionando(false)}
        onSaved={async (novo) => {
          await onMudou();
          setCartaoId(novo.id);
        }}
      />
    </div>
  );
}

function LinhaDoResumo({ rotulo, children, forte = false }: { rotulo: string; children: ReactNode; forte?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className={forte ? "text-sm font-semibold text-gray-800 dark:text-white/90" : "text-sm text-gray-500 dark:text-gray-400"}>
        {rotulo}
      </span>
      <span className={forte ? "text-xl font-semibold text-gray-800 dark:text-white/90" : "text-sm text-gray-800 dark:text-white/90"}>
        {children}
      </span>
    </div>
  );
}

function Resumo({
  plano,
  servico,
  periodicidade,
  preco,
  aviso,
  podeComprar,
  semCartao,
  comprando,
  onComprar,
}: {
  plano: string | null;
  servico: string | null;
  periodicidade: Catalogo["periodicidades"][number] | null;
  preco: { valorCentavos: number; creditoCentavos: number; semDescontoCentavos: number } | null;
  aviso: string | null;
  podeComprar: boolean;
  semCartao: boolean;
  comprando: boolean;
  onComprar: () => void;
}) {
  return (
    <aside className="h-fit rounded-xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-white/[0.02]">
      <h4 className="text-base font-semibold text-gray-800 dark:text-white/90">Resumo</h4>
      {plano && periodicidade && preco ? (
        <div className="mt-4 space-y-3">
          <LinhaDoResumo rotulo="Serviço">{servico}</LinhaDoResumo>
          <LinhaDoResumo rotulo="Plano">{plano}</LinhaDoResumo>
          <LinhaDoResumo rotulo="Periodicidade">
            {periodicidade.nome} ({periodicidade.meses} {periodicidade.meses === 1 ? "mês" : "meses"})
          </LinhaDoResumo>
          {periodicidade.descontoPercentual > 0 && (
            <>
              <LinhaDoResumo rotulo="Subtotal">{reais(preco.semDescontoCentavos)}</LinhaDoResumo>
              <LinhaDoResumo rotulo={`Desconto (${periodicidade.descontoPercentual}%)`}>
                <span className="text-success-600 dark:text-success-500">
                  −{reais(preco.semDescontoCentavos - preco.valorCentavos - preco.creditoCentavos)}
                </span>
              </LinhaDoResumo>
            </>
          )}
          {preco.creditoCentavos > 0 && (
            <LinhaDoResumo rotulo="Crédito do plano atual">
              <span className="text-success-600 dark:text-success-500">−{reais(preco.creditoCentavos)}</span>
            </LinhaDoResumo>
          )}
          <div className="border-t border-gray-200 pt-3 dark:border-gray-800">
            <LinhaDoResumo rotulo="Total" forte>
              {reais(preco.valorCentavos)}
            </LinhaDoResumo>
          </div>
          {aviso && <p className="text-theme-xs text-gray-500 dark:text-gray-400">{aviso}</p>}
          {semCartao && (
            <p className="text-theme-xs text-warning-600 dark:text-orange-400">Adicione um cartão para finalizar.</p>
          )}
          <Button className="w-full" onClick={onComprar} disabled={!podeComprar || comprando}>
            {comprando ? "Processando..." : `Finalizar compra · ${reais(preco.valorCentavos)}`}
          </Button>
          <p className="text-center text-theme-xs text-gray-400 dark:text-gray-500">
            Cobrança única, sem renovação automática.
          </p>
        </div>
      ) : (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
          Escolha o serviço e o plano para ver o valor.
        </p>
      )}
    </aside>
  );
}

// ------------------------------------------------------------------ cartões

function MiniCartao({ cartao, children }: { cartao: CartaoSalvo; children?: ReactNode }) {
  return (
    <div className={`relative aspect-[1.586] overflow-hidden rounded-xl bg-gradient-to-br p-4 text-white shadow-theme-md ${corDaBandeira(cartao.bandeira)}`}>
      <div className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-white/10" />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <span className="text-sm font-bold italic">{nomeDaBandeira(cartao.bandeira)}</span>
          {children}
        </div>
        <span className="font-mono text-base tracking-widest">•••• {cartao.ultimos4}</span>
        <div className="flex items-end justify-between gap-2 text-theme-xs">
          <span className="truncate uppercase">{cartao.nomeImpresso}</span>
          <span className="shrink-0 font-mono">
            {String(cartao.mesValidade).padStart(2, "0")}/{String(cartao.anoValidade).slice(-2)}
          </span>
        </div>
      </div>
    </div>
  );
}

function FormasDePagamento({ cartoes, onMudou }: { cartoes: CartaoSalvo[]; onMudou: () => Promise<void> }) {
  const toast = useToast();
  const [adicionando, setAdicionando] = useState(false);
  const [chaveDoDialogo, setChaveDoDialogo] = useState(0);
  const [removendo, setRemovendo] = useState<CartaoSalvo | null>(null);
  const [mostrado, setMostrado] = useState<CartaoSalvo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Mantém o texto durante a animação de saída do modal.
  if (removendo && removendo !== mostrado) setMostrado(removendo);

  async function remover() {
    if (!mostrado) return;
    setOcupado(true);
    try {
      const body = await (await backendFetch(`/pagamento/cartoes/${mostrado.id}`, { method: "DELETE" })).json();
      if (body?.status === 200) {
        toast.success("Cartão removido.");
        setRemovendo(null);
        await onMudou();
      } else {
        toast.error(body?.message ?? "Não foi possível remover o cartão.");
      }
    } catch {
      toast.error("Erro de conexão com o servidor.");
    } finally {
      setOcupado(false);
    }
  }

  const abrir = () => {
    setChaveDoDialogo((k) => k + 1);
    setAdicionando(true);
  };

  return (
    <div className={CARD_CLASS}>
      <CabecalhoDoCard
        titulo="Formas de pagamento"
        descricao="Cartões de crédito salvos. Guardamos só a bandeira, o final e a validade."
      />
      <div className={`${SECAO_CORPO} grid gap-4 sm:grid-cols-2 xl:grid-cols-4`}>
        {cartoes.map((cartao) => (
          <MiniCartao key={cartao.id} cartao={cartao}>
            <button
              type="button"
              onClick={() => setRemovendo(cartao)}
              className="rounded-md bg-white/15 px-2 py-1 text-theme-xs font-medium backdrop-blur transition hover:bg-white/30"
            >
              Remover
            </button>
          </MiniCartao>
        ))}
        <button
          type="button"
          onClick={abrir}
          className="flex aspect-[1.586] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-300 text-sm font-medium text-gray-500 transition hover:border-brand-400 hover:text-brand-500 dark:border-gray-700 dark:text-gray-400"
        >
          <PlusIcon />
          Adicionar cartão
        </button>
      </div>

      <AdicionarCartaoDialog key={chaveDoDialogo} open={adicionando} onClose={() => setAdicionando(false)} onSaved={onMudou} />

      <Modal isOpen={removendo !== null} onClose={() => setRemovendo(null)} className="max-w-[480px]">
        <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">Remover cartão</h4>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          O cartão {mostrado ? `${nomeDaBandeira(mostrado.bandeira)} •••• ${mostrado.ultimos4}` : ""} deixa de
          aparecer para pagamento. Os pagamentos já feitos com ele continuam no histórico.
        </p>
        <div className="mt-8 flex items-center gap-3 lg:justify-end">
          <Button size="sm" variant="outline" onClick={() => setRemovendo(null)}>
            Cancelar
          </Button>
          <Button size="sm" variant="danger" onClick={remover} disabled={ocupado}>
            {ocupado ? "Removendo..." : "Remover cartão"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

// ------------------------------------------------------------------ histórico

const STATUS: Record<PagamentoFeito["status"], { texto: string; cor: "success" | "error" | "warning" }> = {
  aprovado: { texto: "Aprovado", cor: "success" },
  recusado: { texto: "Recusado", cor: "error" },
  pendente: { texto: "Processando", cor: "warning" },
};

function Historico({ itens }: { itens: PagamentoFeito[] }) {
  return (
    <div className={CARD_CLASS}>
      <CabecalhoDoCard titulo="Histórico de pagamentos" descricao="Os últimos 50 pagamentos da conta." />
      {itens.length === 0 ? (
        <div className={`${SECAO_CORPO} text-center`}>
          <p className="text-sm text-gray-500 dark:text-gray-400">Nenhum pagamento ainda.</p>
          <p className="mt-1 text-theme-xs text-gray-400 dark:text-gray-500">
            Dúvidas sobre o plano? Veja a <Link href="/api-docs" className="text-brand-500 hover:underline">documentação da API</Link>.
          </p>
        </div>
      ) : (
        <div className="max-w-full overflow-x-auto border-t border-gray-100 dark:border-gray-800">
          <table className="min-w-full text-left">
            <thead>
              <tr className="border-b border-gray-100 dark:border-gray-800">
                {["Data", "Plano", "Periodicidade", "Cartão", "Valor", "Situação", "Válido até"].map((coluna) => (
                  <th key={coluna} className="px-5 py-3 text-theme-xs font-medium text-gray-500 dark:text-gray-400 sm:px-6">
                    {coluna}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {itens.map((item) => (
                <tr key={item.id}>
                  <td className="px-5 py-3 text-theme-sm text-gray-500 dark:text-gray-400 sm:px-6">{data(item.createdAt)}</td>
                  <td className="px-5 py-3 text-theme-sm text-gray-800 dark:text-white/90 sm:px-6">{item.plano.nome}</td>
                  <td className="px-5 py-3 text-theme-sm text-gray-500 dark:text-gray-400 sm:px-6">
                    {item.periodicidade.nome}
                    {item.descontoPercentual > 0 ? ` (−${item.descontoPercentual}%)` : ""}
                  </td>
                  <td className="px-5 py-3 text-theme-sm text-gray-500 dark:text-gray-400 sm:px-6">
                    {nomeDaBandeira(item.cartaoBandeira)} •••• {item.cartaoUltimos4}
                  </td>
                  <td className="px-5 py-3 text-theme-sm font-medium text-gray-800 dark:text-white/90 sm:px-6">
                    {reais(item.valorCentavos)}
                    {item.creditoCentavos > 0 && (
                      <span className="block text-theme-xs font-normal text-gray-500 dark:text-gray-400">
                        com {reais(item.creditoCentavos)} de crédito
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 sm:px-6">
                    <span title={item.motivoRecusa ?? undefined}>
                      <Badge size="sm" color={STATUS[item.status].cor}>
                        {STATUS[item.status].texto}
                      </Badge>
                    </span>
                  </td>
                  <td className="px-5 py-3 text-theme-sm text-gray-500 dark:text-gray-400 sm:px-6">
                    {item.assinatura ? data(item.assinatura.validaAte) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
