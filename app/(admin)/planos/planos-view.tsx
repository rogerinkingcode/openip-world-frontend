"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import Skeleton from "@/components/ui/skeleton/Skeleton";
import { useToast } from "@/context/ToastContext";
import { useUser } from "@/context/UserContext";
import { backendFetch } from "@/lib/api";
import {
  conexoesDoPlano,
  MAX_REQUISICOES_POR_MINUTO,
  MIN_REQUISICOES_POR_MINUTO,
} from "@/lib/planos";
import type { Plano } from "@/lib/types";

const CARD_CLASS =
  "overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]";
const PLANO_CLASS =
  "flex flex-col rounded-xl border border-gray-200 p-5 dark:border-gray-800";

function CardHeader() {
  return (
    <div className="px-5 py-4 sm:px-6 sm:py-5">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
        Planos
      </h3>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Limites de uso da API de cada plano. Valem para a conta inteira, somando
        todos os tokens dela, e mudam na hora para todos os clientes do plano.
        Administradores não são limitados.
      </p>
    </div>
  );
}

export function PlanosSkeleton() {
  return (
    <div role="status" aria-label="Carregando planos" className={CARD_CLASS}>
      <CardHeader />
      <div className="grid gap-4 border-t border-gray-100 p-5 dark:border-gray-800 sm:p-6 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className={PLANO_CLASS}>
            <Skeleton className="h-5 w-28" />
            <Skeleton className="mt-6 h-11 w-full rounded-lg" />
            <Skeleton className="mt-5 h-11 w-full rounded-lg" />
            <Skeleton className="mt-5 h-16 w-full rounded-lg" />
            <Skeleton className="mt-5 h-9 w-24 self-end rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

// A página é só de admin. Esconder no menu é conforto; quem garante é a API, que
// recusa não-admin mesmo que alguém digite a URL.
export default function PlanosView() {
  const { user, error } = useUser();

  if (!user && !error) return <PlanosSkeleton />;

  if (user?.role !== "admin") {
    return (
      <Alert
        variant="error"
        title="Acesso restrito"
        message="Esta página é exclusiva para administradores."
      />
    );
  }

  return <PlanosManager />;
}

function PlanosManager() {
  const [planos, setPlanos] = useState<Plano[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await backendFetch("/planos");
      const body = await res.json();
      if (body?.status !== 200) {
        setError(body?.message ?? "Não foi possível carregar os planos.");
        return;
      }
      setPlanos(body.items as Plano[]);
      setError(null);
    } catch {
      setError("Erro de conexão com o servidor.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial vinda da API
    void load();
  }, [load]);

  if (!planos && !error) return <PlanosSkeleton />;

  return (
    <div className={CARD_CLASS}>
      <CardHeader />
      {error && (
        <div className="px-5 pb-5 sm:px-6">
          <Alert
            variant="error"
            title="Não foi possível carregar os planos"
            message={error}
          />
        </div>
      )}
      {planos && (
        <div className="grid gap-4 border-t border-gray-100 p-5 dark:border-gray-800 sm:p-6 lg:grid-cols-3">
          {planos.map((plano) => (
            // A key com updatedAt remonta o cartão com os valores salvos.
            <PlanoCard key={`${plano.id}:${plano.updatedAt}`} plano={plano} onSaved={load} />
          ))}
        </div>
      )}
    </div>
  );
}

function Detalhe({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-theme-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span className="text-sm font-medium text-gray-800 dark:text-white/90">
        {children}
      </span>
    </div>
  );
}

function PlanoCard({ plano, onSaved }: { plano: Plano; onSaved: () => Promise<void> }) {
  const toast = useToast();
  const [nome, setNome] = useState(plano.nome);
  const [requisicoes, setRequisicoes] = useState(String(plano.requisicoesPorMinuto));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valor = Number(requisicoes);
  const valido =
    Number.isInteger(valor) &&
    valor >= MIN_REQUISICOES_POR_MINUTO &&
    valor <= MAX_REQUISICOES_POR_MINUTO;
  const alterado = nome.trim() !== plano.nome || valor !== plano.requisicoesPorMinuto;

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) {
      setError("Informe o nome do plano.");
      return;
    }
    if (!valido) {
      setError(
        `As requisições por minuto devem ser um número inteiro de ${MIN_REQUISICOES_POR_MINUTO} a ${MAX_REQUISICOES_POR_MINUTO.toLocaleString("pt-BR")}.`,
      );
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await backendFetch(`/planos/${plano.id}`, {
        method: "PUT",
        body: JSON.stringify({ nome: nome.trim(), requisicoesPorMinuto: valor }),
      });
      const body = await res.json();
      if (body?.status === 200) {
        toast.success(`Plano ${nome.trim()} atualizado.`);
        await onSaved();
      } else {
        setError(body?.message ?? "Não foi possível salvar o plano.");
      }
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className={PLANO_CLASS}>
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-base font-semibold text-gray-800 dark:text-white/90">
          {plano.nome}
        </h4>
        <span className="text-theme-xs text-gray-500 dark:text-gray-400">
          {plano.usuarios} {plano.usuarios === 1 ? "cliente" : "clientes"}
        </span>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <Label htmlFor={`plano-nome-${plano.id}`}>Nome</Label>
          <Input
            id={`plano-nome-${plano.id}`}
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={60}
            autoComplete="off"
          />
        </div>
        <div>
          <Label htmlFor={`plano-requisicoes-${plano.id}`}>
            Requisições por minuto
          </Label>
          <Input
            id={`plano-requisicoes-${plano.id}`}
            type="number"
            inputMode="numeric"
            min={MIN_REQUISICOES_POR_MINUTO}
            max={MAX_REQUISICOES_POR_MINUTO}
            step={1}
            value={requisicoes}
            onChange={(e) => setRequisicoes(e.target.value)}
            error={!valido}
          />
        </div>
      </div>

      <div className="mt-4 space-y-2 rounded-lg bg-gray-50 p-3 dark:bg-white/[0.03]">
        <Detalhe label="Conexões simultâneas">
          {valido ? conexoesDoPlano(valor) : "—"}
        </Detalhe>
        <p className="text-theme-xs text-gray-500 dark:text-gray-400">
          Calculado das requisições por minuto: quantas o cliente pode ter em
          andamento ao mesmo tempo (no máximo 10).
        </p>
      </div>

      {error && (
        <div className="mt-4">
          <Alert variant="error" title="Não foi possível salvar" message={error} />
        </div>
      )}

      <div className="mt-5 flex items-center justify-between gap-3 pt-1">
        <span className="text-theme-xs text-gray-400 dark:text-gray-500">
          Atualizado em {new Date(plano.updatedAt).toLocaleDateString("pt-BR")}
        </span>
        <Button size="sm" type="submit" disabled={saving || !alterado}>
          {saving ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  );
}
