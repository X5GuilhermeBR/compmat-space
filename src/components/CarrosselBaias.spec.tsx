import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NUMEROS_BAIAS, TOTAL_BAIAS } from "../config/planta";
import type { Reserva } from "../domain/tipos";
import { CarrosselBaias } from "./CarrosselBaias";
import type { EstadoBaia } from "./Planta";

const ana: Reserva = {
  id: "r_1",
  semestre: "2027-1",
  baia: 3,
  nomeDiscente: "Ana Souza",
  nivel: "mestrado",
  turnos: ["manha"],
  regra: { modo: "unico", data: "2027-03-17" },
  excecoes: [],
  status: "ativa",
  criadoEm: "2027-03-16T17:00:00.000Z",
  atualizadoEm: "2027-03-16T17:00:00.000Z",
};

function estados(): Map<number, EstadoBaia> {
  const vazio = { manha: false, tarde: false, noite: false };
  return new Map(
    NUMEROS_BAIAS.map((n) => [
      n,
      {
        ocupante: n === 3 ? ana : undefined,
        turnosDoDia: { ...vazio, manha: n === 3 },
        minha: false,
        destacada: false,
        esmaecida: false,
      },
    ]),
  );
}

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

describe("CarrosselBaias", () => {
  it("lists every desk in order and opens the one tapped", async () => {
    const aoEscolher = vi.fn();
    render(
      <CarrosselBaias estados={estados()} turno="manha" chaveAnimacao="k" aoEscolher={aoEscolher} />,
    );
    const cartoes = within(screen.getByRole("list", { name: "Mesas" })).getAllByRole("listitem");
    expect(cartoes).toHaveLength(TOTAL_BAIAS);
    expect(cartoes[0]).toHaveAccessibleName(/Mesa 1, livre/);
    expect(screen.getByText(/mesas livres/)).toHaveTextContent(
      `${TOTAL_BAIAS - 1} mesas livres · manhã`,
    );

    await userEvent.click(screen.getByRole("listitem", { name: /Mesa 3, ocupada por Ana Souza/ }));
    expect(aoEscolher).toHaveBeenCalledWith(3);
  });

  it("filters down to the free desks", async () => {
    render(<CarrosselBaias estados={estados()} turno="manha" chaveAnimacao="k" aoEscolher={() => {}} />);
    await userEvent.click(screen.getByRole("radio", { name: "Livres" }));
    const cartoes = within(screen.getByRole("list", { name: "Mesas" })).getAllByRole("listitem");
    expect(cartoes).toHaveLength(TOTAL_BAIAS - 1);
    expect(screen.queryByRole("listitem", { name: /Ana Souza/ })).not.toBeInTheDocument();
  });
});
