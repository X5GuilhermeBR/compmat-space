import { motion } from "framer-motion";
import { useEffect, useState, type ReactNode } from "react";
import { LOCAL_SALA, NOME_SALA, NUMERO_SALA, REGRAS_SALA, SEMESTRE } from "../config/app";
import { TURNOS, TURNO_INFO, type Usuario } from "../domain/tipos";
import { ConteudoEstoque, ConteudoPix, IconePix } from "./PainelSala";
import { Botao, cx, Dialogo, Segmentado } from "./ui";

export type AbaDialogoSala = "pix" | "estoque" | "regras";

export function DialogoSala({
  aba,
  aoMudarAba,
  aoFechar,
  aoAbrirAnexos,
  usuario,
}: {
  aba: AbaDialogoSala | null;
  aoMudarAba: (nova: AbaDialogoSala) => void;
  aoFechar: () => void;
  aoAbrirAnexos: () => void;
  usuario: Usuario;
}) {
  const [abaInterna, setAbaInterna] = useState<AbaDialogoSala>(aba ?? "pix");

  useEffect(() => {
    if (aba) setAbaInterna(aba);
  }, [aba]);

  const trocar = (nova: AbaDialogoSala) => {
    setAbaInterna(nova);
    aoMudarAba(nova);
  };

  return (
    <Dialogo
      aberto={aba !== null}
      aoFechar={aoFechar}
      titulo={
        <span className="inline-flex items-center gap-2">
          <IconePix className="size-5 text-mestrado" />
          {NOME_SALA}
        </span>
      }
      subtitulo={`${NUMERO_SALA} · Semestre ${SEMESTRE.rotulo}`}
      largura="max-w-lg"
    >
      <div className="space-y-4 pt-1">
        <Segmentado
          id="dialogo-sala"
          valor={abaInterna}
          aoMudar={trocar}
          opcoes={[
            { valor: "pix", rotulo: "Contribuir (Pix)" },
            { valor: "estoque", rotulo: "Água & Café" },
            { valor: "regras", rotulo: "Sala & Regras" },
          ]}
        />

        {/* Mantém as abas sobrepostas na mesma grade para o modal não pular de altura ao clicar. */}
        <div className="grid items-start">
          <PainelAba ativa={abaInterna === "pix"}>
            <ConteudoPix tamanhoQr="size-36 sm:size-48" />
          </PainelAba>

          <PainelAba ativa={abaInterna === "estoque"}>
            <ConteudoEstoque
              admin={usuario.admin}
              permitirEdicaoInline
              aoIrParaPix={() => trocar("pix")}
            />
          </PainelAba>

          <PainelAba ativa={abaInterna === "regras"}>
            <div className="space-y-4 pt-1 text-sm">
              <div className="rounded-2xl border border-borda bg-surface-2/60 p-4">
                <div className="text-xs font-semibold uppercase tracking-wide text-destaque">Localização e horários</div>
                <div className="mt-1 font-medium">{NUMERO_SALA}</div>
                <p className="mt-0.5 text-xs leading-relaxed text-suave">{LOCAL_SALA}</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {TURNOS.map((t) => (
                    <div key={t} className="rounded-xl bg-surface p-2.5 text-center ring-1 ring-borda">
                      <div className="text-xs font-semibold">{TURNO_INFO[t].rotulo}</div>
                      <div className="text-[11px] text-suave">{TURNO_INFO[t].horario}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-suave">Boa convivência</div>
                <ul className="space-y-2">
                  {REGRAS_SALA.map((regra) => (
                    <li key={regra} className="flex items-start gap-2.5 rounded-2xl bg-surface-2/60 px-3.5 py-2.5 text-[13px] leading-relaxed">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-destaque" />
                      <span>{regra}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-borda p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold">Regulamento e documentos</div>
                  <div className="text-xs text-suave">Consulte as normas oficiais do PPG-CompMat em Anexos.</div>
                </div>
                <Botao
                  tamanho="sm"
                  className="shrink-0 whitespace-nowrap"
                  onClick={() => {
                    aoFechar();
                    aoAbrirAnexos();
                  }}
                >
                  Ver anexos
                </Botao>
              </div>
            </div>
          </PainelAba>
        </div>
      </div>
    </Dialogo>
  );
}

function PainelAba({ ativa, children }: { ativa: boolean; children: ReactNode }) {
  return (
    <motion.div
      aria-hidden={!ativa}
      initial={false}
      animate={{ opacity: ativa ? 1 : 0, y: ativa ? 0 : 4 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className={cx("col-start-1 row-start-1 min-w-0", !ativa && "pointer-events-none invisible")}
    >
      {children}
    </motion.div>
  );
}
