import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { SEMESTRE } from "../config/app";
import { formatarDataCurta } from "../domain/datas";
import { datasFuturas, descreverRegra, descreverTurnos } from "../domain/reservas";
import type { DataISO, Reserva, Usuario } from "../domain/tipos";
import { linksDaReserva } from "../lib/agenda";
import { useCancelar } from "../lib/consultas";
import { CalendarioSemestre } from "./CalendarioSemestre";
import { Botao, BotaoAgenda, cx, Dialogo, IconeMais, useToast } from "./ui";

export function MinhasReservas({
  aberto,
  aoFechar,
  reservas,
  usuario,
  hoje,
  aoNovaReserva,
}: {
  aberto: boolean;
  aoFechar: () => void;
  reservas: Reserva[];
  usuario: Usuario;
  hoje: DataISO;
  aoNovaReserva: () => void;
}) {
  const minhas = reservas
    .filter((r) => r.emailDiscente === usuario.email && datasFuturas(r, SEMESTRE, hoje).length > 0)
    .sort((a, b) => datasFuturas(a, SEMESTRE, hoje)[0].localeCompare(datasFuturas(b, SEMESTRE, hoje)[0]));

  return (
    <Dialogo aberto={aberto} aoFechar={aoFechar} lado="direita" titulo="Minhas reservas" subtitulo={`Semestre ${SEMESTRE.rotulo}`}>
      <div className="space-y-3 pt-2">
        <AnimatePresence initial={false}>
          {minhas.map((r) => (
            <motion.div key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0, marginTop: 0 }}>
              <CartaoReserva reserva={r} hoje={hoje} />
            </motion.div>
          ))}
        </AnimatePresence>
        {minhas.length === 0 && (
          <div className="rounded-2xl border border-dashed border-borda-forte p-8 text-center">
            <p className="text-sm font-medium">Você ainda não tem reserva</p>
            <p className="mt-1 text-sm text-suave">Escolha uma mesa e os dias que vai usar no semestre.</p>
            <Botao variante="primario" className="mt-4" onClick={aoNovaReserva}>
              <IconeMais />
              Reservar mesa
            </Botao>
          </div>
        )}
        {minhas.length > 0 && (
          <Botao variante="secundario" className="w-full" onClick={aoNovaReserva}>
            <IconeMais />
            Adicionar dias ou turnos
          </Botao>
        )}
      </div>
    </Dialogo>
  );
}

function CartaoReserva({ reserva, hoje }: { reserva: Reserva; hoje: DataISO }) {
  const toast = useToast();
  const cancelar = useCancelar();
  const [modo, setModo] = useState<"normal" | "dias" | "tudo">("normal");
  const [selecionadas, setSelecionadas] = useState<DataISO[]>([]);
  const futuras = datasFuturas(reserva, SEMESTRE, hoje);

  const executar = async (datas?: DataISO[]) => {
    try {
      await cancelar.mutateAsync({ id: reserva.id, datas });
      toast(datas ? `${datas.length} ${datas.length === 1 ? "dia cancelado" : "dias cancelados"}` : "Reserva cancelada");
      setModo("normal");
      setSelecionadas([]);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível cancelar", "erro");
    }
  };

  return (
    <div className="rounded-2xl border border-borda p-4">
      <div className="flex items-start gap-4">
        <div className={cx("grid size-14 shrink-0 place-items-center rounded-2xl text-xl font-semibold", reserva.nivel === "mestrado" ? "bg-mestrado-suave text-mestrado" : "bg-doutorado-suave text-doutorado")}>
          {reserva.baia}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{descreverTurnos(reserva.turnos)}</div>
          <div className="text-xs text-suave">{descreverRegra(reserva.regra)}</div>
          <div className="mt-2 text-xs">
            <span className="text-suave">Próximos: </span>
            {futuras.slice(0, 4).map(formatarDataCurta).join(", ")}
            {futuras.length > 4 && <span className="text-suave"> +{futuras.length - 4}</span>}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-2">
        {linksDaReserva(reserva.baia, reserva.turnos, futuras).map((a) => (
          <BotaoAgenda key={a.href} rotulo={a.rotulo} href={a.href} className="w-full" />
        ))}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {modo === "normal" && (
          <motion.div key="n" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4 flex gap-2">
            <Botao tamanho="sm" onClick={() => setModo("dias")}>
              Cancelar dias
            </Botao>
            <Botao tamanho="sm" variante="perigo" onClick={() => setModo("tudo")}>
              Cancelar reserva
            </Botao>
          </motion.div>
        )}
        {modo === "tudo" && (
          <motion.div key="t" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden">
            <div className="rounded-xl bg-perigo-suave p-3">
              <p className="text-xs">
                Cancelar os {futuras.length} dias futuros da mesa {reserva.baia}? Dias que já passaram ficam no histórico.
              </p>
              <div className="mt-2 flex gap-2">
                <Botao tamanho="sm" variante="perigo" className="bg-perigo text-white" carregando={cancelar.isPending} onClick={() => executar()}>
                  Sim, cancelar
                </Botao>
                <Botao tamanho="sm" variante="fantasma" onClick={() => setModo("normal")}>
                  Não
                </Botao>
              </div>
            </div>
          </motion.div>
        )}
        {modo === "dias" && (
          <motion.div key="d" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden">
            <p className="mb-3 text-xs text-suave">Toque nos dias que você não vai usar.</p>
            <CalendarioSemestre
              inicio={hoje > SEMESTRE.inicio ? hoje : SEMESTRE.inicio}
              estado={(d) => (selecionadas.includes(d) ? "selecionado" : futuras.includes(d) ? "marcado" : "inativo")}
              aoClicar={(d) => futuras.includes(d) && setSelecionadas((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]))}
            />
            <div className="mt-4 flex gap-2">
              <Botao
                tamanho="sm"
                variante="perigo"
                className="bg-perigo text-white"
                disabled={!selecionadas.length}
                carregando={cancelar.isPending}
                onClick={() => executar(selecionadas)}
              >
                Cancelar {selecionadas.length || ""} {selecionadas.length === 1 ? "dia" : "dias"}
              </Botao>
              <Botao
                tamanho="sm"
                variante="fantasma"
                onClick={() => {
                  setModo("normal");
                  setSelecionadas([]);
                }}
              >
                Voltar
              </Botao>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
