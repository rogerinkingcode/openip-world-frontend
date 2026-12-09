import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PlanosSkeleton } from "./planos-view";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="Planos" />
      <PlanosSkeleton />
    </>
  );
}
