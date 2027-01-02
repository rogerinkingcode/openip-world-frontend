"use client";

import { useEffect, useState, type ReactNode } from "react";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import Badge from "@/components/ui/badge/Badge";
import Button from "@/components/ui/button/Button";
import { useToast } from "@/context/ToastContext";
import { PlusIcon } from "@/icons";
import { nomeDaBandeira } from "@/lib/cartao";
import { dinheiro } from "@/lib/dinheiro";
import { apagaEscolha, guardaEscolha, leEscolha } from "@/lib/escolha";
import type { CartaoSalvo, Catalogo, MinhaConta, Moeda } from "@/lib/types";
import AdicionarCartaoDialog, { type SalvarCartao } from "./adicionar-cartao-dialog";
import { CabecalhoDoCard, CARD_CLASS, data, SECAO_CORPO } from "./comum";

function novaChave() {
  return crypto.randomUUID();
}

export interface Compra {
  planoId: string;
  periodicidadeId: string;
  cartao: CartaoSalvo;
  valorCentavos: number;
  moeda: Moeda;
  idempotencia: string;
}

/** Resposta da API à compra. null: nem foi enviada, e quem chamou já avisou por quê. */
export type RespostaDaCompra = { status: number; error?: string; message?: string; validaAte?: string } | null;

/**
 * Escolha do plano e resumo da compra. Serve à conta logada e ao visitante da página
 * pública, que não tem conta (null) e traz os próprios campos em `pais` e `children`.
 */
export default function Contratar({
  catalogo,
  cartoes,
  conta,
  pais,
  children,
  salvarCartao,
  comprar,
  onMudou,
}: {
  catalogo: Catalogo;
  cartoes: CartaoSalvo[];
  conta: MinhaConta | null;
  pais?: ReactNode;
  children?: ReactNode;
  salvarCartao?: SalvarCartao;
  comprar: (compra: Compra) => Promise<RespostaDaCompra>;
  onMudou: () => void | Promise<void>;
}) {
  const toast = useToast();
  const { moeda } = catalogo;
  const valorEm = (centavos: number) => dinheiro(centavos, moeda);
  // O que foi escolhido como visitante, se a pessoa acabou de entrar.
  const [inicial] = useState(leEscolha);
  const [servicoId, setServicoId] = useState(inicial.servicoId ?? "");
  const [planoId, setPlanoId] = useState(inicial.planoId ?? "");
  const [periodicidadeId, setPeriodicidadeId] = useState(inicial.periodicidadeId ?? catalogo.periodicidades[0]?.id ?? "");
  const [cartaoId, setCartaoId] = useState(cartoes[0]?.id ?? "");
  const [comprando, setComprando] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [chaveDoDialogo, setChaveDoDialogo] = useState(0);
  // Uma chave por tentativa de compra: reenviar a mesma (rede que falhou no
  // meio, duplo clique) não cobra duas vezes. Muda quando a escolha muda.
  const [idempotencia, setIdempotencia] = useState(() => inicial.idempotencia ?? novaChave());
  const novaTentativa = () => setIdempotencia(novaChave());

  const servico = catalogo.servicos.find((s) => s.id === servicoId) ?? null;
  const plano = servico?.planos.find((p) => p.id === planoId) ?? null;
  // Se o admin desligou a periodicidade escolhida, cai na primeira à venda.
  const periodicidade = catalogo.periodicidades.find((p) => p.id === periodicidadeId) ?? catalogo.periodicidades[0] ?? null;
  const preco = plano?.precos.find((p) => p.periodicidadeId === periodicidade?.id) ?? null;
  const cartao = cartoes.find((c) => c.id === cartaoId) ?? null;

  // A lista de cartões muda depois de adicionar/remover: mantém a escolha válida.
  const cartaoValido = cartao ?? cartoes[0] ?? null;

  const visitante = conta === null;
  useEffect(() => {
    if (visitante) guardaEscolha({ servicoId, planoId, periodicidadeId });
    else apagaEscolha();
  }, [visitante, servicoId, planoId, periodicidadeId]);

  function avisoDaTroca() {
    if (!plano || !conta || conta.isento || !conta.acesso.ativo || !conta.acesso.validaAte) return null;
    if (conta.acesso.origem === "teste") {
      return `Os dias que faltam do teste (até ${data(conta.acesso.validaAte)}) são somados ao plano, e a cota do mês começa do zero.`;
    }
    if (plano.id === conta.plano.id) {
      return `Você já tem este plano até ${data(conta.acesso.validaAte)}. O tempo comprado agora é somado ao que falta, e a cota do mês segue o ciclo atual.`;
    }
    const troca = `Seu plano atual (${conta.plano.nome}) vale até ${data(conta.acesso.validaAte)}. O plano novo o substitui na hora: a validade e a cota do mês contam a partir de hoje.`;
    // O crédito só existe na troca para um plano maior (a API decide e manda o valor).
    return preco && preco.creditoCentavos > 0
      ? `${troca} O que você ainda não usou do plano atual virou ${valorEm(preco.creditoCentavos)} de crédito nesta compra.`
      : `${troca} O tempo que falta no plano atual não é aproveitado.`;
  }
  const aviso = avisoDaTroca();

  async function finalizar() {
    if (!plano || !periodicidade || !preco || !cartaoValido) return;
    setComprando(true);
    try {
      const body = await comprar({
        planoId: plano.id,
        periodicidadeId: periodicidade.id,
        cartao: cartaoValido,
        valorCentavos: preco.valorCentavos,
        moeda,
        idempotencia,
      });
      if (!body) return;
      if (body.status === 200 && body.validaAte) {
        toast.success(`Plano ${plano.nome} contratado. Válido até ${data(body.validaAte)}.`);
        novaTentativa();
        setServicoId("");
        setPlanoId("");
        await onMudou();
      } else if (body.error === "price_changed") {
        toast.warning("O preço mudou desde que a página abriu. Confira o novo valor e confirme de novo.");
        novaTentativa();
        await onMudou();
      } else {
        // Recusado: a próxima tentativa é outra cobrança.
        if (body.error === "payment_declined") novaTentativa();
        toast.error(body.message ?? "Não foi possível concluir a compra.");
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
    // Sem o overflow-hidden dos outros cartões: a lista de países passa da borda.
    <div className={CARD_CLASS.replace("overflow-hidden ", "")}>
      <CabecalhoDoCard
        titulo="Contratar plano"
        descricao="Pagamento pré-pago no cartão de crédito. O acesso é liberado assim que o pagamento é aprovado."
      />
      <div className={SECAO_CORPO}>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            {pais && <div className="max-w-md">{pais}</div>}
            <div className="max-w-md">
              <Label htmlFor="contratar-servico">Serviço</Label>
              <Select
                id="contratar-servico"
                value={servicoId}
                onChange={(e) => {
                  setServicoId(e.target.value);
                  setPlanoId("");
                  novaTentativa();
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
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {moeda === "USD" ? "Nenhum plano à venda fora do Brasil no momento." : "Nenhum plano à venda para este serviço."}
                  </p>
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
                            onChange={() => {
                              setPlanoId(p.id);
                              novaTentativa();
                            }}
                            className="sr-only"
                          />
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-base font-semibold text-gray-800 dark:text-white/90">{p.nome}</span>
                            {conta && p.id === conta.plano.id && conta.acesso.ativo && !conta.isento && (
                              <Badge size="sm" color="success">Atual</Badge>
                            )}
                          </span>
                          <span className="mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
                            {p.requisicoesPorMes.toLocaleString("pt-BR")} requisições por mês ·{" "}
                            {p.requisicoesPorMinuto.toLocaleString("pt-BR")} por minuto
                          </span>
                          <span className="mt-3 text-lg font-semibold text-gray-800 dark:text-white/90">
                            {valorEm(p.precoCentavos)}
                            <span className="text-theme-xs font-normal text-gray-500 dark:text-gray-400"> /mês</span>
                          </span>
                          {valor && periodicidade && (periodicidade.meses > 1 || desconto > 0) && (
                            <span className="text-theme-xs text-gray-500 dark:text-gray-400">
                              {valorEm(valor.valorCentavos + valor.creditoCentavos)} no plano{" "}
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
                        onChange={() => {
                          setPeriodicidadeId(p.id);
                          novaTentativa();
                        }}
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
                      onChange={(e) => {
                        setCartaoId(e.target.value);
                        novaTentativa();
                      }}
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

            {plano && children}
          </div>

          <Resumo
            moeda={moeda}
            plano={plano?.nome ?? null}
            servico={servico?.nome ?? null}
            periodicidade={periodicidade}
            preco={plano ? preco : null}
            aviso={aviso}
            podeComprar={Boolean(plano && preco && cartaoValido)}
            semCartao={Boolean(plano) && !cartaoValido}
            comprando={comprando}
            onComprar={finalizar}
          />
        </div>
      </div>

      <AdicionarCartaoDialog
        key={chaveDoDialogo}
        open={adicionando}
        onClose={() => setAdicionando(false)}
        salvar={salvarCartao}
        onSaved={async (novo) => {
          if (!salvarCartao) await onMudou();
          setCartaoId(novo.id);
          novaTentativa();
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
  moeda,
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
  moeda: Moeda;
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
  const valorEm = (centavos: number) => dinheiro(centavos, moeda);
  return (
    // Acompanha a rolagem: a coluna ao lado pode passar da altura da tela.
    <aside className="h-fit rounded-xl border border-gray-200 bg-gray-50 p-5 dark:border-gray-800 dark:bg-white/[0.02] lg:sticky lg:top-24">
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
              <LinhaDoResumo rotulo="Subtotal">{valorEm(preco.semDescontoCentavos)}</LinhaDoResumo>
              <LinhaDoResumo rotulo={`Desconto (${periodicidade.descontoPercentual}%)`}>
                <span className="text-success-600 dark:text-success-500">
                  −{valorEm(preco.semDescontoCentavos - preco.valorCentavos - preco.creditoCentavos)}
                </span>
              </LinhaDoResumo>
            </>
          )}
          {preco.creditoCentavos > 0 && (
            <LinhaDoResumo rotulo="Crédito do plano atual">
              <span className="text-success-600 dark:text-success-500">−{valorEm(preco.creditoCentavos)}</span>
            </LinhaDoResumo>
          )}
          <div className="border-t border-gray-200 pt-3 dark:border-gray-800">
            <LinhaDoResumo rotulo="Total" forte>
              {valorEm(preco.valorCentavos)}
            </LinhaDoResumo>
          </div>
          {aviso && <p className="text-theme-xs text-gray-500 dark:text-gray-400">{aviso}</p>}
          {semCartao && (
            <p className="text-theme-xs text-warning-600 dark:text-orange-400">Adicione um cartão para finalizar.</p>
          )}
          <Button className="w-full" onClick={onComprar} disabled={!podeComprar || comprando}>
            {comprando ? "Processando..." : `Finalizar compra · ${valorEm(preco.valorCentavos)}`}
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
