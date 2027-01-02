import { AnimatePresence, motion } from "framer-motion";
import { useRef, useState } from "react";
import { CADEIRA_MESA, ESPESSURA_DIVISORIA, PLANTA, type BaiaLayout } from "../config/planta";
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

const RAIO_FOTO = 21;
const RAIO_PAREDE = 20;

/**
 * Contorno da sala em L: o retângulo da sala sem o recorte do canto superior esquerdo.
 * Cantos externos arredondados; o canto interno do recorte fica reto.
 */
function contornoDaSala(): string {
  const { sala, recorte } = PLANTA;
  const x0 = sala.x;
  const y0 = sala.y;
  const x1 = sala.x + sala.largura;
  const y1 = sala.y + sala.altura;
  const rx = recorte.x + recorte.largura;
  const ry = recorte.y + recorte.altura;
  const r = RAIO_PAREDE;
  return [
    `M ${rx} ${y0 + r}`,
    `Q ${rx} ${y0} ${rx + r} ${y0}`,
    `L ${x1 - r} ${y0}`,
    `Q ${x1} ${y0} ${x1} ${y0 + r}`,
    `L ${x1} ${y1 - r}`,
    `Q ${x1} ${y1} ${x1 - r} ${y1}`,
    `L ${x0 + r} ${y1}`,
    `Q ${x0} ${y1} ${x0} ${y1 - r}`,
    `L ${x0} ${ry + r}`,
    `Q ${x0} ${ry} ${x0 + r} ${ry}`,
    `L ${rx} ${ry}`,
    "Z",
  ].join(" ");
}

const CORES = {
  livre: { fundo: "var(--livre-soft)", borda: "var(--livre-borda)", texto: "var(--livre)" },
  ocupado: { fundo: "var(--ocupado-soft)", borda: "var(--ocupado-borda)", texto: "var(--ocupado)" },
  fechado: { fundo: "var(--surface)", borda: "var(--border-strong)", texto: "var(--muted)" },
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
  const { rotuloCorredor, recorte, porta, armarios, impressora, mesaCentral } = PLANTA;
  const contorno = contornoDaSala();
  const cadeirasPorLado = Math.ceil(mesaCentral.lugares / 2);
  const ordenadas = [...PLANTA.baias].sort((a, b) => a.numero - b.numero);

  const mostrarDica = (baia: number, e: React.MouseEvent) => {
    const r = container.current?.getBoundingClientRect();
    if (r) setDica({ baia, x: e.clientX - r.left, y: e.clientY - r.top });
  };

  const mostrarDicaFoco = (layout: BaiaLayout) => {
    const r = container.current?.getBoundingClientRect();
    if (!r || r.width === 0) return;
    const escalaX = r.width / PLANTA.largura;
    const escalaY = r.height / PLANTA.altura;
    setDica({
      baia: layout.numero,
      x: (layout.x + layout.largura / 2) * escalaX,
      y: layout.y * escalaY,
    });
  };

  const estadoDica = dica ? estados.get(dica.baia) : undefined;

  return (
    <div ref={container} className="relative">
      <svg
        viewBox={`0 0 ${PLANTA.largura} ${PLANTA.altura}`}
        className={cx(
          "h-auto w-full select-none transition-opacity duration-500",
          semExpediente && "opacity-35",
        )}
        role="group"
        aria-label="Planta da sala com as mesas"
      >
        {/* parede da sala, contornando o recorte do canto superior esquerdo (que fica do lado de fora) */}
        <path
          d={contorno}
          fill="var(--surface-2)"
          fillOpacity="0.55"
          stroke="var(--border-strong)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <text
          x={rotuloCorredor.x}
          y={rotuloCorredor.y}
          transform={`rotate(-90 ${rotuloCorredor.x} ${rotuloCorredor.y})`}
          textAnchor="middle"
          dominantBaseline="middle"
          className="fill-[var(--muted)] text-[15px] font-medium uppercase tracking-[0.35em]"
        >
          Corredor
        </text>
        {/* porta na parede do recorte, abrindo para fora da sala */}
        <line
          x1={porta.x}
          y1={porta.y}
          x2={porta.x}
          y2={porta.y + porta.altura}
          stroke="var(--surface)"
          strokeWidth="5"
        />
        <path
          d={`M ${porta.x} ${porta.y + porta.altura} A ${porta.altura} ${porta.altura} 0 0 1 ${porta.x - porta.altura * 0.62} ${porta.y + porta.altura * 0.78}`}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          opacity="0.7"
        />
        <line
          x1={porta.x}
          y1={porta.y}
          x2={porta.x - porta.altura * 0.62}
          y2={porta.y + porta.altura * 0.78}
          stroke="var(--accent)"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <g transform={`translate(${recorte.x - 70} ${recorte.y + recorte.altura / 2})`}>
          <path
            d="M 0 0 h 46 m -10 -8 l 10 8 l -10 8"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <text
          x={porta.x - 12}
          y={porta.y - 12}
          textAnchor="end"
          className="fill-[var(--accent)] text-[13px] font-semibold"
        >
          Entrada
        </text>

        {/* armários: só sinalização */}
        <g aria-label="Armários">
          <rect
            x={armarios.x}
            y={armarios.y}
            width={armarios.largura}
            height={armarios.altura}
            rx="8"
            fill="var(--surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          {Array.from({ length: 3 }, (_, i) => (
            <line
              key={i}
              x1={armarios.x + (armarios.largura / 4) * (i + 1)}
              y1={armarios.y + 6}
              x2={armarios.x + (armarios.largura / 4) * (i + 1)}
              y2={armarios.y + armarios.altura - 6}
              stroke="var(--border)"
              strokeWidth="1"
            />
          ))}
          <text
            x={armarios.x + armarios.largura / 2}
            y={armarios.y + armarios.altura / 2 + 4}
            textAnchor="middle"
            className="fill-[var(--muted)] text-[11px] font-medium"
            paintOrder="stroke"
            stroke="var(--surface)"
            strokeWidth="4"
          >
            Armários
          </text>
        </g>

        {/* mesa central de uso comum (almoço): só sinalização, não é reservável */}
        <g aria-label={`Mesa central, ${mesaCentral.lugares} lugares`}>
          {Array.from({ length: mesaCentral.lugares }, (_, i) => {
            const lado = i < cadeirasPorLado ? 0 : 1;
            const posicao = lado === 0 ? i : i - cadeirasPorLado;
            const quantidadeNoLado =
              lado === 0 ? cadeirasPorLado : mesaCentral.lugares - cadeirasPorLado;
            const centroX =
              mesaCentral.x + (mesaCentral.largura / (quantidadeNoLado + 1)) * (posicao + 1);
            const { distancia, altura } = CADEIRA_MESA;
            const y =
              lado === 0
                ? mesaCentral.y - distancia - altura
                : mesaCentral.y + mesaCentral.altura + distancia;
            return (
              <rect
                key={i}
                x={centroX - 13}
                y={y}
                width="26"
                height={altura}
                rx={altura / 2}
                fill="var(--surface)"
                stroke="var(--border-strong)"
                strokeWidth="1.2"
              />
            );
          })}
          <rect
            x={mesaCentral.x}
            y={mesaCentral.y}
            width={mesaCentral.largura}
            height={mesaCentral.altura}
            rx="14"
            fill="var(--surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <text
            x={mesaCentral.x + mesaCentral.largura / 2}
            y={mesaCentral.y + mesaCentral.altura / 2 - 3}
            textAnchor="middle"
            className="fill-[var(--muted)] text-[13px] font-medium"
          >
            Mesa central
          </text>
          <text
            x={mesaCentral.x + mesaCentral.largura / 2}
            y={mesaCentral.y + mesaCentral.altura / 2 + 14}
            textAnchor="middle"
            className="fill-[var(--muted)] text-[11px]"
            opacity="0.8"
          >
            {mesaCentral.lugares} lugares
          </text>
        </g>

        {/* vaga fixa da impressora, do tamanho de uma baia, logo antes da baia 1 */}
        <g aria-label="Impressora (vaga fixa)">
          <rect
            x={impressora.x}
            y={impressora.y}
            width={impressora.largura}
            height={impressora.altura}
            rx="13"
            fill="var(--surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
            strokeDasharray="6 4"
          />
          <g
            transform={`translate(${impressora.x + impressora.largura / 2 - 11} ${impressora.y + 16})`}
            fill="none"
            stroke="var(--muted)"
            strokeWidth="1.6"
            strokeLinejoin="round"
          >
            <rect x="3" y="0" width="16" height="7" rx="1.5" />
            <rect x="0" y="7" width="22" height="10" rx="2.5" />
            <rect x="5" y="13" width="12" height="9" rx="1.5" fill="var(--surface)" />
          </g>
          <text
            x={impressora.x + impressora.largura / 2}
            y={impressora.y + impressora.altura - 16}
            textAnchor="middle"
            className="fill-[var(--muted)] text-[13px] font-medium"
          >
            Impressora
          </text>
        </g>

        {PLANTA.divisorias.map((d, i) => (
          <line
            key={i}
            x1={d.x1}
            y1={d.y}
            x2={d.x2}
            y2={d.y}
            stroke="var(--border-strong)"
            strokeWidth={ESPESSURA_DIVISORIA}
            strokeLinecap="round"
          />
        ))}

        {ordenadas.map((b, i) => (
          <Baia
            key={b.numero}
            layout={b}
            indice={i}
            estado={estados.get(b.numero)}
            turno={turno}
            semExpediente={!!semExpediente}
            chaveAnimacao={chaveAnimacao}
            aoEscolher={() => aoEscolher(b.numero)}
            aoPassar={(e) => mostrarDica(b.numero, e)}
            aoFocar={() => mostrarDicaFoco(b)}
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
            <div className="font-semibold">Mesa {dica.baia}</div>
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
  semExpediente,
  chaveAnimacao,
  aoEscolher,
  aoPassar,
  aoFocar,
  aoSair,
}: {
  layout: BaiaLayout;
  indice: number;
  estado?: EstadoBaia;
  turno: Turno;
  semExpediente: boolean;
  chaveAnimacao: string;
  aoEscolher: () => void;
  aoPassar: (e: React.MouseEvent) => void;
  aoFocar: () => void;
  aoSair: () => void;
}) {
  const { x, y, largura, altura, numero } = layout;
  const ocupante = estado?.ocupante;
  const urlFoto = ocupante?.fotoDiscente;
  const [fotoComFalha, setFotoComFalha] = useState<string | null>(null);
  const fotoFalhou = Boolean(urlFoto && fotoComFalha === urlFoto);
  const cor = CORES[semExpediente ? "fechado" : ocupante ? "ocupado" : "livre"];
  const rotulo = ocupante
    ? `Mesa ${numero}, ocupada por ${ocupante.nomeDiscente}, ${NIVEL_ROTULO[ocupante.nivel]}`
    : `Mesa ${numero}, livre de ${TURNO_INFO[turno].rotulo.toLowerCase()}`;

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
      onFocus={aoFocar}
      onBlur={aoSair}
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
      <text x={x + 12} y={y + 22} className="text-[14px] font-semibold" fill={cor.texto}>
        {numero}
      </text>
      <AnimatePresence mode="wait" initial={false}>
        {ocupante?.fotoDiscente && !fotoFalhou ? (
          <motion.g
            key={`${chaveAnimacao}-${ocupante.id}-foto`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, delay: indice * 0.018 }}
          >
            <clipPath id={`foto-baia-${numero}`}>
              <circle cx={x + largura / 2} cy={y + altura / 2 + 6} r={RAIO_FOTO} />
            </clipPath>
            <image
              href={ocupante.fotoDiscente}
              x={x + largura / 2 - RAIO_FOTO}
              y={y + altura / 2 + 6 - RAIO_FOTO}
              width={RAIO_FOTO * 2}
              height={RAIO_FOTO * 2}
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#foto-baia-${numero})`}
              onError={() => urlFoto && setFotoComFalha(urlFoto)}
            />
            <circle
              cx={x + largura / 2}
              cy={y + altura / 2 + 6}
              r={RAIO_FOTO}
              fill="none"
              stroke={cor.borda}
              strokeWidth="2.5"
            />
          </motion.g>
        ) : (
          <motion.text
            key={`${chaveAnimacao}-${ocupante?.id ?? "livre"}`}
            x={x + largura / 2}
            y={y + altura / 2 + 9}
            textAnchor="middle"
            className={cx(
              ocupante ? "text-[22px] font-semibold tracking-wide" : "text-[13px] font-medium",
            )}
            fill={cor.texto}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, delay: indice * 0.018 }}
          >
            {ocupante ? iniciais(ocupante.nomeDiscente) : "livre"}
          </motion.text>
        )}
      </AnimatePresence>
      <g aria-hidden>
        {TURNOS.map((t, i) => {
          const ocupado = estado?.turnosDoDia[t];
          const atual = t === turno;
          const corPonto = semExpediente
            ? "var(--border-strong)"
            : ocupado
              ? "var(--ocupado)"
              : "var(--livre)";
          return (
            <circle
              key={t}
              cx={x + largura - 38 + i * 12}
              cy={y + 17}
              r={atual ? 3.6 : 2.8}
              fill={semExpediente ? "transparent" : corPonto}
              fillOpacity={ocupado ? (atual ? 0.9 : 0.55) : atual ? 0.35 : 0.18}
              stroke={corPonto}
              strokeWidth={atual ? "1.5" : "1.1"}
              opacity={semExpediente ? 0.7 : 0.95}
            />
          );
        })}
      </g>
    </motion.g>
  );
}
