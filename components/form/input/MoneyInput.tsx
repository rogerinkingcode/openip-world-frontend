import type { ComponentProps } from "react";
import Input from "@/components/form/input/InputField";
import { dinheiro } from "@/lib/dinheiro";
import type { Moeda } from "@/lib/types";

// R$ 9.999.999,99: acima disso o backend recusa de qualquer jeito.
const MAX_DIGITOS = 9;

type MoneyInputProps = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type" | "inputMode"> & {
  moeda: Moeda;
  centavos: number;
  onCentavos: (centavos: number) => void;
};

// Os dígitos entram pelos centavos, como em maquininha de cartão: 9 9 0 0 vira
// R$ 99,00. Zero é o campo vazio.
export default function MoneyInput({ moeda, centavos, onCentavos, ...props }: MoneyInputProps) {
  return (
    <Input
      {...props}
      inputMode="numeric"
      autoComplete="off"
      placeholder={dinheiro(0, moeda)}
      value={centavos > 0 ? dinheiro(centavos, moeda) : ""}
      onChange={(e) => onCentavos(Number(e.target.value.replace(/\D/g, "").slice(0, MAX_DIGITOS)))}
    />
  );
}
