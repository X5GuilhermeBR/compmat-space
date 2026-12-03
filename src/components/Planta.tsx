import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";
import { PLANTA, type BaiaLayout } from "../config/planta";
import { iniciais } from "../domain/reservas";
import { NIVEL_ROTULO, TURNOS, TURNO_INFO, type Reserva, type Turno } from "../domain/tipos";
import { cx } from "./ui";

export interface EstadoBaia {
  ocupante?: Reserva;
  /** Ocupação nos 3 turnos da data, para os pontinhos de resumo. */
  turnosDoDia: Record<Turno, boolean>;
  minha: boolean;
  destacada: boolean;
  esmaecida: boolean;
}

const CORES = {
  livre: { fundo: "var(--surface)", borda: "var(--border-strong)", texto: "var(--muted)" },
  mestrado: { fundo: "var(--mestrado-soft)", borda: "var(--mestrado)", texto: "var(--mestrado)" },
  doutorado: { fundo: "var(--doutorado-soft)", borda: "var(--doutorado)", texto: "var(--doutorado)" },
};

export function Planta({
  estados,
  turno,
  semExpediente,
  aoEscolher,
  chaveAnimacao,
}: {
  estados: Map<number, EstadoBaia>;
  turno: Turno;
  semExpediente?: string;
  aoEscolher: (baia: number) => void;
  /** Muda a cada troca de data ou turno para disparar a cascata. */
  chaveAnimacao: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [dica, setDica] = useState<{ baia: number; x: number; y: number } | null>(null);
  const { sala, corredor, entrada, impressora } = PLANTA;
  const ordenadas = [...PLANTA.baias].sort((a, b) => a.numero - b.numero);

  const mostrarDica = (baia: number, e: React.MouseEvent) => {
    const r = container.current?.getBoundingClientRect();
    if (r) setDica({ baia, x: e.clientX - r.left, y: e.clientY - r.top });
  };

  const estadoDica = dica ? estados.get(dica.baia) : undefined;

  return (
    <div ref={container} className="relative">
      <svg
        viewBox={`0 0 ${PLANTA.largura} ${PLANTA.altura}`}
        className={cx("h-auto w-full select-none transition-opacity duration-500", semExpediente && "opacity-35")}
        role="group"
        aria-label="Planta da sala com as baias"
      >
        <defs>
          <pattern id="listras-corredor" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="10" stroke="var(--border)" strokeWidth="3" />
          </pattern>
        </defs>

        <rect x={corredor.x} y={corredor.y} width={corredor.largura} height={corredor.altura} rx="14" fill="url(#listras-corredor)" />
        <text
          x={corredor.x + corredor.largura / 2}
          y={corredor.y + corredor.altura / 2 + 30}
          transform={`rotate(-90 ${corredor.x + corredor.largura / 2} ${corredor.y + corredor.altura / 2 + 30})`}
          textAnchor="middle"
          className="fill-[var(--muted)] text-[15px] font-medium uppercase tracking-[0.35em]"
        >
          Corredor
        </text>

        <rect x={sala.x} y={sala.y} width={sala.largura} height={sala.altura} rx="20" fill="var(--surface-2)" fillOpacity="0.55" stroke="var(--border-strong)" strokeWidth="2" />
        {/* abertura da entrada na parede do corredor */}
        <line x1={entrada.x} y1={entrada.y} x2={entrada.x} y2={entrada.y + entrada.altura} stroke="var(--surface-2)" strokeWidth="5" />
        <path
          d={`M ${entrada.x} ${entrada.y} A ${entrada.altura} ${entrada.altura} 0 0 1 ${entrada.x + entrada.altura * 0.62} ${entrada.y + entrada.altura * 0.78}`}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          opacity="0.7"
        />
        <line x1={entrada.x} y1={entrada.y} x2={entrada.x + entrada.altura * 0.62} y2={entrada.y + entrada.altura * 0.78} stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" />
        <g transform={`translate(${entrada.x - 70} ${entrada.y + entrada.altura / 2})`}>
          <path d="M 0 0 h 46 m -10 -8 l 10 8 l -10 8" fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x={entrada.x + 16} y={entrada.y + entrada.altura + 20} className="fill-[var(--accent)] text-[13px] font-semibold">
          Entrada
        </text>

        <g>
          <rect x={impressora.x} y={impressora.y} width={impressora.largura} height={impressora.altura} rx="12" fill="var(--surface)" stroke="var(--border)" strokeDasharray="5 4" />
          <g transform={`translate(${impressora.x + 16} ${impressora.y + impressora.altura / 2 - 11})`} fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinejoin="round">
            <rect x="3" y="0" width="16" height="7" rx="1.5" />
            <rect x="0" y="7" width="22" height="10" rx="2.5" />
            <rect x="5" y="13" width="12" height="9" rx="1.5" fill="var(--surface)" />
          </g>
          <text x={impressora.x + 48} y={impressora.y + impressora.altura / 2 + 5} className="fill-[var(--muted)] text-[13px] font-medium">
            Impressora
          </text>
        </g>

        {PLANTA.divisorias.map((d, i) => (
          <line key={i} x1={d.x1} y1={d.y} x2={d.x2} y2={d.y} stroke="var(--border-strong)" strokeWidth="4" strokeLinecap="round" />
        ))}

        {ordenadas.map((b, i) => (
          <Baia
            key={b.numero}
            layout={b}
            indice={i}
            estado={estados.get(b.numero)}
            turno={turno}
            chaveAnimacao={chaveAnimacao}
            aoEscolher={() => aoEscolher(b.numero)}
            aoPassar={(e) => mostrarDica(b.numero, e)}
            aoSair={() => setDica(null)}
          />
        ))}
      </svg>

      <AnimatePresence>
        {semExpediente && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="absolute inset-0 grid place-items-center"
          >
            <div className="rounded-2xl border border-borda bg-surface px-5 py-3 text-center shadow-cartao">
              <div className="text-sm font-semibold">Sem expediente</div>
              <div className="text-xs text-suave">{semExpediente}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {dica && !semExpediente && (
          <motion.div
            key="dica"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none absolute z-10 hidden w-max max-w-60 -translate-x-1/2 -translate-y-[calc(100%+14px)] rounded-xl border border-borda bg-surface px-3 py-2 text-xs shadow-cartao sm:block"
            style={{ left: dica.x, top: dica.y }}
          >
            <div className="font-semibold">Baia {dica.baia}</div>
            {estadoDica?.ocupante ? (
              <>
                <div className="mt-0.5">{estadoDica.ocupante.nomeDiscente}</div>
                <div className="text-suave">
                  {NIVEL_ROTULO[estadoDica.ocupante.nivel]}
                  {estadoDica.ocupante.orientador && ` · ${estadoDica.ocupante.orientador}`}
                </div>
              </>
            ) : (
              <div className="text-suave">Livre de {TURNO_INFO[turno].rotulo.toLowerCase()}</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Baia({
  layout,
  indice,
  estado,
  turno,
  chaveAnimacao,
  aoEscolher,
  aoPassar,
  aoSair,
}: {
  layout: BaiaLayout;
  indice: number;
  estado?: EstadoBaia;
  turno: Turno;
  chaveAnimacao: string;
  aoEscolher: () => void;
  aoPassar: (e: React.MouseEvent) => void;
  aoSair: () => void;
}) {
  const { x, y, largura, altura, numero } = layout;
  const ocupante = estado?.ocupante;
  const cor = CORES[ocupante ? ocupante.nivel : "livre"];
  const rotulo = ocupante
    ? `Baia ${numero}, ocupada por ${ocupante.nomeDiscente}, ${NIVEL_ROTULO[ocupante.nivel]}`
    : `Baia ${numero}, livre de ${TURNO_INFO[turno].rotulo.toLowerCase()}`;

  return (
    <motion.g
      role="button"
      tabIndex={0}
      aria-label={rotulo}
      className="cursor-pointer outline-none [&:focus-visible>rect:first-of-type]:stroke-[var(--accent)]"
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
      animate={{ opacity: estado?.esmaecida ? 0.22 : 1 }}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.97 }}
      onClick={aoEscolher}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          aoEscolher();
        }
      }}
      onMouseMove={aoPassar}
      onMouseLeave={aoSair}
    >
      {estado?.minha && (
        <motion.rect
          x={x - 6}
          y={y - 6}
          width={largura + 12}
          height={altura + 12}
          rx="18"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2.5"
          strokeDasharray="7 5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, strokeDashoffset: [0, -24] }}
          transition={{ strokeDashoffset: { duration: 1.6, repeat: Infinity, ease: "linear" } }}
        />
      )}
      {estado?.destacada && (
        <motion.rect
          x={x - 8}
          y={y - 8}
          width={largura + 16}
          height={altura + 16}
          rx="20"
          fill="var(--accent)"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.12, 0.28, 0.12] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        />
      )}
      <motion.rect
        x={x}
        y={y}
        width={largura}
        height={altura}
        rx="13"
        strokeWidth={ocupante ? 2 : 1.5}
        initial={false}
        animate={{ fill: cor.fundo, stroke: cor.borda }}
        transition={{ duration: 0.45, delay: indice * 0.018, ease: [0.22, 1, 0.36, 1] }}
      />
      <text x={x + 12} y={y + 22} className="text-[14px] font-semibold" fill={ocupante ? cor.texto : "var(--text)"}>
        {numero}
      </text>
      <AnimatePresence mode="wait" initial={false}>
        <motion.text
          key={`${chaveAnimacao}-${ocupante?.id ?? "livre"}`}
          x={x + largura / 2}
          y={y + altura / 2 + 9}
          textAnchor="middle"
          className={cx(ocupante ? "text-[22px] font-semibold tracking-wide" : "text-[13px] font-medium")}
          fill={cor.texto}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25, delay: indice * 0.018 }}
        >
          {ocupante ? iniciais(ocupante.nomeDiscente) : "livre"}
        </motion.text>
      </AnimatePresence>
      <g aria-hidden>
        {TURNOS.map((t, i) => {
          const ocupado = estado?.turnosDoDia[t];
          const atual = t === turno;
          return (
            <circle
              key={t}
              cx={x + largura - 38 + i * 12}
              cy={y + 17}
              r={atual ? 3.6 : 2.8}
              fill={ocupado ? (atual ? cor.borda : "var(--muted)") : "transparent"}
              stroke={atual ? (ocupado ? cor.borda : "var(--muted)") : "var(--border-strong)"}
              strokeWidth="1.2"
              opacity={ocupado || atual ? 1 : 0.8}
            />
          );
        })}
      </g>
    </motion.g>
  );
}
