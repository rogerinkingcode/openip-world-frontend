import type { Metadata } from "next";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import ApiDocsView from "./api-docs-view";

export const metadata: Metadata = {
  title: "Documentação da API",
};

export default function ApiDocsPage() {
  return (
    <>
      <PageBreadcrumb pageTitle="Documentação da API" />
      <ApiDocsView />
    </>
  );
}
