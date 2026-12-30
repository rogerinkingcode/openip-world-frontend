import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";
import { SidebarProvider } from "@/context/SidebarContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { ToastProvider } from "@/context/ToastContext";
import appleIcon from "@/public/images/logo/apple-icon.png";
import simbolo from "@/public/images/logo/simbolo.png";
import simboloClaro from "@/public/images/logo/simbolo-claro.png";

const outfit = Outfit({
  variable: "--font-outfit-next",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "OpenIP World",
    template: "%s | OpenIP World",
  },
  description: "API global conectada às bases públicas do INPI e do TMView",
  // Importados pelo mesmo motivo do Logo.tsx. O public/favicon.ico atende quem pede
  // /favicon.ico direto.
  icons: {
    icon: [
      { url: simbolo.src, type: "image/png", media: "(prefers-color-scheme: light)" },
      { url: simboloClaro.src, type: "image/png", media: "(prefers-color-scheme: dark)" },
    ],
    apple: appleIcon.src,
  },
};

// Roda durante o parse do HTML, antes da primeira pintura: sem ele quem escolheu
// o tema escuro veria a tela clara piscar até o React hidratar.
const themeScript = `(function(){try{if(localStorage.getItem("theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: o script acima pode acrescentar "dark" à classe
    // do <html> antes da hidratação, e o DOM é quem deve prevalecer.
    <html lang="pt-BR" className={outfit.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="dark:bg-gray-900">
        <ThemeProvider>
          {/* No layout raiz para o toast sobreviver à troca de layout (ex.: o
              "Você saiu da conta" disparado no painel aparece já no login). */}
          <ToastProvider>
            <SidebarProvider>{children}</SidebarProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
