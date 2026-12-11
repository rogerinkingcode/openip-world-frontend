import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PagamentoView from "./pagamento-view";

export const metadata: Metadata = {
  title: "Pagamento",
};

export default function PagamentoPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="Pagamento" />
      <PagamentoView />
    </>
  );
}
