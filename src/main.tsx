import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { aplicarTemaDom, ErrorBoundary, lerTemaSalvo } from "./components/ui";
import "./styles.css";

aplicarTemaDom(lerTemaSalvo());

// Nada de buscar sozinho ao voltar para a aba: os dados só atualizam ao recarregar, ao reservar/cancelar ou no botão "Atualizar".
const cliente = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, refetchOnReconnect: false } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={cliente}>
        <MotionConfig reducedMotion="user">
          <App />
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
