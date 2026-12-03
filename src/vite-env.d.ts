/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "mock" (padrão) ou "apps-script". */
  readonly VITE_MODO_DADOS?: string;
  readonly VITE_APPS_SCRIPT_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
