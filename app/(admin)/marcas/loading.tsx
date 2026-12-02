import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { MarcasSkeleton } from "./marcas-view";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="PDFs das marcas" />
      <MarcasSkeleton />
    </>
  );
}
