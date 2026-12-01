import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PatentesView from "./patentes-view";

export const metadata: Metadata = {
  title: "PDFs das patentes",
};

export default function PatentesPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="PDFs das patentes" />
      <PatentesView />
    </>
  );
}
