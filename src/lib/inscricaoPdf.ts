import { URL_TEMPLATE_INSCRICAO } from "../config/disciplinas";
import type { FormularioInscricaoData } from "../domain/inscricao";

const PDF_COORDS = {
  nomeCompleto: { x: 49, y: 726, maxWidth: 380 },
  periodo: { x: 442, y: 726, maxWidth: 100 },
  vinculo: {
    mestrado: {
      checkX: 54,
      checkY: 697,
      slotsX: [238, 258, 278, 298, 318, 338, 358],
      slotsY: 700,
    },
    doutorado: {
      checkX: 54,
      checkY: 686,
      slotsX: [238, 258, 278, 298, 318, 338, 358],
      slotsY: 688,
    },
  },
  telefone: { x: 90, y: 650 },
  bolsista: {
    simX: 54,
    naoX: 90,
    capesX: 137,
    faperjX: 185,
    y: 625,
  },
  email: { x: 82, y: 613, maxWidth: 460 },
  orientadores: { x: 49, y: 586, maxWidth: 495 },
  tabela: {
    startY: 520,
    rowHeight: 20.5,
    codigoX: 48,
    codigoMaxWidth: 72,
    disciplinaX: 124,
    disciplinaMaxWidth: 342,
    simX: 475,
    naoX: 513,
  },
  assinaturaDiscente: {
    diaX: 80,
    mesX: 108,
    anoX: 134,
    dataY: 162,
    nomeX: 78,
    nomeY: 144,
    nomeMaxWidth: 210,
  },
};

export async function preencherPdfInscricaoBytes(dados: FormularioInscricaoData): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const res = await fetch(URL_TEMPLATE_INSCRICAO);

  if (!res.ok) {
    throw new Error(`Template não encontrado em: ${res.url} (${res.status})`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("pdf")) {
    throw new Error(
      `A URL ${res.url} devolveu "${contentType}" em vez de PDF. Confira se o arquivo está em public/documentos/ com o nome exato.`,
    );
  }

  const bytesTemplate = await res.arrayBuffer();
  const pdfDoc = await PDFDocument.load(bytesTemplate);
  const page = pdfDoc.getPages()[0];
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const draw = (texto: string, x: number, y: number, size = 11.5, maxWidth?: number) => {
    if (!texto) return;
    let tamanho = size;
    if (maxWidth) {
      const largura = font.widthOfTextAtSize(texto, size);
      if (largura > maxWidth && largura > 0) {
        tamanho = Math.max(7.2, (maxWidth / largura) * size);
      }
    }
    page.drawText(texto, { x, y, size: tamanho, font, color: rgb(0, 0, 0) });
  };

  // Cabeçalho
  draw(
    dados.nomeCompleto,
    PDF_COORDS.nomeCompleto.x,
    PDF_COORDS.nomeCompleto.y,
    11.5,
    PDF_COORDS.nomeCompleto.maxWidth,
  );
  draw(dados.periodo, PDF_COORDS.periodo.x, PDF_COORDS.periodo.y, 11.5, PDF_COORDS.periodo.maxWidth);

  const v = PDF_COORDS.vinculo[dados.vinculo];
  draw("X", v.checkX, v.checkY, 10.5);

  const digitosMatricula = dados.matricula.replace(/\D/g, "").slice(0, 7);
  digitosMatricula.split("").forEach((digito, i) => {
    if (v.slotsX[i] !== undefined) {
      draw(digito, v.slotsX[i], v.slotsY, 10.5);
    }
  });

  // Telefone, e-mail e orientadores
  draw(dados.telefone, PDF_COORDS.telefone.x, PDF_COORDS.telefone.y);
  draw(dados.email, PDF_COORDS.email.x, PDF_COORDS.email.y, 11.5, PDF_COORDS.email.maxWidth);
  draw(
    dados.orientadores,
    PDF_COORDS.orientadores.x,
    PDF_COORDS.orientadores.y,
    10.5,
    PDF_COORDS.orientadores.maxWidth,
  );

  // Bolsista / Agência
  draw(
    "X",
    dados.bolsista ? PDF_COORDS.bolsista.simX : PDF_COORDS.bolsista.naoX,
    PDF_COORDS.bolsista.y,
    10.5,
  );
  if (dados.bolsista && dados.agencia === "CAPES") {
    draw("X", PDF_COORDS.bolsista.capesX, PDF_COORDS.bolsista.y, 10.5);
  }
  if (dados.bolsista && dados.agencia === "FAPERJ") {
    draw("X", PDF_COORDS.bolsista.faperjX, PDF_COORDS.bolsista.y, 10.5);
  }

  // Tabela de disciplinas (até 7 linhas)
  dados.disciplinas.slice(0, 7).forEach((disc, idx) => {
    const y = PDF_COORDS.tabela.startY - idx * PDF_COORDS.tabela.rowHeight;
    draw(disc.codigo, PDF_COORDS.tabela.codigoX, y, 10.5, PDF_COORDS.tabela.codigoMaxWidth);
    draw(disc.nome, PDF_COORDS.tabela.disciplinaX, y, 10.5, PDF_COORDS.tabela.disciplinaMaxWidth);
    draw("X", disc.aproveitamento ? PDF_COORDS.tabela.simX : PDF_COORDS.tabela.naoX, y, 10.5);
  });

  // Assinatura do discente (data separada em DD / MM / AAAA + nome)
  const [dia = "", mes = "", ano = ""] = dados.dataDocumento.split("/");
  draw(dia, PDF_COORDS.assinaturaDiscente.diaX, PDF_COORDS.assinaturaDiscente.dataY, 10.5);
  draw(mes, PDF_COORDS.assinaturaDiscente.mesX, PDF_COORDS.assinaturaDiscente.dataY, 10.5);
  draw(ano, PDF_COORDS.assinaturaDiscente.anoX, PDF_COORDS.assinaturaDiscente.dataY, 10.5);
  draw(
    dados.nomeCompleto,
    PDF_COORDS.assinaturaDiscente.nomeX,
    PDF_COORDS.assinaturaDiscente.nomeY,
    10.5,
    PDF_COORDS.assinaturaDiscente.nomeMaxWidth,
  );

  return pdfDoc.save();
}

export async function gerarBlobPdfInscricao(dados: FormularioInscricaoData): Promise<Blob> {
  const pdfBytes = await preencherPdfInscricaoBytes(dados);
  const pdfBuffer = new ArrayBuffer(pdfBytes.byteLength);
  new Uint8Array(pdfBuffer).set(pdfBytes);
  return new Blob([pdfBuffer], { type: "application/pdf" });
}

export async function gerarPdfInscricao(dados: FormularioInscricaoData): Promise<void> {
  const blob = await gerarBlobPdfInscricao(dados);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const primeiroNome = dados.nomeCompleto.trim().split(/\s+/)[0] || "discente";

  link.href = url;
  link.download = `Inscricao_COMPMAT_${dados.periodo.replace(/[./]/g, "-")}_${primeiroNome}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}
