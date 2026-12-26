import type { Anexo } from "../domain/tipos";

export type Documento = Anexo;

/**
 * Anexos iniciais usados no modo de demonstração (`mock`) e como semente da aba `anexos`
 * na planilha Google. Em produção, quem gerencia a lista são os admins direto pelo app
 * (Menu do perfil → Anexos) ou pela aba `anexos` da planilha.
 */
export const DOCUMENTOS: Anexo[] = [
  {
    id: "deliberacao-uerj-12-2023",
    titulo: "Deliberação UERJ nº12/2023",
    descricao: "Regulamento do PPG-CompMat (IME/UERJ): normas gerais, créditos, qualificação e defesa.",
    url: "https://ccomp.ime.uerj.br/wp-content/uploads/2023/07/Delibera%C3%A7%C3%A3o-UERJ-12-2023.pdf",
  },
];

const REGEX_DRIVE_FILE = /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/;
const REGEX_DRIVE_OPEN = /drive\.google\.com\/open\?(?:.*&)?id=([a-zA-Z0-9_-]+)/;

export function extrairIdGoogleDrive(url: string): string | null {
  const m1 = url.match(REGEX_DRIVE_FILE);
  if (m1) return m1[1];
  const m2 = url.match(REGEX_DRIVE_OPEN);
  if (m2) return m2[1];
  return null;
}

/** URL usada no iframe do leitor (converte links do Google Drive para /preview). */
export function urlVisualizacaoDocumento(doc: Documento): string {
  const idDrive = extrairIdGoogleDrive(doc.url);
  if (idDrive) return `https://drive.google.com/file/d/${idDrive}/preview`;
  return doc.url;
}

/** URL usada para abrir o documento em uma nova aba. */
export function urlExternaDocumento(doc: Documento): string {
  const idDrive = extrairIdGoogleDrive(doc.url);
  if (idDrive) return `https://drive.google.com/file/d/${idDrive}/view`;
  return doc.url;
}

/** URL usada no botão de baixar (usa download direto para arquivos do Google Drive). */
export function urlDownloadDocumento(doc: Documento): string {
  const idDrive = extrairIdGoogleDrive(doc.url);
  if (idDrive) return `https://drive.google.com/uc?export=download&id=${idDrive}`;
  return doc.url;
}
