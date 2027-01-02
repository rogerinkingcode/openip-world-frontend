import type { Metadata } from "next";
import CheckoutView from "./checkout-view";

export const metadata: Metadata = {
  title: "Pagamento",
};

// Responde em /pagamento para quem não tem sessão (ver proxy.ts).
export default function CheckoutPage() {
  return (
    <>
      <h1 className="text-xl font-semibold text-gray-800 dark:text-white/90">Pagamento</h1>
      <p className="mb-6 mt-1 text-sm text-gray-500 dark:text-gray-400">
        Escolha o plano e pague. Sua conta é criada na hora, sem cadastro antes.
      </p>
      <CheckoutView />
    </>
  );
}
