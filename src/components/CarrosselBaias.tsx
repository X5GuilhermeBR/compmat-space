import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { NUMEROS_BAIAS } from "../config/planta";
import { NIVEL_ROTULO, TURNOS, TURNO_INFO, type Turno } from "../domain/tipos";
import type { EstadoBaia } from "./Planta";
import { Avatar, cx, Segmentado } from "./ui";

type Filtro = "todas" | "livres";

/**
 * Versão para telefone da planta: as baias em ordem, num carrossel de duas linhas
 * que rola para o lado. Tocar numa mesa abre o mesmo painel da planta.
 */
export function CarrosselBaias({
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
  chaveAnimacao: string;
}) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const trilho = useRef<HTMLDivElement>(null);

  const livres = NUMEROS_BAIAS.filter((n) => !estados.get(n)?.ocupante).length;
  const numeros = useMemo(
    () =>
      [...NUMEROS_BAIAS]
        .sort((a, b) => a - b)
        .filter((n) => filtro === "todas" || !estados.get(n)?.ocupante),
    [estados, filtro],
  );

  // Ao buscar alguém (ou ao abrir), leva o carrossel até a baia encontrada ou até a sua.
  const alvo =
    numeros.find((n) => estados.get(n)?.destacada) ?? numeros.find((n) => estados.get(n)?.minha);
  useEffect(() => {
    if (alvo === undefined) return;
    const el = trilho.current?.querySelector<HTMLElement>(`[data-baia="${alvo}"]`);
    if (el && trilho.current) trilho.current.scrollTo({ left: el.offsetLeft - 16, behavior: "smooth" });
  }, [alvo]);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs text-suave sm:text-sm">
          {semExpediente ? (
            semExpediente
          ) : (
            <>
              <span className="font-semibold tabular-nums text-texto">{livres}</span>{" "}
              {livres === 1 ? "mesa livre" : "mesas livres"} · {TURNO_INFO[turno].rotulo.toLowerCase()}
            </>
          )}
        </p>
        <Segmentado
          id="filtro-carrossel"
          className="shrink-0"
          valor={filtro}
          aoMudar={setFiltro}
          opcoes={[
            { valor: "todas", rotulo: "Todas" },
            { valor: "livres", rotulo: "Livres" },
          ]}
        />
      </div>

      {numeros.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-surface-2 p-4 text-center text-sm text-suave">
          Nenhuma mesa livre neste turno.
        </p>
      ) : (
        <div
          ref={trilho}
          role="list"
          aria-label="Mesas"
          className="-mx-3 mt-2.5 grid snap-x snap-mandatory auto-cols-[minmax(6.4rem,30.5%)] grid-flow-col grid-rows-2 gap-2 overflow-x-auto scroll-px-3 px-3 pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {numeros.map((n, i) => (
            <CartaoBaia
              key={n}
              numero={n}
              indice={i}
              estado={estados.get(n)}
              desligado={!!semExpediente}
              chaveAnimacao={chaveAnimacao}
              aoEscolher={() => aoEscolher(n)}
            />
          ))}
        </div>
      )}
      {numeros.length > 4 && (
        <p className="mt-1 text-center text-[11px] text-suave">
          Arraste para o lado para ver mais mesas
        </p>
      )}
    </div>
  );
}

function CartaoBaia({
  numero,
  indice,
  estado,
  desligado,
  chaveAnimacao,
  aoEscolher,
}: {
  numero: number;
  indice: number;
  estado?: EstadoBaia;
  desligado: boolean;
  chaveAnimacao: string;
  aoEscolher: () => void;
}) {
  const ocupante = estado?.ocupante;
  return (
    <motion.button
      key={chaveAnimacao}
      role="listitem"
      type="button"
      data-baia={numero}
      onClick={aoEscolher}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: estado?.esmaecida || desligado ? 0.4 : 1, y: 0 }}
      transition={{ delay: Math.min(indice, 10) * 0.02 }}
      aria-label={`Mesa ${numero}${ocupante ? `, ocupada por ${ocupante.nomeDiscente}` : ", livre"}`}
      className={cx(
        "flex h-[5.4rem] snap-start flex-col justify-between rounded-xl p-2.5 text-left transition active:scale-[0.98]",
        desligado && "border border-borda-forte bg-surface",
        !desligado && ocupante && "border-[1.5px] border-ocupado-borda bg-ocupado-suave",
        !desligado && !ocupante && "border-[1.5px] border-livre-borda bg-livre-suave",
        estado?.minha && "outline-2 outline-offset-2 outline-dashed outline-destaque",
        estado?.destacada && "ring-4 ring-destaque/40",
      )}
    >
      <div className="flex items-center justify-between gap-1.5">
        <span
          className={cx(
            "text-base font-semibold tabular-nums leading-none tracking-tight",
            !desligado && (ocupante ? "text-ocupado" : "text-livre"),
          )}
        >
          {numero}
        </span>
        <span className="flex gap-0.5" aria-hidden>
          {TURNOS.map((t) => (
            <span
              key={t}
              className={cx(
                "size-1.5 rounded-full",
                desligado
                  ? "bg-borda-forte/60"
                  : estado?.turnosDoDia[t]
                    ? "bg-ocupado/75"
                    : "bg-livre/55",
              )}
            />
          ))}
        </span>
      </div>
      {ocupante ? (
        <div className="flex min-w-0 items-center gap-1.5">
          <Avatar nome={ocupante.nomeDiscente} foto={ocupante.fotoDiscente} cor="ocupado" tamanho="sm" />
          <div className="min-w-0">
            <div className="truncate text-xs font-medium leading-tight text-texto">
              {ocupante.nomeDiscente.split(/\s+/)[0]}
            </div>
            <div className="truncate text-[10px] leading-tight text-ocupado/90">
              {NIVEL_ROTULO[ocupante.nivel]}
            </div>
          </div>
        </div>
      ) : (
        <div>
          <div
            className={cx("text-xs font-medium leading-tight", desligado ? "text-suave" : "text-livre")}
          >
            Livre
          </div>
          <div
            className={cx(
              "truncate text-[10px] leading-tight",
              estado?.minha ? "font-medium text-destaque" : desligado ? "text-suave" : "text-livre/85",
            )}
          >
            {estado?.minha ? "Sua mesa" : "Reservar"}
          </div>
        </div>
      )}
    </motion.button>
  );
}
