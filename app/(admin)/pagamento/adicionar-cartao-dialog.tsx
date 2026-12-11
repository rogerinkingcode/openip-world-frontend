"use client";

import { useState } from "react";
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
  type DadosDoCartao,
  type ErrosDoCartao,
} from "@/lib/cartao";
import type { CartaoSalvo } from "@/lib/types";
import CartaoAnimado, { type CampoDoCartao } from "./cartao-animado";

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
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (cartao: CartaoSalvo) => void | Promise<void>;
}) {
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
      const cartao = await tokenizaCartao(dados);
      const res = await backendFetch("/pagamento/cartoes", {
        method: "POST",
        body: JSON.stringify(cartao),
      });
      const body = await res.json();
      if (body?.status === 200) {
        toast.success("Cartão adicionado.");
        onClose();
        await onSaved(body.cartao as CartaoSalvo);
      } else {
        setErroGeral(body?.message ?? "Não foi possível adicionar o cartão.");
      }
    } catch {
      setErroGeral("Erro de conexão com o servidor.");
    } finally {
      setSalvando(false);
    }
  }

  const sairDoCampo = () => setFoco(null);

  return (
    <Modal isOpen={open} onClose={onClose} className="max-w-[560px]" closeOnBackdrop={!salvando}>
      <h4 className="mb-1 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Adicionar cartão de crédito
      </h4>
      <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
        Aceitamos somente cartão de crédito. O número e o código de segurança
        não ficam guardados no OpenIP World.
      </p>

      <CartaoAnimado {...dados} foco={foco} />

      <form onSubmit={salvar} noValidate className="mt-8 space-y-4">
        <div>
          <Label htmlFor="cartao-numero">Número do cartão</Label>
          <Input
            id="cartao-numero"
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
          <Label htmlFor="cartao-nome">Nome impresso no cartão</Label>
          <Input
            id="cartao-nome"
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
            <Label htmlFor="cartao-validade">Validade</Label>
            <Input
              id="cartao-validade"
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
            <Label htmlFor="cartao-cvv">Código de segurança</Label>
            <Input
              id="cartao-cvv"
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

        <div className="flex items-center gap-3 pt-4 lg:justify-end">
          <Button size="sm" variant="outline" type="button" onClick={onClose} disabled={salvando}>
            Cancelar
          </Button>
          <Button size="sm" type="submit" disabled={salvando}>
            {salvando ? "Salvando..." : "Salvar cartão"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
