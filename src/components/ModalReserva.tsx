import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NUMERO_SALA, SEMESTRE } from "../config/app";
import { NUMEROS_BAIAS } from "../config/planta";
import { formatarDataCurta, diaSemana } from "../domain/datas";
import {
  ErroRegra,
  MENSAGEM_LIMITE,
  MAX_RESERVAS_ATIVAS,
  planejarReserva,
  type PedidoReserva,
  type PlanoReserva,
} from "../domain/regras";
import {
  baiaDoDiscente,
  conflitos,
  datasFuturas,
  descreverRegra,
  descreverTurnos,
  expandirRegra,
  reservasAtivasDe,
} from "../domain/reservas";
import {
  MODO_ROTULO,
  NIVEL_ROTULO,
  TURNOS,
  TURNO_INFO,
  type DataISO,
  type DiaSemana,
  type ModoRegra,
  type Nivel,
  type Regra,
  type Reserva,
  type Turno,
  type Usuario,
} from "../domain/tipos";
import { linksDaReserva } from "../lib/agenda";
import { useOrientadores, useReservar, useUsuariosHabilitados } from "../lib/consultas";
import { CalendarioSemestre } from "./CalendarioSemestre";
import {
  Alerta,
  Avatar,
  Botao,
  Campo,
  classeInput,
  cx,
  Dialogo,
  IconeCheck,
  Segmentado,
  useToast,
} from "./ui";

export interface InicioReserva {
  baia?: number;
  turno?: Turno;
  data?: DataISO;
}

const PASSOS = ["Quem", "Onde e quando", "Confirmar"];
const DIAS_UTEIS: DiaSemana[] = [1, 2, 3, 4, 5];
const MODOS: ModoRegra[] = ["semana", "periodo", "intervalo", "avulsas", "unico"];

export function ModalReserva({
  aberto,
  aoFechar,
  aoReservar,
  usuario,
  reservas,
  hoje,
  inicio,
}: {
  aberto: boolean;
  aoFechar: () => void;
  aoReservar: (baia: number) => void;
  usuario: Usuario;
  reservas: Reserva[];
  hoje: DataISO;
  inicio: InicioReserva;
}) {
  const toast = useToast();
  const reservar = useReservar();
  const habilitados = useUsuariosHabilitados(usuario.admin);
  const orientadores = useOrientadores(aberto);
  const listaOrientadores = orientadores.data ?? [];
  const primeiroDia = hoje > SEMESTRE.inicio ? hoje : SEMESTRE.inicio;

  const [passo, setPasso] = useState(0);
  const [direcao, setDirecao] = useState(1);
  const [email, setEmail] = useState(usuario.email);
  /** Nome e foto do cadastro: a pessoa não edita o próprio nome, para ninguém se passar por outra. */
  const [nome, setNome] = useState("");
  const [foto, setFoto] = useState<string | undefined>(undefined);
  const [nivel, setNivel] = useState<Nivel | null>(null);
  const [orientador, setOrientador] = useState("");
  const [baia, setBaia] = useState<number | null>(null);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [modo, setModo] = useState<ModoRegra>("semana");
  const [data, setData] = useState(primeiroDia);
  const [avulsas, setAvulsas] = useState<DataISO[]>([]);
  const [de, setDe] = useState(primeiroDia);
  const [ate, setAte] = useState(SEMESTRE.fim);
  const [dias, setDias] = useState<DiaSemana[]>([1, 3]);
  const [intervalo, setIntervalo] = useState(2);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [buscaPessoa, setBuscaPessoa] = useState("");

  const abertoAnterior = useRef(false);

  const preencherDiscente = useCallback(
    (alvo: string, nomeCadastro: string, fotoCadastro?: string) => {
      const ultima = [...reservas].reverse().find((r) => r.emailDiscente === alvo);
      setEmail(alvo);
      setNome(nomeCadastro);
      setFoto(fotoCadastro);
      setNivel(ultima?.nivel ?? null);
      setOrientador(ultima?.orientador ?? "");
      const travada = baiaDoDiscente(reservas, alvo, SEMESTRE, hoje);
      if (travada) setBaia(travada);
    },
    [reservas, hoje],
  );

  useEffect(() => {
    if (!aberto) {
      abertoAnterior.current = false;
      return;
    }
    if (abertoAnterior.current) return;
    abertoAnterior.current = true;
    setPasso(0);
    setErroEnvio(null);
    setBuscaPessoa("");
    preencherDiscente(usuario.email, usuario.nome, usuario.foto);
    setBaia(baiaDoDiscente(reservas, usuario.email, SEMESTRE, hoje) ?? inicio.baia ?? null);
    setTurnos(inicio.turno ? [inicio.turno] : []);
    const base = inicio.data && inicio.data >= primeiroDia ? inicio.data : primeiroDia;
    setModo("semana");
    setDe(base);
    setAte(SEMESTRE.fim);
    setData(base);
    setAvulsas(inicio.data && inicio.data >= primeiroDia ? [inicio.data] : []);
    const dia = diaSemana(base);
    setDias(DIAS_UTEIS.includes(dia) ? [dia] : [1, 3]);
  }, [
    aberto,
    hoje,
    inicio.baia,
    inicio.data,
    inicio.turno,
    preencherDiscente,
    primeiroDia,
    reservas,
    usuario.email,
    usuario.foto,
    usuario.nome,
  ]);

  const baiaTravada = baiaDoDiscente(reservas, email, SEMESTRE, hoje);

  const regra: Regra = useMemo(() => {
    switch (modo) {
      case "unico":
        return { modo, data };
      case "avulsas":
        return { modo, datas: avulsas };
      case "periodo":
        return { modo, inicio: de, fim: ate };
      case "semana":
        return { modo, inicio: de, fim: ate, diasSemana: dias };
      case "intervalo":
        return { modo, inicio: de, fim: ate, intervalo };
    }
  }, [modo, data, avulsas, de, ate, dias, intervalo]);

  const datas = useMemo(() => expandirRegra(regra, SEMESTRE).filter((d) => d >= hoje), [regra, hoje]);

  // Com lista fechada, um orientador antigo digitado à mão (fora da lista) não vai junto.
  const orientadorValido =
    listaOrientadores.length && !listaOrientadores.includes(orientador)
      ? undefined
      : orientador || undefined;
  const pedido: PedidoReserva | null = useMemo(
    () =>
      baia && nivel
        ? {
            emailDiscente: email,
            nomeDiscente: nome,
            nivel,
            orientador: orientadorValido,
            baia,
            turnos,
            regra,
            aceitarParcial: true,
          }
        : null,
    [baia, email, nivel, nome, orientadorValido, regra, turnos],
  );

  const resultado = useMemo((): { plano?: PlanoReserva; erro?: string } => {
    if (!pedido || passo < 2) return {};
    try {
      const usuarios = usuario.admin ? (habilitados.data ?? []) : [usuario];
      return {
        plano: planejarReserva(pedido, { autor: usuario, usuarios, reservas, semestre: SEMESTRE, hoje }),
      };
    } catch (e) {
      return { erro: e instanceof ErroRegra ? e.message : "Não foi possível montar a reserva." };
    }
  }, [passo, pedido, usuario, habilitados.data, reservas, hoje]);

  const conflitosPorBaia = useMemo(() => {
    const mapa = new Map<number, number>();
    if (!turnos.length || !datas.length) return mapa;
    for (const n of NUMEROS_BAIAS)
      mapa.set(
        n,
        new Set(conflitos({ baia: n, turnos, datas }, reservas, SEMESTRE).map((c) => c.data)).size,
      );
    return mapa;
  }, [reservas, turnos, datas]);

  // discentes têm no máximo MAX_RESERVAS_ATIVAS reservas com dias pela frente; avisa antes de preencher tudo
  const limiteAtingido =
    !usuario.admin &&
    reservasAtivasDe(reservas, usuario.email, SEMESTRE, hoje).length >= MAX_RESERVAS_ATIVAS;
  const passo1Ok = !limiteAtingido && nome.trim().length > 1 && !!nivel && (!usuario.admin || !!email);
  const passo2Ok = !!baia && turnos.length > 0 && datas.length > 0;

  const ir = (p: number) => {
    setDirecao(p > passo ? 1 : -1);
    setErroEnvio(null);
    setPasso(p);
  };

  const confirmar = async () => {
    if (!pedido || !resultado.plano) return;
    setErroEnvio(null);
    try {
      const r = await reservar.mutateAsync({
        ...pedido,
        aceitarParcial: resultado.plano.ocupadas.length > 0,
      });
      const total = resultado.plano.datas.length;
      // para a própria reserva, oferece colocar os turnos no Google Agenda
      const agenda =
        r.reserva.emailDiscente === usuario.email
          ? linksDaReserva(r.reserva.baia, r.reserva.turnos, datasFuturas(r.reserva, SEMESTRE, hoje))
          : undefined;
      toast(
        `Mesa ${r.reserva.baia} reservada · ${total} ${total === 1 ? "dia" : "dias"}`,
        "sucesso",
        agenda,
      );
      aoReservar(r.reserva.baia);
      aoFechar();
    } catch (e) {
      setErroEnvio(e instanceof Error ? e.message : "Não foi possível reservar.");
    }
  };

  const pessoas = (habilitados.data ?? []).filter(
    (u) =>
      !buscaPessoa ||
      u.nome.toLowerCase().includes(buscaPessoa.toLowerCase()) ||
      u.email.includes(buscaPessoa.toLowerCase()),
  );

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={aoFechar}
      largura="max-w-xl"
      titulo="Reservar mesa"
      subtitulo={<Etapas atual={passo} />}
      rodape={
        <div className="flex items-center justify-between gap-3">
          <Botao variante="fantasma" onClick={() => (passo === 0 ? aoFechar() : ir(passo - 1))}>
            {passo === 0 ? "Cancelar" : "Voltar"}
          </Botao>
          {passo < 2 ? (
            <Botao
              variante="primario"
              disabled={passo === 0 ? !passo1Ok : !passo2Ok}
              onClick={() => ir(passo + 1)}
            >
              Continuar
            </Botao>
          ) : resultado.plano && resultado.plano.ocupadas.length > 0 ? (
            <div className="flex flex-wrap justify-end gap-2">
              <Botao variante="secundario" onClick={() => ir(1)}>
                <span className="sm:hidden">Outra mesa</span>
                <span className="hidden sm:inline">Escolher outra mesa</span>
              </Botao>
              <Botao variante="primario" onClick={confirmar} carregando={reservar.isPending}>
                Reservar só as livres
              </Botao>
            </div>
          ) : (
            <Botao
              variante="primario"
              disabled={!resultado.plano}
              onClick={confirmar}
              carregando={reservar.isPending}
            >
              Confirmar reserva
            </Botao>
          )}
        </div>
      }
    >
      <AnimatePresence mode="wait" custom={direcao} initial={false}>
        <motion.div
          key={passo}
          custom={direcao}
          initial={{ opacity: 0, x: 24 * direcao }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 * direcao }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-5 pt-2"
        >
          {passo === 0 && (
            <>
              {limiteAtingido && <Alerta tipo="aviso">{MENSAGEM_LIMITE}</Alerta>}
              {usuario.admin && (
                <Campo rotulo="Reservar para" dica="Só usuários já cadastrados e liberados.">
                  <input
                    className={cx(classeInput, "mb-2")}
                    placeholder="Buscar por nome ou e-mail"
                    value={buscaPessoa}
                    onChange={(e) => setBuscaPessoa(e.target.value)}
                  />
                  <div className="max-h-44 overflow-y-auto rounded-xl border border-borda">
                    {habilitados.isLoading && <div className="p-3 text-sm text-suave">Carregando…</div>}
                    {pessoas.map((u) => (
                      <button
                        key={u.email}
                        type="button"
                        onClick={() => preencherDiscente(u.email, u.nome, u.foto)}
                        className={cx(
                          "flex w-full cursor-pointer items-center justify-between gap-3 border-b border-borda px-3 py-2 text-left text-sm last:border-0 transition",
                          u.email === email ? "bg-destaque-suave" : "hover:bg-surface-2",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{u.nome}</span>
                          <span className="block truncate text-xs text-suave">{u.email}</span>
                        </span>
                        {u.email === email && <IconeCheck className="size-4 text-destaque" />}
                      </button>
                    ))}
                  </div>
                </Campo>
              )}
              <Campo
                rotulo={email === usuario.email ? "Reservando como" : "Reservando para"}
                dica="O nome vem da conta Google cadastrada e não pode ser alterado aqui."
              >
                <div className="flex items-center gap-3 rounded-xl border border-borda bg-surface-2/60 px-3 py-2.5">
                  <Avatar nome={nome || email} foto={foto} cor={nivel ?? "destaque"} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{nome}</span>
                    <span className="block truncate text-xs text-suave">{email}</span>
                  </span>
                  {email === usuario.email && (
                    <span className="ml-auto rounded-full bg-destaque px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      Você
                    </span>
                  )}
                </div>
              </Campo>
              <Campo rotulo="Nível">
                <Segmentado
                  id="nivel"
                  valor={nivel ?? ("" as Nivel)}
                  aoMudar={setNivel}
                  opcoes={(["mestrado", "doutorado"] as Nivel[]).map((n) => ({
                    valor: n,
                    rotulo: (
                      <span className="inline-flex items-center gap-2">
                        <span
                          className={cx(
                            "size-2 rounded-full",
                            n === "mestrado" ? "bg-mestrado" : "bg-doutorado",
                          )}
                        />
                        {NIVEL_ROTULO[n]}
                      </span>
                    ),
                  }))}
                />
              </Campo>
              <Campo rotulo="Orientador(a)" opcional>
                {listaOrientadores.length > 0 ? (
                  <select
                    className={cx(classeInput, "cursor-pointer appearance-auto")}
                    value={listaOrientadores.includes(orientador) ? orientador : ""}
                    onChange={(e) => setOrientador(e.target.value)}
                  >
                    <option value="">Não informar</option>
                    {listaOrientadores.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : orientadores.isLoading ? (
                  <div className={cx(classeInput, "flex items-center text-suave")}>Carregando…</div>
                ) : (
                  <input
                    className={classeInput}
                    value={orientador}
                    onChange={(e) => setOrientador(e.target.value)}
                    placeholder="Ex.: Prof.ª Helena Duarte"
                  />
                )}
              </Campo>
            </>
          )}

          {passo === 1 && (
            <>
              <Campo rotulo="Turnos">
                <div className="grid grid-cols-3 gap-2">
                  {TURNOS.map((t) => {
                    const ativo = turnos.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() =>
                          setTurnos((atual) =>
                            ativo
                              ? atual.filter((x) => x !== t)
                              : TURNOS.filter((x) => x === t || atual.includes(x)),
                          )
                        }
                        className={cx(
                          "relative cursor-pointer rounded-2xl border p-3 text-left transition",
                          ativo
                            ? "border-destaque bg-destaque-suave"
                            : "border-borda hover:border-borda-forte",
                        )}
                      >
                        <span className="block text-sm font-semibold">{TURNO_INFO[t].rotulo}</span>
                        <span className="block text-xs text-suave">{TURNO_INFO[t].horario}</span>
                        <AnimatePresence>
                          {ativo && (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              exit={{ scale: 0 }}
                              className="absolute right-2.5 top-2.5 grid size-5 place-items-center rounded-full bg-destaque text-white"
                            >
                              <IconeCheck className="size-3" />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </button>
                    );
                  })}
                </div>
              </Campo>

              <Campo rotulo="Quando">
                <div className="-mx-1 flex flex-wrap gap-1.5">
                  {MODOS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModo(m)}
                      className={cx(
                        "cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-medium transition",
                        modo === m
                          ? "bg-texto text-[var(--surface)]"
                          : "bg-surface-2 text-suave hover:text-texto",
                      )}
                    >
                      {MODO_ROTULO[m]}
                    </button>
                  ))}
                </div>
              </Campo>

              <motion.div layout className="space-y-4 rounded-2xl bg-surface-2/60 p-4">
                {modo === "unico" && (
                  <Campo rotulo="Data">
                    <input
                      type="date"
                      className={classeInput}
                      min={primeiroDia}
                      max={SEMESTRE.fim}
                      value={data}
                      onChange={(e) => setData(e.target.value)}
                    />
                  </Campo>
                )}
                {modo === "avulsas" && (
                  <div>
                    <p className="mb-3 text-sm text-suave">Toque nos dias que você vai usar.</p>
                    <CalendarioSemestre
                      estado={(d) =>
                        d < hoje ? "inativo" : avulsas.includes(d) ? "marcado" : "disponivel"
                      }
                      aoClicar={(d) =>
                        setAvulsas((a) => (a.includes(d) ? a.filter((x) => x !== d) : [...a, d].sort()))
                      }
                    />
                  </div>
                )}
                {(modo === "periodo" || modo === "semana" || modo === "intervalo") && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Campo rotulo="De">
                      <input
                        type="date"
                        className={classeInput}
                        min={primeiroDia}
                        max={SEMESTRE.fim}
                        value={de}
                        onChange={(e) => setDe(e.target.value)}
                      />
                    </Campo>
                    <Campo rotulo="Até">
                      <input
                        type="date"
                        className={classeInput}
                        min={de}
                        max={SEMESTRE.fim}
                        value={ate}
                        onChange={(e) => setAte(e.target.value)}
                      />
                    </Campo>
                  </div>
                )}
                {modo === "semana" && (
                  <Campo rotulo="Dias da semana">
                    <div className="grid grid-cols-5 gap-1.5">
                      {DIAS_UTEIS.map((d) => {
                        const ativo = dias.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            aria-pressed={ativo}
                            onClick={() =>
                              setDias((atual) =>
                                ativo ? atual.filter((x) => x !== d) : [...atual, d].sort(),
                              )
                            }
                            className={cx(
                              "h-10 cursor-pointer rounded-xl text-sm font-medium transition",
                              ativo
                                ? "bg-destaque text-white"
                                : "bg-surface text-suave ring-1 ring-borda hover:text-texto",
                            )}
                          >
                            {["", "Seg", "Ter", "Qua", "Qui", "Sex"][d]}
                          </button>
                        );
                      })}
                    </div>
                  </Campo>
                )}
                {modo === "intervalo" && (
                  <Campo
                    rotulo="Frequência"
                    dica="Conta só dias letivos: fins de semana e feriados são pulados."
                  >
                    <div className="flex items-center gap-3">
                      <Botao
                        tamanho="sm"
                        aria-label="Diminuir"
                        onClick={() => setIntervalo((n) => Math.max(2, n - 1))}
                      >
                        −
                      </Botao>
                      <span className="min-w-40 text-center text-sm font-medium">
                        {intervalo === 2 ? "Dia sim, dia não" : `A cada ${intervalo} dias`}
                      </span>
                      <Botao
                        tamanho="sm"
                        aria-label="Aumentar"
                        onClick={() => setIntervalo((n) => Math.min(10, n + 1))}
                      >
                        +
                      </Botao>
                    </div>
                  </Campo>
                )}
              </motion.div>

              <Campo
                rotulo="Mesa"
                dica={
                  baiaTravada
                    ? `${email === usuario.email ? "Você já usa" : `${nome || "Essa pessoa"} já usa`} a mesa ${baiaTravada} neste semestre.`
                    : "Em verde estão as mesas livres; em vermelho, as que já têm dias ocupados nesses turnos."
                }
              >
                <div className="grid grid-cols-7 gap-1.5">
                  {NUMEROS_BAIAS.map((n) => {
                    const ativo = baia === n;
                    const ocupados = conflitosPorBaia.get(n) ?? 0;
                    const bloqueada = baiaTravada !== null && baiaTravada !== n;
                    const cheia = datas.length > 0 && ocupados >= datas.length;
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={bloqueada || cheia}
                        onClick={() => setBaia(n)}
                        aria-pressed={ativo}
                        title={ocupados ? `${ocupados} de ${datas.length} dias ocupados` : "Livre"}
                        className={cx(
                          "relative h-10 cursor-pointer rounded-xl text-sm font-semibold tabular-nums transition disabled:cursor-not-allowed disabled:opacity-25",
                          ativo
                            ? "bg-destaque text-white shadow-md"
                            : ocupados > 0
                              ? "bg-ocupado-suave text-ocupado ring-1 ring-ocupado-borda hover:brightness-95"
                              : "bg-livre-suave text-livre ring-1 ring-livre-borda hover:brightness-95",
                        )}
                      >
                        {n}
                      </button>
                    );
                  })}
                </div>
              </Campo>

              <Resumo datas={datas.length} turnos={turnos.length} />
            </>
          )}

          {passo === 2 && pedido && (
            <>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-surface-2/60 p-4">
                <Info rotulo="Mesa" valor={String(pedido.baia)} grande />
                <Info
                  rotulo="Discente"
                  valor={`${pedido.nomeDiscente} · ${NIVEL_ROTULO[pedido.nivel]}`}
                />
                <Info rotulo="Turnos" valor={descreverTurnos(pedido.turnos)} />
                <Info rotulo="Quando" valor={descreverRegra(pedido.regra)} />
              </div>

              {resultado.erro && <Alerta tipo="erro">{resultado.erro}</Alerta>}

              {resultado.plano && (
                <>
                  {resultado.plano.ocupadas.length > 0 && (
                    <Alerta tipo="aviso">
                      <strong>
                        {resultado.plano.ocupadas.length}{" "}
                        {resultado.plano.ocupadas.length === 1
                          ? "data indisponível"
                          : "datas indisponíveis"}
                      </strong>{" "}
                      nessa mesa:{" "}
                      {resultado.plano.ocupadas.slice(0, 6).map(formatarDataCurta).join(", ")}
                      {resultado.plano.ocupadas.length > 6 &&
                        ` e mais ${resultado.plano.ocupadas.length - 6}`}
                      . Você pode reservar só as livres ou escolher outra mesa.
                    </Alerta>
                  )}
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <Resumo datas={resultado.plano.datas.length} turnos={pedido.turnos.length} />
                      <div className="flex gap-3 text-xs text-suave">
                        <Legenda classe="bg-destaque" texto="Reservado" />
                        {resultado.plano.ocupadas.length > 0 && (
                          <Legenda classe="bg-perigo-suave" texto="Ocupado" />
                        )}
                      </div>
                    </div>
                    <CalendarioSemestre
                      estado={(d) =>
                        resultado.plano!.datas.includes(d)
                          ? "marcado"
                          : resultado.plano!.ocupadas.includes(d)
                            ? "ocupado"
                            : "inativo"
                      }
                    />
                  </div>
                  <p className="rounded-2xl border border-borda bg-surface-2/50 px-3.5 py-2.5 text-xs leading-relaxed text-suave">
                    <strong className="font-medium text-texto">{NUMERO_SALA}:</strong> lembre-se de
                    deixar a mesa limpa ao sair, respeitar o horário do turno e usar fones de ouvido.
                  </p>
                </>
              )}
              {erroEnvio && <Alerta tipo="erro">{erroEnvio}</Alerta>}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </Dialogo>
  );
}

function Etapas({ atual }: { atual: number }) {
  return (
    <span className="mt-1 flex items-center gap-2">
      {PASSOS.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          <span
            className={cx(
              "flex items-center gap-1.5 text-xs font-medium transition-colors",
              i <= atual ? "text-texto" : "text-suave",
            )}
          >
            <span
              className={cx(
                "grid size-5 place-items-center rounded-full text-[10px] transition-colors",
                i < atual
                  ? "bg-destaque text-white"
                  : i === atual
                    ? "bg-texto text-[var(--surface)]"
                    : "bg-surface-2",
              )}
            >
              {i < atual ? <IconeCheck className="size-3" /> : i + 1}
            </span>
            <span className={cx(i !== atual && "hidden sm:inline")}>{p}</span>
          </span>
          {i < PASSOS.length - 1 && <span className="h-px w-4 bg-borda-forte" />}
        </span>
      ))}
    </span>
  );
}

function Resumo({ datas, turnos }: { datas: number; turnos: number }) {
  return (
    <motion.div layout className="text-sm">
      <span className="font-semibold tabular-nums">{datas}</span>{" "}
      <span className="text-suave">{datas === 1 ? "dia" : "dias"}</span>
      <span className="mx-1.5 text-suave">·</span>
      <span className="font-semibold tabular-nums">{datas * turnos}</span>{" "}
      <span className="text-suave">{datas * turnos === 1 ? "turno" : "turnos"}</span>
    </motion.div>
  );
}

function Info({ rotulo, valor, grande }: { rotulo: string; valor: string; grande?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] font-medium uppercase tracking-wide text-suave">{rotulo}</div>
      <div className={cx("font-semibold", grande ? "text-2xl leading-tight" : "text-sm")}>{valor}</div>
    </div>
  );
}

function Legenda({ classe, texto }: { classe: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cx("size-2.5 rounded-sm", classe)} />
      {texto}
    </span>
  );
}
