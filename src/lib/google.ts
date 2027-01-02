/** Google Identity Services ("Entrar com Google"), carregado sob demanda só no modo apps-script. */

interface RespostaCredencial {
  credential: string;
}

interface GoogleId {
  initialize(config: {
    client_id: string;
    callback: (r: RespostaCredencial) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
    use_fedcm_for_button?: boolean;
    ux_mode?: "popup" | "redirect";
    context?: "signin" | "signup" | "use";
  }): void;
  renderButton(
    elemento: HTMLElement,
    opcoes: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    },
  ): void;
  prompt(): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const URL_SCRIPT = "https://accounts.google.com/gsi/client";
let carregando: Promise<GoogleId> | null = null;

export function carregarGoogle(): Promise<GoogleId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  carregando ??= new Promise<GoogleId>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = URL_SCRIPT;
    script.async = true;
    script.defer = true;
    script.onload = () =>
      window.google?.accounts?.id
        ? resolve(window.google.accounts.id)
        : reject(new Error("Google Identity Services indisponível."));
    script.onerror = () => {
      carregando = null;
      reject(
        new Error(
          "Não foi possível carregar o login do Google. Verifique sua conexão ou bloqueadores de anúncio.",
        ),
      );
    };
    document.head.appendChild(script);
  });
  return carregando;
}

/** No "Sair": impede o Google de entrar de novo sozinho na mesma conta. */
export function desativarSelecaoAutomatica() {
  window.google?.accounts?.id?.disableAutoSelect();
}
