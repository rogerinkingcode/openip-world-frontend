import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PagamentoSkeleton } from "./comum";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="Pagamento" />
      <PagamentoSkeleton />
    </>
  );
}
