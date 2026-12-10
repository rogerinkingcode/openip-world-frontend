import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PagamentoSkeleton } from "./pagamento-view";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="Pagamento" />
      <PagamentoSkeleton />
    </>
  );
}
