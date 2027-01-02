"use client";

import { useState, type ReactNode } from "react";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/context/ToastContext";
import { PlusIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { corDaBandeira, nomeDaBandeira } from "@/lib/cartao";
import type { CartaoSalvo } from "@/lib/types";
import AdicionarCartaoDialog, { type SalvarCartao } from "./adicionar-cartao-dialog";
import { CabecalhoDoCard, CARD_CLASS, SECAO_CORPO } from "./comum";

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

export type RemoverCartao = (id: string) => Promise<{ status: number; message?: string }>;

const removerDaConta: RemoverCartao = async (id) =>
  (await backendFetch(`/pagamento/cartoes/${id}`, { method: "DELETE" })).json();

// Por padrão mexe nos cartões da conta; a página pública passa os próprios salvar e
// remover, porque o visitante ainda não tem onde guardar.
export default function FormasDePagamento({
  cartoes,
  descricao = "Cartões de crédito salvos. Guardamos só a bandeira, o final e a validade.",
  salvar,
  remover: removerCartao = removerDaConta,
  onMudou,
}: {
  cartoes: CartaoSalvo[];
  descricao?: string;
  salvar?: SalvarCartao;
  remover?: RemoverCartao;
  onMudou: () => void | Promise<void>;
}) {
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
      const body = await removerCartao(mostrado.id);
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
        descricao={descricao}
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

      <AdicionarCartaoDialog key={chaveDoDialogo} open={adicionando} onClose={() => setAdicionando(false)} salvar={salvar} onSaved={onMudou} />

      <Modal isOpen={removendo !== null} onClose={() => setRemovendo(null)} className="max-w-[480px]">
        <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">Remover cartão</h4>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          O cartão {mostrado ? `${nomeDaBandeira(mostrado.bandeira)} •••• ${mostrado.ultimos4}` : ""} deixa de
          aparecer para pagamento.{salvar ? "" : " Os pagamentos já feitos com ele continuam no histórico."}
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
