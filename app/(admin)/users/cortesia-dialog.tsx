"use client";

import { useState } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import type { ManagedUser } from "@/lib/types";

const DIAS_PADRAO = "30";
const DIAS_MAX = 365;

/**
 * Libera a API e o MCP de um cliente por alguns dias sem cobrança (teste,
 * cortesia, acerto fora do sistema). Vale no plano atual da conta: se ele já
 * estiver ativo nesse plano, os dias são somados ao que falta.
 */
export default function CortesiaDialog({
  user,
  onClose,
  onSaved,
}: {
  user: ManagedUser | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const toast = useToast();
  const [dias, setDias] = useState(DIAS_PADRAO);
  const [saving, setSaving] = useState(false);
  // Guarda o último usuário para o texto não sumir durante a animação de saída.
  const [shown, setShown] = useState<ManagedUser | null>(user);
  if (user && user !== shown) {
    setShown(user);
    setDias(DIAS_PADRAO);
  }

  const valor = Number(dias);
  const valido = Number.isInteger(valor) && valor >= 1 && valor <= DIAS_MAX;

  async function conceder(e: React.FormEvent) {
    e.preventDefault();
    if (!shown || !valido) return;
    setSaving(true);
    try {
      const res = await backendFetch(`/users/${shown.id}/cortesia`, {
        method: "POST",
        body: JSON.stringify({ dias: valor }),
      });
      const body = await res.json();
      if (body?.status === 200) {
        toast.success(
          `Acesso de ${shown.firstName} liberado até ${new Date(body.validaAte).toLocaleDateString("pt-BR")}.`,
        );
        onClose();
        await onSaved();
      } else {
        toast.error(body?.message ?? "Não foi possível liberar o acesso.");
      }
    } catch {
      toast.error("Erro de conexão com o servidor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={user !== null} onClose={onClose} className="max-w-[480px]">
      <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Liberar acesso
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Libera a API e o MCP de{" "}
        <span className="font-medium text-gray-800 dark:text-white/90">
          {shown?.firstName} {shown?.lastName}
        </span>{" "}
        no plano {shown?.plano.nome}, sem cobrança. Se o plano já estiver ativo, os
        dias são somados ao que falta.
      </p>
      <form onSubmit={conceder} noValidate className="mt-6">
        <Label htmlFor="cortesia-dias">Dias</Label>
        <Input
          id="cortesia-dias"
          type="number"
          inputMode="numeric"
          min={1}
          max={DIAS_MAX}
          step={1}
          value={dias}
          onChange={(e) => setDias(e.target.value)}
          error={!valido}
          hint={valido ? undefined : `De 1 a ${DIAS_MAX} dias.`}
        />
        <div className="mt-8 flex items-center gap-3 lg:justify-end">
          <Button size="sm" variant="outline" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="sm" type="submit" disabled={saving || !valido}>
            {saving ? "Liberando..." : "Liberar acesso"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
