import { Component, type ErrorInfo, type ReactNode } from "react";
import { Botao } from "./Botao";
import { Logo } from "./Logo";

export class ErrorBoundary extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state: { erro: Error | null } = { erro: null };

  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error("Erro inesperado na interface:", erro, info);
  }

  render() {
    if (this.state.erro) {
      return (
        <main className="grid min-h-dvh place-items-center px-4">
          <div className="w-full max-w-md rounded-3xl border border-borda bg-surface p-8 text-center shadow-cartao">
            <Logo className="mx-auto h-9" />
            <h1 className="mt-5 text-lg font-semibold tracking-tight">
              Algo deu errado ao exibir a página
            </h1>
            <p className="mt-2 text-sm text-suave">
              {this.state.erro.message || "Ocorreu um erro inesperado."}
            </p>
            <div className="mt-6 flex justify-center gap-2">
              <Botao variante="primario" onClick={() => window.location.reload()}>
                Recarregar página
              </Botao>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
