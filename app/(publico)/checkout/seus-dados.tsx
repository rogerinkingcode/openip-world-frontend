"use client";

import Link from "next/link";
import { useState } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { comDestino } from "@/lib/destino";

export interface DadosDaConta {
  nome: string;
  sobrenome: string;
  email: string;
  senha: string;
}

export type ErrosDaConta = Partial<Record<keyof DadosDaConta, string>>;

export const DADOS_VAZIOS: DadosDaConta = { nome: "", sobrenome: "", email: "", senha: "" };

// Devem acompanhar o backend (UserServices).
const MIN_SENHA = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validaDados(dados: DadosDaConta): ErrosDaConta {
  const erros: ErrosDaConta = {};
  if (!dados.nome.trim()) erros.nome = "Informe o nome.";
  if (!dados.sobrenome.trim()) erros.sobrenome = "Informe o sobrenome.";
  if (!EMAIL.test(dados.email.trim())) erros.email = "Informe um e-mail válido.";
  if (dados.senha.length < MIN_SENHA) erros.senha = `Use pelo menos ${MIN_SENHA} caracteres.`;
  return erros;
}

export function focaCampo(nome: string) {
  document.getElementById(`checkout-${nome}`)?.focus();
}

/** A conta que a compra cria, com o plano já ativo. */
export default function SeusDados({
  dados,
  erros,
  erro,
  onChange,
}: {
  dados: DadosDaConta;
  erros: ErrosDaConta;
  erro: string | null;
  onChange: (dados: DadosDaConta) => void;
}) {
  const [mostrar, setMostrar] = useState(false);
  const campo = (nome: keyof DadosDaConta) => ({
    id: `checkout-${nome}`,
    value: dados[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...dados, [nome]: e.target.value }),
    error: Boolean(erros[nome]),
    hint: erros[nome],
  });

  return (
    <fieldset className="max-w-md">
      <legend className="text-sm font-medium text-gray-700 dark:text-gray-400">Seus dados</legend>
      <p className="mb-3 mt-1 text-theme-xs text-gray-500 dark:text-gray-400">
        Para criar a conta que recebe o plano. Já tem uma?{" "}
        <Link href={comDestino("/login", "pagamento")} className="font-medium text-brand-500 hover:underline">
          Entre
        </Link>{" "}
        e pague por ela.
      </p>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="checkout-nome">Nome</Label>
            <Input {...campo("nome")} maxLength={150} autoComplete="given-name" />
          </div>
          <div>
            <Label htmlFor="checkout-sobrenome">Sobrenome</Label>
            <Input {...campo("sobrenome")} maxLength={150} autoComplete="family-name" />
          </div>
        </div>
        <div>
          <Label htmlFor="checkout-email">E-mail</Label>
          <Input {...campo("email")} type="email" maxLength={254} autoComplete="email" placeholder="voce@empresa.com" />
        </div>
        <div>
          <Label htmlFor="checkout-senha">Senha</Label>
          <div className="relative">
            <Input
              {...campo("senha")}
              type={mostrar ? "text" : "password"}
              autoComplete="new-password"
              placeholder={`Mínimo de ${MIN_SENHA} caracteres`}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setMostrar((m) => !m)}
              aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}
              // Altura do campo, e não do bloco: o aviso de erro entra embaixo.
              className="absolute right-4 top-0 z-30 flex h-11 items-center text-gray-500 dark:text-gray-400"
            >
              {mostrar ? <EyeIcon /> : <EyeCloseIcon />}
            </button>
          </div>
        </div>
        {erro && <Alert variant="error" title="Não foi possível criar a conta" message={erro} />}
      </div>
    </fieldset>
  );
}
