import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";

const renderizar = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <App />
    </QueryClientProvider>,
  );

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

beforeEach(() => localStorage.clear());

describe("App", () => {
  it("shows the login screen without a session", async () => {
    renderizar();
    expect(await screen.findByRole("button", { name: /entrar com google/i })).toBeInTheDocument();
  });

  it("shows the pending screen for a new gmail account", async () => {
    renderizar();
    await userEvent.click(await screen.findByRole("button", { name: /entrar com google/i }));
    await userEvent.click(await screen.findByRole("button", { name: /novo\.discente@gmail\.com/i }));
    expect(await screen.findByText("Seu acesso ainda não foi liberado", {}, { timeout: 3000 })).toBeInTheDocument();
  });
});
