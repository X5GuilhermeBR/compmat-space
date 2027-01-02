import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { SEMESTRE } from "../config/app";
import { formatarDataExtenso } from "../domain/datas";
import { podeGerenciar } from "../domain/regras";
import { baiaDoDiscente, datasFuturas, descreverRegra, ocupacaoEm } from "../domain/reservas";
import {
  NIVEL_ROTULO,
  TURNOS,
  TURNO_INFO,
  type DataISO,
  type Reserva,
  type Turno,
  type Usuario,
} from "../domain/tipos";
import { useCancelar } from "../lib/consultas";
import { DialogoRemoverAgenda, type PedidoRemocao } from "./MinhasReservas";
import { Avatar, Botao, cx, Dialogo, IconeMais, useToast } from "./ui";

export function PainelBaia({
  baia,
  data,
  turnoSelecionado,
  diaLetivo,
  reservas,
  usuario,
  hoje,
  aoFechar,
  aoReservar,
}: {
  baia: number | null;
  data: DataISO;
  turnoSelecionado: Turno;
  diaLetivo: boolean;
  reservas: Reserva[];
  usuario: Usuario;
  hoje: DataISO;
  aoFechar: () => void;
  aoReservar: (baia: number, turno: Turno) => void;
}) {
  const minhaBaia = baiaDoDiscente(reservas, usuario.email, SEMESTRE, hoje);
  const [remover, setRemover] = useState<PedidoRemocao | null>(null);
  const podeReservarAqui = baia !== null && (usuario.admin || minhaBaia === null || minhaBaia === baia);

  return (
    <Dialogo
      aberto={baia !== null}
      aoFechar={aoFechar}
      lado="direita"
      titulo={<span className="text-2xl">Mesa {baia}</span>}
      subtitulo={
        <span className="inline-block first-letter:uppercase">{formatarDataExtenso(data)}</span>
      }
    >
      {baia !== null && (
        <div className="space-y-3 pt-2">
          {!diaLetivo && (
            <p className="rounded-2xl bg-surface-2 p-4 text-sm text-suave">Sem expediente neste dia.</p>
          )}
          {diaLetivo &&
            TURNOS.map((t, i) => (
              <motion.div
                key={t}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 + i * 0.05 }}
              >
                <CartaoTurno
                  turno={t}
                  destacado={t === turnoSelecionado}
                  ocupante={ocupacaoEm(reservas, SEMESTRE, data, t).get(baia)}
                  data={data}
                  usuario={usuario}
                  hoje={hoje}
                  podeReservar={podeReservarAqui && data >= hoje}
                  aoReservar={() => aoReservar(baia, t)}
                  aoCancelar={(datas) => setRemover({ mesa: baia, datas })}
                />
              </motion.div>
            ))}
          {diaLetivo && !podeReservarAqui && minhaBaia !== null && (
            <p className="px-1 pt-1 text-xs text-suave">
              Você usa a mesa {minhaBaia} neste semestre. Cada discente usa uma única mesa.
            </p>
          )}
        </div>
      )}
      <DialogoRemoverAgenda pedido={remover} aoFechar={() => setRemover(null)} />
    </Dialogo>
  );
}

function CartaoTurno({
  turno,
  destacado,
  ocupante,
  data,
  usuario,
  hoje,
  podeReservar,
  aoReservar,
  aoCancelar,
}: {
  turno: Turno;
  destacado: boolean;
  ocupante?: Reserva;
  data: DataISO;
  usuario: Usuario;
  hoje: DataISO;
  podeReservar: boolean;
  aoReservar: () => void;
  /** Só para a própria reserva: depois de cancelar, oferece tirar do Google Agenda. */
  aoCancelar: (datas?: DataISO[]) => void;
}) {
  const toast = useToast();
  const cancelar = useCancelar();
  const [confirmando, setConfirmando] = useState<"dia" | "tudo" | null>(null);
  const meu = ocupante?.emailDiscente === usuario.email;
  const gerenciavel = ocupante && podeGerenciar(usuario, ocupante) && data >= hoje;

  const executar = async () => {
    if (!ocupante || !confirmando) return;
    try {
      await cancelar.mutateAsync({ id: ocupante.id, datas: confirmando === "dia" ? [data] : undefined });
      toast(confirmando === "dia" ? "Dia cancelado" : "Reserva cancelada");
      if (meu) aoCancelar(confirmando === "dia" ? [data] : undefined);
      setConfirmando(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível cancelar", "erro");
    }
  };

  return (
    <div
      className={cx(
        "rounded-2xl border p-4 transition",
        destacado ? "border-destaque/40 bg-destaque-suave/40" : "border-borda",
      )}
    >
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold">{TURNO_INFO[turno].rotulo}</span>
        <span className="text-xs text-suave">{TURNO_INFO[turno].horario}</span>
      </div>
      {ocupante ? (
        <div className="mt-3">
          <div className="flex items-center gap-3">
            <Avatar nome={ocupante.nomeDiscente} foto={ocupante.fotoDiscente} cor={ocupante.nivel} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 truncate text-sm font-medium">
                {ocupante.nomeDiscente}
                {meu && (
                  <span className="rounded-full bg-destaque px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    Você
                  </span>
                )}
              </div>
              <div className="truncate text-xs text-suave">
                {NIVEL_ROTULO[ocupante.nivel]}
                {ocupante.orientador && ` · ${ocupante.orientador}`}
              </div>
            </div>
          </div>
          <div className="mt-2 text-xs text-suave">{descreverRegra(ocupante.regra)}</div>
          {gerenciavel && (
            <AnimatePresence mode="wait" initial={false}>
              {confirmando ? (
                <motion.div
                  key="conf"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 rounded-xl bg-perigo-suave p-3"
                >
                  <p className="text-xs text-texto">
                    {confirmando === "dia"
                      ? "Cancelar só este dia? Os outros dias continuam reservados."
                      : `Cancelar os ${datasFuturas(ocupante, SEMESTRE, hoje).length} dias futuros desta reserva?`}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Botao
                      tamanho="sm"
                      variante="perigo"
                      className="bg-perigo text-white"
                      onClick={executar}
                      carregando={cancelar.isPending}
                    >
                      Sim, cancelar
                    </Botao>
                    <Botao tamanho="sm" variante="fantasma" onClick={() => setConfirmando(null)}>
                      Não
                    </Botao>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="acoes"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="mt-3 flex flex-wrap gap-2"
                >
                  <Botao tamanho="sm" variante="secundario" onClick={() => setConfirmando("dia")}>
                    Cancelar este dia
                  </Botao>
                  <Botao tamanho="sm" variante="perigo" onClick={() => setConfirmando("tudo")}>
                    Cancelar reserva
                  </Botao>
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm text-suave">
            <span className="size-2 rounded-full border border-borda-forte" />
            Livre
          </span>
          {podeReservar && (
            <Botao tamanho="sm" variante="primario" onClick={aoReservar}>
              <IconeMais className="size-3.5" />
              Reservar
            </Botao>
          )}
        </div>
      )}
    </div>
  );
}
