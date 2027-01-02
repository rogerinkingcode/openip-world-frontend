import Label from "@/components/form/Label";
import PaisSelect from "@/components/form/PaisSelect";

export default function CampoDoPais({
  pais,
  onChange,
  disabled,
  aviso = "",
}: {
  pais: string;
  onChange: (pais: string) => void;
  disabled?: boolean;
  aviso?: string;
}) {
  return (
    <>
      <Label htmlFor="pagamento-pais">País</Label>
      <PaisSelect id="pagamento-pais" value={pais} onChange={onChange} disabled={disabled} />
      <p className="mt-1.5 text-theme-xs text-gray-500 dark:text-gray-400">
        Define a moeda do pagamento: real no Brasil, dólar nos outros países.{aviso}
      </p>
    </>
  );
}
