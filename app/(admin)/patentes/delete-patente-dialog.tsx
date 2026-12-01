"use client";

import { useState } from "react";
import Button from "@/components/ui/button/Button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/context/ToastContext";
import { backendFetch } from "@/lib/api";
import type { PatenteArquivos } from "@/lib/types";

export default function DeletePatenteDialog({
  patente,
  onClose,
  onDeleted,
}: {
  patente: PatenteArquivos | null;
  onClose: () => void;
  onDeleted: () => Promise<void>;
}) {
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  // Guarda a última patente para o texto não sumir durante a animação de saída.
  const [shown, setShown] = useState<PatenteArquivos | null>(patente);
  if (patente && patente !== shown) {
    setShown(patente);
  }

  async function handleDelete() {
    if (!shown) return;
    setDeleting(true);

    try {
      const res = await backendFetch(`/patentes-arquivos/${shown.id}`, { method: "DELETE" });
      const data = await res.json();

      if (res.ok) {
        toast.success(
          `Patente ${shown.numero_inpi}: ${data.deleted_files} ${data.deleted_files === 1 ? "arquivo excluído" : "arquivos excluídos"}.`,
        );
        onClose();
        await onDeleted();
      } else {
        toast.error(data.message ?? "Não foi possível excluir os arquivos.");
      }
    } catch {
      toast.error("Erro de conexão com o servidor.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal isOpen={patente !== null} onClose={onClose}>
      <h4 className="mb-2 pr-12 text-2xl font-semibold text-gray-800 dark:text-white/90">
        Excluir PDFs da patente
      </h4>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Os arquivos da patente{" "}
        <span className="font-medium text-gray-800 dark:text-white/90">
          {shown?.numero_inpi}
        </span>{" "}
        são apagados do bucket, os dados lidos deles e a conferência saem da base,
        e a linha sai da tabela. Não é possível desfazer.
      </p>
      <p className="mt-3 text-theme-xs text-gray-500 dark:text-gray-400">
        Os dados abertos da patente não são afetados. Um novo pedido baixa tudo
        outra vez, e cada PDF gasta um captcha.
      </p>

      <div className="flex items-center gap-3 mt-8 lg:justify-end">
        <Button size="sm" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button size="sm" variant="danger" onClick={handleDelete} disabled={deleting}>
          {deleting ? "Excluindo..." : "Excluir arquivos"}
        </Button>
      </div>
    </Modal>
  );
}
