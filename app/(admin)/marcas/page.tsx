import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import MarcasView from "./marcas-view";

export const metadata: Metadata = {
  title: "PDFs das marcas",
};

export default function MarcasPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="PDFs das marcas" />
      <MarcasView />
    </>
  );
}
