import { ErroRegra } from "./regras";
import type { Anexo, DadosAnexo } from "./tipos";

/** Limites da aba `anexos`. Iguais aos de apps-script/Code.gs. */
export const MAX_ANEXOS = 50;
export const MAX_TITULO_ANEXO = 120;
export const MAX_DESCRICAO_ANEXO = 280;
export const MAX_CATEGORIA_ANEXO = 40;
export const MAX_URL_ANEXO = 1000;

/** Aceita apenas http(s):// ou caminhos relativos locais ./documentos/... */
export function ehUrlAnexoValida(url: string): boolean {
  if (/^https?:\/\/\S+$/i.test(url)) return true;
  if (/^\.\/documentos\/[^\s]+$/i.test(url) && !url.includes("..")) return true;
  return false;
}

/** Confere e normaliza os campos enviados pelo admin. Igual a validarAnexo em Code.gs. */
export function validarAnexo(bruto: DadosAnexo): Omit<Anexo, "id" | "atualizadoEm"> {
  const titulo = (bruto.titulo ?? "").replace(/\s+/g, " ").trim();
  const descricao = (bruto.descricao ?? "").replace(/\r\n?/g, "\n").trim();
  const url = (bruto.url ?? "").trim();
  const categoria = (bruto.categoria ?? "").replace(/\s+/g, " ").trim();

  if (!titulo) throw new ErroRegra("dados-invalidos", "Informe o título do anexo.");
  if (titulo.length > MAX_TITULO_ANEXO)
    throw new ErroRegra(
      "dados-invalidos",
      `O título pode ter no máximo ${MAX_TITULO_ANEXO} caracteres.`,
    );
  if (descricao.length > MAX_DESCRICAO_ANEXO)
    throw new ErroRegra(
      "dados-invalidos",
      `A descrição pode ter no máximo ${MAX_DESCRICAO_ANEXO} caracteres.`,
    );
  if (!url) throw new ErroRegra("dados-invalidos", "Informe o link do PDF.");
  if (url.length > MAX_URL_ANEXO)
    throw new ErroRegra("dados-invalidos", `O link pode ter no máximo ${MAX_URL_ANEXO} caracteres.`);
  if (!ehUrlAnexoValida(url))
    throw new ErroRegra(
      "dados-invalidos",
      "Use um link https://, http:// ou um caminho ./documentos/arquivo.pdf.",
    );
  if (categoria.length > MAX_CATEGORIA_ANEXO)
    throw new ErroRegra(
      "dados-invalidos",
      `A categoria pode ter no máximo ${MAX_CATEGORIA_ANEXO} caracteres.`,
    );

  return {
    titulo,
    url,
    ...(descricao ? { descricao } : {}),
    ...(categoria ? { categoria } : {}),
  };
}
