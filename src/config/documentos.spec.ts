import {
  extrairIdGoogleDrive,
  urlDownloadDocumento,
  urlExternaDocumento,
  urlVisualizacaoDocumento,
  type Documento,
} from "./documentos";

describe("documentos helpers", () => {
  it("keeps local and direct PDF urls unchanged", () => {
    const local: Documento = { id: "reg", titulo: "Regimento", url: "./documentos/regimento.pdf" };
    expect(extrairIdGoogleDrive(local.url)).toBeNull();
    expect(urlVisualizacaoDocumento(local)).toBe("./documentos/regimento.pdf");
    expect(urlExternaDocumento(local)).toBe("./documentos/regimento.pdf");
    expect(urlDownloadDocumento(local)).toBe("./documentos/regimento.pdf");
  });

  it("converts Google Drive file/d links to preview, view, and download urls", () => {
    const drive: Documento = {
      id: "manual",
      titulo: "Manual",
      url: "https://drive.google.com/file/d/1AbC_dEf-123/view?usp=sharing",
    };
    expect(extrairIdGoogleDrive(drive.url)).toBe("1AbC_dEf-123");
    expect(urlVisualizacaoDocumento(drive)).toBe("https://drive.google.com/file/d/1AbC_dEf-123/preview");
    expect(urlExternaDocumento(drive)).toBe("https://drive.google.com/file/d/1AbC_dEf-123/view");
    expect(urlDownloadDocumento(drive)).toBe(
      "https://drive.google.com/uc?export=download&id=1AbC_dEf-123",
    );
  });

  it("extracts Google Drive open?id= links", () => {
    const drive: Documento = {
      id: "guia",
      titulo: "Guia",
      url: "https://drive.google.com/open?usp=drive_fs&id=XYZ_987",
    };
    expect(extrairIdGoogleDrive(drive.url)).toBe("XYZ_987");
    expect(urlVisualizacaoDocumento(drive)).toBe("https://drive.google.com/file/d/XYZ_987/preview");
  });
});
