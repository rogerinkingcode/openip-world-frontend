"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Alert from "@/components/ui/alert/Alert";
import Badge from "@/components/ui/badge/Badge";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import { nomeDaBandeira } from "@/lib/cartao";
import { dinheiro } from "@/lib/dinheiro";
import { nomeDoPais } from "@/lib/paises";
import type { CartaoSalvo, Catalogo, MinhaConta, PagamentoFeito } from "@/lib/types";
import CampoDoPais from "./campo-do-pais";
import { CabecalhoDoCard, CARD_CLASS, data, PagamentoSkeleton, SECAO_CORPO } from "./comum";
import Contratar, { type Compra, type RespostaDaCompra } from "./contratar";
import FormasDePagamento from "./formas-de-pagamento";

interface Dados {
  conta: MinhaConta;
  catalogo: Catalogo & { pais: string; podeTrocarPais: boolean };
  cartoes: CartaoSalvo[];
  historico: PagamentoFeito[];
}

async function lerJson(path: string) {
  const body = await (await backendFetch(path)).json();
  if (body?.status !== 200) throw new Error(body?.message ?? "Falha ao carregar.");
  return body;
}

/** Compra pela conta logada. */
export async function contrata({ cartao, ...compra }: Compra): Promise<RespostaDaCompra> {
  const res = await backendFetch("/pagamento/contratar", {
    method: "POST",
    body: JSON.stringify({ ...compra, cartaoId: cartao.id }),
  });
  return res.json();
}

export default function PagamentoView() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // País escolhido que ainda está sendo gravado.
  const [trocando, setTrocando] = useState<string | null>(null);
  const toast = useToast();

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
        catalogo,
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

  async function trocaPais(pais: string) {
    if (pais === dados?.catalogo.pais) return;
    setTrocando(pais);
    try {
      const body = await (await backendFetch("/pagamento/pais", { method: "PUT", body: JSON.stringify({ pais }) })).json();
      if (body?.status === 409) toast.error("O país não muda depois da primeira compra. Fale com o administrador.");
      else if (body?.status !== 200) toast.error("Não foi possível mudar o país. Tente de novo.");
      // Os preços vêm na moeda do país novo.
      await carrega();
    } catch {
      toast.error("Erro de conexão com o servidor.");
    } finally {
      setTrocando(null);
    }
  }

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
      {dados.catalogo.moeda === "USD" && !dados.catalogo.podeTrocarPais && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Preços em dólar, de acordo com o país da sua conta ({nomeDoPais(dados.catalogo.pais)}).
        </p>
      )}
      <Contratar
        catalogo={dados.catalogo}
        cartoes={dados.cartoes}
        conta={dados.conta}
        comprar={contrata}
        onMudou={carrega}
        pais={
          dados.catalogo.podeTrocarPais && (
            <CampoDoPais
              pais={trocando ?? dados.catalogo.pais}
              onChange={trocaPais}
              disabled={trocando !== null}
              aviso=" Confira antes de pagar: depois da primeira compra, ele não muda mais."
            />
          )
        }
      />
      <FormasDePagamento cartoes={dados.cartoes} onMudou={carrega} />
      <Historico itens={dados.historico} />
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
  if (conta.acesso.ativo && conta.acesso.validaAte && conta.acesso.origem === "teste") {
    return (
      <Alert
        variant="info"
        title={`Período de teste até ${data(conta.acesso.validaAte)}`}
        message="A API e o MCP estão liberados. Contrate um plano para continuar depois dessa data: os dias que faltam do teste são somados ao plano."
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
      title={conta.acesso.testeEncerrado ? "Seu teste terminou" : "Pagamento pendente"}
      message={
        conta.acesso.testeEncerrado
          ? "A API e o MCP estão bloqueados. Contrate um plano abaixo e tudo volta na hora, com os mesmos tokens e credenciais."
          : "Sua conta não tem um plano ativo, então a API e o MCP estão bloqueados. Contrate um plano abaixo para liberar o acesso na hora."
      }
    />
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
                    {dinheiro(item.valorCentavos, item.moeda)}
                    {item.creditoCentavos > 0 && (
                      <span className="block text-theme-xs font-normal text-gray-500 dark:text-gray-400">
                        com {dinheiro(item.creditoCentavos, item.moeda)} de crédito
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
