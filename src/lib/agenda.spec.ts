import { linkGoogleAgenda, linkRemoverDaAgenda, recorrencia, tituloDoEvento } from "./agenda";

const parametros = (link: string) => new URL(link).searchParams;

describe("Google Agenda", () => {
  it("names the event with the app, the shift and the desk", () => {
    expect(tituloDoEvento(7, "tarde")).toBe("COMPMAT Space - Mesa 7, turno da tarde (12h – 18h)");
  });

  it("builds a single event for one date, in the room time zone", () => {
    const p = parametros(
      linkGoogleAgenda({
        mesa: 3,
        turno: "manha",
        datas: ["2027-03-17"],
        url: "https://exemplo.github.io/compmat-space/",
      }),
    );
    expect(p.get("action")).toBe("TEMPLATE");
    expect(p.get("text")).toBe("COMPMAT Space - Mesa 3, turno da manhã (08h – 12h)");
    expect(p.get("details")).toMatch(/^Sua reserva foi feita com sucesso!/);
    expect(p.get("details")).toContain("ambiente compartilhado");
    expect(p.get("details")).toMatch(
      /Ver ou cancelar suas reservas: https:\/\/exemplo\.github\.io\/compmat-space\/$/,
    );
    expect(p.get("location")).toBe(
      "Universidade do Estado do Rio de Janeiro, R. São Francisco Xavier, 524 - Maracanã, Rio de Janeiro - RJ, 20550-013, Brasil",
    );
    expect(p.get("dates")).toBe("20270317T080000/20270317T120000");
    expect(p.get("ctz")).toBe("America/Sao_Paulo");
    expect(p.get("recur")).toBeNull();
  });

  it("repeats weekly on the used weekdays until the last date", () => {
    // segundas e quartas de 01/03 a 10/03/2027
    const datas = ["2027-03-01", "2027-03-03", "2027-03-08", "2027-03-10"];
    expect(recorrencia(datas, "noite")).toBe("RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270311T025959Z");
    const p = parametros(linkGoogleAgenda({ mesa: 5, turno: "noite", datas }));
    expect(p.get("dates")).toBe("20270301T180000/20270301T220000");
  });

  it("excludes the skipped days, like holidays, at the shift start time", () => {
    // período de segunda 01/03 a quarta 10/03 (dias úteis), sem a quarta 03/03 (feriado)
    const datas = [
      "2027-03-01",
      "2027-03-02",
      "2027-03-04",
      "2027-03-05",
      "2027-03-08",
      "2027-03-09",
      "2027-03-10",
    ];
    expect(recorrencia(datas, "tarde")).toBe(
      "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20270311T025959Z\nEXDATE;TZID=America/Sao_Paulo:20270303T120000",
    );
  });

  it("covers scattered dates by excluding the weeks in between", () => {
    const datas = ["2027-03-01", "2027-03-15"];
    expect(recorrencia(datas, "manha")).toBe(
      "RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20270316T025959Z\nEXDATE;TZID=America/Sao_Paulo:20270308T080000",
    );
  });

  it("searches the desk events to remove them", () => {
    const link = new URL(linkRemoverDaAgenda(4));
    expect(link.origin + link.pathname).toBe("https://calendar.google.com/calendar/r/search");
    expect(link.searchParams.get("q")).toBe('"COMPMAT Space - Mesa 4"');
  });
});
