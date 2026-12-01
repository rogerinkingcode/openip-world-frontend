import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import { PatentesSkeleton } from "./patentes-view";

export default function Loading() {
  return (
    <>
      <PageBreadcrumb pageTitle="PDFs das patentes" />
      <PatentesSkeleton />
    </>
  );
}
