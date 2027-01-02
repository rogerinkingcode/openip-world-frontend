"use client";

import { useId, useState } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import {
  formataNumero,
  formataValidade,
  limitesDoNumero,
  somenteDigitos,
  tokenizaCartao,
  validaCartao,
  type CartaoTokenizado,
  type DadosDoCartao,
  type ErrosDoCartao,
} from "@/lib/cartao";
import type { CartaoSalvo } from "@/lib/types";
import CartaoAnimado, { type CampoDoCartao } from "./cartao-animado";

/** Guarda o cartão já tokenizado e responde como a API (POST /pagamento/cartoes). */
export type SalvarCartao = (cartao: CartaoTokenizado) => Promise<{ status: number; message?: string; cartao?: CartaoSalvo }>;

const salvarNaConta: SalvarCartao = async (cartao) =>
  (await backendFetch("/pagamento/cartoes", { method: "POST", body: JSON.stringify(cartao) })).json();

const VAZIO: DadosDoCartao = { numero: "", nome: "", validade: "", cvv: "" };

/**
 * Cadastro de cartão de crédito. Os dados digitados ficam só neste componente:
 * ao salvar, o cartão vira um token (lib/cartao.ts) e só o token e os dados de
 * exibição vão ao backend. O pai monta com uma key nova a cada abertura, então
 * nada do cartão anterior sobra no estado.
 */
export default function AdicionarCartaoDialog({
  open,
  onClose,
  salvar: salvarCartao = salvarNaConta,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  salvar?: SalvarCartao;
  onSaved: (cartao: CartaoSalvo) => void | Promise<void>;
}) {
  // A página monta mais de um destes formulários: sem id próprio, o rótulo focaria o campo do outro.
  const id = useId();
  const toast = useToast();
  const [dados, setDados] = useState<DadosDoCartao>(VAZIO);
  const [foco, setFoco] = useState<CampoDoCartao>(null);
  const [erros, setErros] = useState<ErrosDoCartao>({});
  const [tentou, setTentou] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);

  const { maximo, cvv: tamanhoCvv } = limitesDoNumero(dados.numero);

  function altera(campo: keyof DadosDoCartao, valor: string) {
    const novo = { ...dados, [campo]: valor };
    // Trocar de bandeira pode encurtar o código (Amex tem 4 dígitos, as outras 3).
    novo.cvv = somenteDigitos(novo.cvv).slice(0, limitesDoNumero(novo.numero).cvv);
    setDados(novo);
    // Depois da primeira tentativa, os erros acompanham a digitação.
    if (tentou) setErros(validaCartao(novo));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setTentou(true);
    const encontrados = validaCartao(dados);
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setSalvando(true);
    setErroGeral(null);
    try {
      const body = await salvarCartao(await tokenizaCartao(dados));
      if (body.status === 200 && body.cartao) {
        toast.success("Cartão adicionado.");
        onClose();
        await onSaved(body.cartao);
      } else {
        setErroGeral(body.message ?? "Não foi possível adicionar o cartão.");
      }
    } catch {
      setErroGeral("Erro de conexão com o servidor.");
    } finally {
      setSalvando(false);
    }
  }

  const sairDoCampo = () => setFoco(null);

  return (
    <Modal isOpen={open} onClose={onClose} folha closeOnBackdrop={!salvando}>
      <div className="mx-auto max-w-5xl">
        <h4 className="mb-1 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
          Adicionar cartão de crédito
        </h4>
        <p className="mb-6 pr-12 text-sm text-gray-500 dark:text-gray-400">
          Aceitamos somente cartão de crédito. O número e o código de segurança
          não ficam guardados no OpenIP World.
        </p>

        {/* Lado a lado em telas maiores; no celular, o cartão em cima dos campos. */}
        <div className="grid items-center gap-8 md:grid-cols-2 lg:gap-16">
          <CartaoAnimado {...dados} foco={foco} />

          <form onSubmit={salvar} noValidate className="min-w-0 space-y-4">
            <div>
              <Label htmlFor={`${id}-numero`}>Número do cartão</Label>
              <Input
                id={`${id}-numero`}
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="0000 0000 0000 0000"
                value={dados.numero}
                maxLength={maximo + 4}
                onChange={(e) => altera("numero", formataNumero(e.target.value))}
                onFocus={() => setFoco("numero")}
                onBlur={sairDoCampo}
                error={Boolean(erros.numero)}
                hint={erros.numero}
              />
            </div>
            <div>
              <Label htmlFor={`${id}-nome`}>Nome impresso no cartão</Label>
              <Input
                id={`${id}-nome`}
                autoComplete="cc-name"
                placeholder="Como está no cartão"
                value={dados.nome}
                maxLength={80}
                onChange={(e) => altera("nome", e.target.value.replace(/[^\p{L}\s'.-]/gu, ""))}
                onFocus={() => setFoco("nome")}
                onBlur={sairDoCampo}
                error={Boolean(erros.nome)}
                hint={erros.nome}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor={`${id}-validade`}>Validade</Label>
                <Input
                  id={`${id}-validade`}
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/AA"
                  value={dados.validade}
                  maxLength={5}
                  onChange={(e) => altera("validade", formataValidade(e.target.value))}
                  onFocus={() => setFoco("validade")}
                  onBlur={sairDoCampo}
                  error={Boolean(erros.validade)}
                  hint={erros.validade}
                />
              </div>
              <div>
                <Label htmlFor={`${id}-cvv`}>Código de segurança</Label>
                <Input
                  id={`${id}-cvv`}
                  type="password"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder={tamanhoCvv === 4 ? "0000" : "000"}
                  value={dados.cvv}
                  maxLength={tamanhoCvv}
                  onChange={(e) => altera("cvv", somenteDigitos(e.target.value))}
                  onFocus={() => setFoco("cvv")}
                  onBlur={sairDoCampo}
                  error={Boolean(erros.cvv)}
                  hint={erros.cvv ?? "Os dígitos no verso do cartão."}
                />
              </div>
            </div>

            {erroGeral && <Alert variant="error" title="Não foi possível adicionar" message={erroGeral} />}

            <div className="flex items-center gap-3 pt-4 md:justify-end">
              <Button size="sm" variant="outline" type="button" onClick={onClose} disabled={salvando}>
                Cancelar
              </Button>
              <Button size="sm" type="submit" disabled={salvando}>
                {salvando ? "Salvando..." : "Salvar cartão"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </Modal>
  );
}
