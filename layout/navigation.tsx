import type { ReactNode } from "react";
import {
  DocsIcon,
  GridIcon,
  PlugInIcon,
  QueueIcon,
  TableIcon,
  UserCircleIcon,
  UsersIcon,
} from "@/icons";

export type NavItem = {
  name: string;
  icon: ReactNode;
  path?: string;
  // Abre em nova aba com <a> comum: o destino não é uma página do Next (ex.: o
  // Bull Board, servido via rewrite).
  external?: boolean;
  // Com subItems o item vira um grupo recolhível (padrão do tema).
  subItems?: { name: string; path: string; new?: boolean }[];
};

export const navItems: NavItem[] = [
  {
    icon: <UserCircleIcon />,
    name: "Perfil",
    path: "/profile",
  },
  {
    icon: <PlugInIcon />,
    name: "Tokens da API",
    path: "/tokens",
  },
  {
    icon: <UsersIcon />,
    name: "Credenciais do MCP",
    path: "/mcp",
  },
];

// Seção visível só para admin. Esconder aqui é só conforto: quem garante o acesso
// é a API, que recusa não-admin mesmo que alguém digite a URL.
export const adminItems: NavItem[] = [
  {
    icon: <TableIcon />,
    name: "Atualizações",
    path: "/updates",
  },
  {
    icon: <DocsIcon />,
    name: "RPI",
    path: "/rpi",
  },
  {
    icon: <DocsIcon />,
    name: "PDFs das patentes",
    path: "/patentes",
  },
  {
    icon: <DocsIcon />,
    name: "PDFs das marcas",
    path: "/marcas",
  },
  {
    icon: <PlugInIcon />,
    name: "Endpoints da API",
    path: "/api-docs",
  },
  {
    icon: <UsersIcon />,
    name: "Usuários",
    path: "/users",
  },
  {
    icon: <GridIcon />,
    name: "Planos",
    path: "/planos",
  },
  {
    icon: <QueueIcon />,
    name: "Filas",
    path: "/admin/queues",
    external: true,
  },
];

export type SearchItem = {
  name: string;
  description: string;
  path: string;
  icon: ReactNode;
  // Só aparece na busca para admin.
  adminOnly?: boolean;
};

// O que a busca do header encontra: as páginas do menu e as seções que valem
// um atalho direto.
export const searchItems: SearchItem[] = [
  {
    name: "Perfil",
    description: "Dados da sua conta",
    path: "/profile",
    icon: <UserCircleIcon />,
  },
  {
    name: "Tokens da API",
    description: "Criar e consultar tokens de acesso",
    path: "/tokens",
    icon: <PlugInIcon />,
  },
  {
    name: "Credenciais do MCP",
    description: "Chaves do app desktop do MCP, uma por funcionário",
    path: "/mcp",
    icon: <UsersIcon />,
  },
  {
    name: "Atualizações",
    description: "Situação dos arquivos do INPI na base",
    path: "/updates",
    icon: <TableIcon />,
    adminOnly: true,
  },
  {
    name: "RPI",
    description: "Revista da Propriedade Industrial: arquivos por seção",
    path: "/rpi",
    icon: <DocsIcon />,
    adminOnly: true,
  },
  {
    name: "PDFs das patentes",
    description: "PDFs do INPI e revisão dos dados lidos deles",
    path: "/patentes",
    icon: <DocsIcon />,
    adminOnly: true,
  },
  {
    name: "PDFs das marcas",
    description: "Certificados e inteiro teor do INPI, e revisão dos dados lidos deles",
    path: "/marcas",
    icon: <DocsIcon />,
    adminOnly: true,
  },
  {
    name: "Usuários",
    description: "Criar e gerenciar logins de clientes",
    path: "/users",
    icon: <UsersIcon />,
    adminOnly: true,
  },
  {
    name: "Planos",
    description: "Limites de uso da API de cada plano",
    path: "/planos",
    icon: <GridIcon />,
    adminOnly: true,
  },
  {
    name: "Endpoints da API",
    description: "Referência dos endpoints para os clientes",
    path: "/api-docs",
    icon: <PlugInIcon />,
    adminOnly: true,
  },
];
