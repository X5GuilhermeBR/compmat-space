import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MotionConfig } from "framer-motion";
import { StrictMode } from "react";
import { App } from "./App";
import { repositorio } from "./data";

const renderizar = () =>
  render(
    <StrictMode>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MotionConfig reducedMotion="user">
          <App />
        </MotionConfig>
      </QueryClientProvider>
    </StrictMode>,
  );

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

beforeEach(async () => {
  await repositorio.sair();
  localStorage.clear();
});

describe("App", () => {
  it("shows the login screen without a session", async () => {
    renderizar();
    expect(await screen.findByRole("button", { name: /entrar com google/i })).toBeInTheDocument();
  });

  it("shows the pending screen for a new gmail account", async () => {
    renderizar();
    await userEvent.click(await screen.findByRole("button", { name: /entrar com google/i }));
    await userEvent.click(await screen.findByRole("button", { name: /novo\.discente@gmail\.com/i }));
    expect(
      await screen.findByText("Seu acesso ainda não foi liberado", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("logs out from Mapa and returns to the login screen", async () => {
    renderizar();
    await userEvent.click(await screen.findByRole("button", { name: /entrar com google/i }));
    await userEvent.click(await screen.findByRole("button", { name: /ana\.souza@gmail\.com/i }));
    expect(await screen.findByRole("button", { name: "Conta" }, { timeout: 3000 })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Conta" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sair" }));

    expect(
      await screen.findByRole("button", { name: /entrar com google/i }, { timeout: 3000 }),
    ).toBeInTheDocument();
  }, 10000);
});
