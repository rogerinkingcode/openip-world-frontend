"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Logo from "@/components/common/Logo";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Alert from "@/components/ui/alert/Alert";
import Button from "@/components/ui/button/Button";
import { useToast } from "@/context/ToastContext";
import { EyeCloseIcon, EyeIcon } from "@/icons";
import { backendFetch } from "@/lib/api";
import { caminhoDoDestino, comDestino } from "@/lib/destino";
import { DIAS_DE_TESTE } from "@/lib/teste";

// Devem acompanhar o backend (UserServices).
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CadastroForm({ destino }: { destino?: string | string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function validate() {
    if (!firstName.trim() || !lastName.trim()) return "Preencha o nome e o sobrenome.";
    if (!EMAIL_PATTERN.test(email.trim())) return "Informe um e-mail válido.";
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
    }
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validate();
    setError(validationError);
    if (validationError) return;
    setLoading(true);

    try {
      const res = await backendFetch("/cadastro", {
        method: "POST",
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = await res.json();

      if (data.status === 201) {
        // A resposta já trouxe o cookie de sessão.
        toast.success(`Conta criada. Você tem ${DIAS_DE_TESTE} dias grátis para testar.`);
        router.push(caminhoDoDestino(destino));
        router.refresh();
      } else if (data.status === 409) {
        setError("Já existe uma conta com este e-mail. Entre com ela ou use outro e-mail.");
      } else if (data.status === 429) {
        setError("Muitos cadastros feitos a partir desta rede. Tente novamente mais tarde.");
      } else {
        setError("Não foi possível criar a conta. Tente novamente.");
      }
    } catch {
      setError("Erro de conexão com o servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 lg:w-1/2 w-full">
      <div className="flex flex-col justify-center flex-1 w-full max-w-md mx-auto">
        {/* O painel com a marca some abaixo de lg; aqui ela aparece no lugar. */}
        <div className="mb-8 lg:hidden">
          <Logo />
        </div>

        <div className="mb-5 sm:mb-8">
          <h1 className="mb-2 font-semibold text-gray-800 text-title-sm dark:text-white/90 sm:text-title-md">
            Criar conta
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Teste a API e o MCP por {DIAS_DE_TESTE} dias grátis, sem cartão.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="firstName">
                  Nome <span className="text-error-500">*</span>
                </Label>
                <Input
                  id="firstName"
                  required
                  maxLength={150}
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="lastName">
                  Sobrenome <span className="text-error-500">*</span>
                </Label>
                <Input
                  id="lastName"
                  required
                  maxLength={150}
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="email">
                E-mail <span className="text-error-500">*</span>
              </Label>
              <Input
                id="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@empresa.com"
              />
            </div>

            <div>
              <Label htmlFor="password">
                Senha <span className="text-error-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
                  className="pr-12"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute z-30 -translate-y-1/2 right-4 top-1/2 text-gray-500 dark:text-gray-400"
                >
                  {showPassword ? <EyeIcon /> : <EyeCloseIcon />}
                </button>
              </div>
            </div>

            {error && <Alert variant="error" title="Não foi possível criar a conta" message={error} />}

            <Button type="submit" size="sm" className="w-full" disabled={loading}>
              {loading ? "Criando conta..." : "Criar conta"}
            </Button>
          </div>
        </form>

        <p className="mt-5 text-sm text-gray-700 dark:text-gray-400">
          Já tem uma conta?{" "}
          <Link href={comDestino("/login", destino)} className="font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400">
            Entrar
          </Link>
        </p>
      </div>
    </div>
  );
}
