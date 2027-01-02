import { useState } from "react";
import { cx } from "./cx";

/** Foto da conta Google quando houver (e carregar); senão, as iniciais na cor do nível. */
export function Avatar({
  nome,
  foto,
  cor = "destaque",
  tamanho = "md",
}: {
  nome: string;
  foto?: string;
  cor?: "destaque" | "mestrado" | "doutorado" | "ocupado" | "livre";
  tamanho?: "sm" | "md" | "lg";
}) {
  const [fotoComFalha, setFotoComFalha] = useState<string | null>(null);
  const falhou = Boolean(foto && fotoComFalha === foto);
  const iniciais = nome
    .split(/\s+/)
    .filter((p) => !/^(da|de|do|das|dos|e)$/i.test(p))
    .map((p) => p[0])
    .filter(Boolean);
  const texto = (
    (iniciais[0] ?? "") + (iniciais.length > 1 ? iniciais[iniciais.length - 1] : "")
  ).toUpperCase();
  const cores = {
    destaque: "bg-destaque-suave text-destaque",
    mestrado: "bg-mestrado-suave text-mestrado",
    doutorado: "bg-doutorado-suave text-doutorado",
    ocupado: "bg-surface/80 text-ocupado ring-1 ring-ocupado-borda/60",
    livre: "bg-livre-suave text-livre",
  };
  const tamanhos = { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-12 text-sm" };
  const aneis = {
    destaque: "ring-destaque/40",
    mestrado: "ring-mestrado",
    doutorado: "ring-doutorado",
    ocupado: "ring-ocupado-borda",
    livre: "ring-livre-borda",
  };
  if (foto && !falhou) {
    return (
      <img
        src={foto}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFotoComFalha(foto)}
        className={cx("shrink-0 rounded-full object-cover ring-2", aneis[cor], tamanhos[tamanho])}
      />
    );
  }
  return (
    <span
      className={cx(
        "grid shrink-0 place-items-center rounded-full font-semibold",
        cores[cor],
        tamanhos[tamanho],
      )}
    >
      {texto}
    </span>
  );
}
