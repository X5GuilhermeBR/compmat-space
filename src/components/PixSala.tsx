import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import qrPix from "../assets/pix-qrcode.png";
import { PIX_COPIA_E_COLA } from "../config/app";
import { Botao, IconeBaixarSimples, IconeCheck, IconeCopiar, useToast } from "./ui";

/** Pix da sala. O QR code é um arquivo fixo: para trocar, substitua src/assets/pix-qrcode.png. */
export const TEXTO_PIX =
  "Contribua com o espaço. O valor arrecadado é revertido mensalmente para água, café e outras necessidades. Esse espaço também é seu.";

interface DetectorQrNativo {
  detect(fonte: HTMLImageElement): Promise<{ rawValue?: string }[]>;
}

/** Tenta extrair o payload EMVCo direto do PNG do QR code quando o navegador suporta BarcodeDetector. */
function useCodigoPix(imgRef: RefObject<HTMLImageElement | null>) {
  const [codigo, setCodigo] = useState<string>(PIX_COPIA_E_COLA.trim());

  const detectar = useCallback(async () => {
    if (codigo || !imgRef.current || typeof window === "undefined") return;
    const Construtor = (
      window as unknown as { BarcodeDetector?: new (opcoes: { formats: string[] }) => DetectorQrNativo }
    ).BarcodeDetector;
    if (!Construtor) return;
    try {
      const detector = new Construtor({ formats: ["qr_code"] });
      const achados = await detector.detect(imgRef.current);
      const valor = achados[0]?.rawValue?.trim();
      if (valor) setCodigo(valor);
    } catch {
      // navegador sem suporte a qr_code
    }
  }, [codigo, imgRef]);

  useEffect(() => {
    if (imgRef.current?.complete) void detectar();
  }, [detectar, imgRef]);

  return { codigo, aoCarregarImagem: () => void detectar() };
}

export function ConteudoPix({ tamanhoQr = "size-40" }: { tamanhoQr?: string }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const { codigo, aoCarregarImagem } = useCodigoPix(imgRef);
  const [copiado, setCopiado] = useState(false);
  const toast = useToast();

  const copiar = async () => {
    if (!codigo) return;
    let sucesso = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codigo);
        sucesso = true;
      }
    } catch {
      // tenta fallback abaixo
    }
    if (!sucesso) {
      try {
        const el = document.createElement("textarea");
        el.value = codigo;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        sucesso = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        sucesso = false;
      }
    }
    if (sucesso) {
      setCopiado(true);
      toast("Código Pix copiado! Cole no app do seu banco.");
      setTimeout(() => setCopiado(false), 3000);
    } else {
      toast("Não foi possível copiar automaticamente.", "erro");
    }
  };

  return (
    <div className="mt-3 text-center">
      <div className="mx-auto w-fit rounded-2xl border border-borda bg-white p-3 shadow-sm">
        <img
          ref={imgRef}
          src={qrPix}
          onLoad={aoCarregarImagem}
          alt="QR code do Pix para contribuir com a sala"
          className={tamanhoQr}
        />
      </div>

      {codigo && (
        <div className="mx-auto mt-3 max-w-xs rounded-xl border border-borda bg-surface-2/70 px-3 py-1.5">
          <div className="text-[10px] font-medium uppercase tracking-wider text-suave">
            Pix Copia e Cola
          </div>
          <div className="mt-0.5 select-all truncate font-mono text-[11px] text-texto/85" title={codigo}>
            {codigo}
          </div>
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
        {codigo && (
          <Botao tamanho="sm" variante="primario" onClick={copiar}>
            {copiado ? <IconeCheck className="size-3.5" /> : <IconeCopiar className="size-3.5" />}
            {copiado ? "Código copiado!" : "Copiar Pix Copia e Cola"}
          </Botao>
        )}
        <a
          href={qrPix}
          download="pix-compmat-space.png"
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-borda bg-surface px-3 text-[13px] font-medium text-texto transition hover:border-borda-forte hover:bg-surface-2"
        >
          <IconeBaixarSimples className="size-3.5" />
          Salvar QR Code
        </a>
      </div>

      <p className="mt-2.5 text-xs font-medium text-texto">
        No celular, copie o Pix Copia e Cola — ou abra o app do seu banco em Pix → Ler QR code.
      </p>
      <p className="text-[11px] text-suave">
        Funciona em qualquer banco. A câmera do celular sozinha não paga.
      </p>
      <p className="mt-2.5 text-sm leading-relaxed text-suave">{TEXTO_PIX}</p>
    </div>
  );
}
