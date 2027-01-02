import { useEffect, useRef, useState } from "react";
import type { SecaoApp } from "../components/Cabecalho";
import { SEMESTRE } from "../config/app";
import { TURNOS, type DataISO, type Turno } from "../domain/tipos";

export interface SelecaoDataTurno {
  data: DataISO;
  turno: Turno;
}

function lerSelecaoUrl(): SelecaoDataTurno | null {
  const p = new URLSearchParams(window.location.search);
  const data = p.get("data");
  const turno = p.get("turno") as Turno | null;
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data < SEMESTRE.inicio || data > SEMESTRE.fim) {
    return null;
  }
  return { data, turno: turno && TURNOS.includes(turno) ? turno : "manha" };
}

function lerSecaoUrl(): { secao: SecaoApp; docId: string | null } {
  const p = new URLSearchParams(window.location.search);
  const bruto = p.get("secao");
  const secao: SecaoApp =
    bruto === "anexos"
      ? "anexos"
      : bruto === "inscricao"
        ? "inscricao"
        : bruto === "calendario"
          ? "calendario"
          : bruto === "convivencia"
            ? "convivencia"
            : "mapa";
  return { secao, docId: secao === "anexos" ? p.get("doc") : null };
}

function montarQueryString(
  selecao: SelecaoDataTurno | null,
  secao: SecaoApp,
  docId: string | null,
): string {
  const p = new URLSearchParams(window.location.search);
  if (selecao) {
    p.set("data", selecao.data);
    p.set("turno", selecao.turno);
  } else {
    p.delete("data");
    p.delete("turno");
  }
  if (secao === "anexos") {
    p.set("secao", "anexos");
    if (docId) p.set("doc", docId);
    else p.delete("doc");
  } else if (secao === "inscricao" || secao === "calendario" || secao === "convivencia") {
    p.set("secao", secao);
    p.delete("doc");
  } else {
    p.delete("secao");
    p.delete("doc");
  }
  const qs = p.toString();
  return `${window.location.pathname}${qs ? `?${qs}` : ""}`;
}

/**
 * Sincroniza seção ativa, anexo aberto e seleção de data/turno com a URL,
 * preservando a navegação natural pelo botão Voltar do navegador.
 */
export function useNavegacaoUrl() {
  const [selecao, setSelecao] = useState<SelecaoDataTurno | null>(lerSelecaoUrl);
  const [inicial] = useState(lerSecaoUrl);
  const [secao, setSecao] = useState<SecaoApp>(inicial.secao);
  const [docId, setDocId] = useState<string | null>(inicial.docId);
  const secaoAnterior = useRef<SecaoApp>(inicial.secao);
  const vindoDePopState = useRef(false);

  useEffect(() => {
    if (vindoDePopState.current) {
      vindoDePopState.current = false;
      secaoAnterior.current = secao;
      return;
    }
    const url = montarQueryString(selecao, secao, docId);
    if (secaoAnterior.current !== secao) {
      window.history.pushState(null, "", url);
      secaoAnterior.current = secao;
    } else {
      window.history.replaceState(null, "", url);
    }
  }, [selecao, secao, docId]);

  useEffect(() => {
    const aoVoltarHistorico = () => {
      vindoDePopState.current = true;
      const novaSecao = lerSecaoUrl();
      setSecao(novaSecao.secao);
      setDocId(novaSecao.docId);
      setSelecao(lerSelecaoUrl());
    };
    window.addEventListener("popstate", aoVoltarHistorico);
    return () => window.removeEventListener("popstate", aoVoltarHistorico);
  }, []);

  return { selecao, setSelecao, secao, setSecao, docId, setDocId };
}
