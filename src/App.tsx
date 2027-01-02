import { AnimatePresence, motion } from "framer-motion";
import { lazy, Suspense } from "react";
import { Logo, Spinner, ToastProvider } from "./components/ui";
import { useSessao } from "./lib/consultas";
import { AcessoPendente } from "./pages/AcessoPendente";
import { Login } from "./pages/Login";

const MapaLazy = lazy(() => import("./pages/Mapa").then((m) => ({ default: m.Mapa })));

function TelaCarregando() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-4 text-suave">
        <Logo className="h-10" />
        <Spinner />
      </div>
    </div>
  );
}

export function App() {
  const sessao = useSessao();
  const usuario = sessao.data;
  const tela = sessao.isLoading
    ? "carregando"
    : !usuario
      ? "login"
      : !usuario.habilitado
        ? "pendente"
        : "mapa";

  return (
    <ToastProvider>
      <AnimatePresence mode="wait">
        <motion.div
          key={tela}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {tela === "carregando" && <TelaCarregando />}
          {tela === "login" && <Login />}
          {tela === "pendente" && usuario && <AcessoPendente usuario={usuario} />}
          {tela === "mapa" && usuario && (
            <Suspense fallback={<TelaCarregando />}>
              <MapaLazy usuario={usuario} />
            </Suspense>
          )}
        </motion.div>
      </AnimatePresence>
    </ToastProvider>
  );
}
