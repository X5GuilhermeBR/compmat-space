import { LOCAL_SALA, NUMERO_SALA, REGRAS_SALA, SEMESTRE } from "../config/app";
import { TURNOS, TURNO_INFO } from "../domain/tipos";
import { Botao } from "../components/ui";

export function Convivencia({ aoAbrirAnexos }: { aoAbrirAnexos: () => void }) {
  return (
    <main className="mx-auto max-w-7xl space-y-4 px-3 pb-8 pt-3 sm:px-6 sm:pt-4">
      <div className="min-w-0">
        <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">Convivência</h1>
        <p className="mt-0.5 text-xs text-suave">
          {NUMERO_SALA} · Semestre {SEMESTRE.rotulo}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-6">
          <div className="mb-3 text-xs font-semibold uppercase tracking-wide text-destaque">
            Boa convivência
          </div>
          <ul className="space-y-2.5">
            {REGRAS_SALA.map((regra) => (
              <li
                key={regra}
                className="flex items-start gap-3 rounded-2xl bg-surface-2/60 px-4 py-3 text-sm leading-relaxed"
              >
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-destaque" aria-hidden />
                <span>{regra}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-destaque">
              Localização e horários
            </div>
            <div className="mt-1.5 text-sm font-semibold">{NUMERO_SALA}</div>
            <p className="mt-1 text-xs leading-relaxed text-suave">{LOCAL_SALA}</p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {TURNOS.map((t) => (
                <div key={t} className="rounded-xl bg-surface-2/70 p-2.5 text-center ring-1 ring-borda">
                  <div className="text-xs font-semibold">{TURNO_INFO[t].rotulo}</div>
                  <div className="mt-0.5 text-[11px] text-suave">{TURNO_INFO[t].horario}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
            <div className="text-sm font-semibold">Regulamento e documentos</div>
            <p className="mt-1 text-xs leading-relaxed text-suave">
              Consulte as normas oficiais do PPG-CompMat na seção de Anexos.
            </p>
            <Botao tamanho="sm" className="mt-3 w-full" onClick={aoAbrirAnexos}>
              Ver anexos
            </Botao>
          </section>
        </aside>
      </div>
    </main>
  );
}
