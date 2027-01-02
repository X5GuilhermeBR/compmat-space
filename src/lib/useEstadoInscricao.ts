import { useEffect, useMemo, useState } from "react";
import { DISCIPLINAS_COMPMAT } from "../config/disciplinas";
import {
  COMPETENCIAS_INSCRICAO,
  COMPETENCIA_PADRAO,
  type CompetenciaInscricao,
  type DisciplinaSelecionada,
  type VinculoTipo,
} from "../domain/inscricao";

interface RascunhoSalvo {
  competencia?: CompetenciaInscricao;
  vinculo?: VinculoTipo;
  selecionadas?: { codigo: string; competencia: CompetenciaInscricao; aproveitamento: boolean }[];
}

interface EstadoRascunho {
  email: string;
  competencia: CompetenciaInscricao;
  vinculo: VinculoTipo;
  disciplinas: DisciplinaSelecionada[];
}

function chaveStorage(email: string): string {
  return `compmat:inscricao:${email.toLowerCase()}`;
}

function lerRascunho(email: string): EstadoRascunho {
  const padrao: EstadoRascunho = {
    email,
    competencia: COMPETENCIA_PADRAO,
    vinculo: "mestrado",
    disciplinas: [],
  };
  if (typeof window === "undefined") return padrao;

  try {
    const bruto = window.localStorage.getItem(chaveStorage(email));
    if (!bruto) return padrao;
    const dados = JSON.parse(bruto) as RascunhoSalvo;

    const competencia =
      dados.competencia && COMPETENCIAS_INSCRICAO.includes(dados.competencia)
        ? dados.competencia
        : COMPETENCIA_PADRAO;
    const vinculo: VinculoTipo = dados.vinculo === "doutorado" ? "doutorado" : "mestrado";

    const disciplinas: DisciplinaSelecionada[] = [];
    for (const item of dados.selecionadas ?? []) {
      const encontrada = DISCIPLINAS_COMPMAT.find(
        (d) => d.codigo === item.codigo && d.competencia === item.competencia,
      );
      if (
        encontrada &&
        !disciplinas.some(
          (d) => d.codigo === encontrada.codigo && d.competencia === encontrada.competencia,
        )
      ) {
        disciplinas.push({ ...encontrada, aproveitamento: Boolean(item.aproveitamento) });
      }
    }

    return { email, competencia, vinculo, disciplinas };
  } catch {
    return padrao;
  }
}

/**
 * Mantém a seleção de disciplinas, competência e vínculo persistida no navegador
 * por discente, evitando perda de dados ao recarregar a página.
 */
export function useEstadoInscricao(emailUsuario: string) {
  const [estadoInterno, setEstadoInterno] = useState<EstadoRascunho>(() => lerRascunho(emailUsuario));

  const estado = useMemo(
    () => (estadoInterno.email === emailUsuario ? estadoInterno : lerRascunho(emailUsuario)),
    [estadoInterno, emailUsuario],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const payload: RascunhoSalvo = {
        competencia: estado.competencia,
        vinculo: estado.vinculo,
        selecionadas: estado.disciplinas.map((d) => ({
          codigo: d.codigo,
          competencia: d.competencia,
          aproveitamento: d.aproveitamento,
        })),
      };
      window.localStorage.setItem(chaveStorage(emailUsuario), JSON.stringify(payload));
    } catch {
      // ignora bloqueio de storage
    }
  }, [emailUsuario, estado]);

  const qtdAtiva = useMemo(
    () => estado.disciplinas.filter((d) => d.competencia === estado.competencia).length,
    [estado.disciplinas, estado.competencia],
  );

  const atualizar = (parcial: Partial<Omit<EstadoRascunho, "email">>) => {
    setEstadoInterno((atual) => {
      const base = atual.email === emailUsuario ? atual : lerRascunho(emailUsuario);
      return { ...base, ...parcial };
    });
  };

  return {
    competencia: estado.competencia,
    setCompetencia: (competencia: CompetenciaInscricao) => atualizar({ competencia }),
    vinculo: estado.vinculo,
    setVinculo: (vinculo: VinculoTipo) => atualizar({ vinculo }),
    disciplinas: estado.disciplinas,
    setDisciplinas: (disciplinas: DisciplinaSelecionada[]) => atualizar({ disciplinas }),
    qtdAtiva,
  };
}
