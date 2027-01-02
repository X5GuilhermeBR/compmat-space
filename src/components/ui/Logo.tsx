import { cx } from "./cx";

/** Laranja do símbolo do COMPMAT. */
export const LARANJA_COMPMAT = "#F7A21B";

/** Símbolo do COMPMAT (o "<ʃ>" laranja), com fundo transparente. Defina a altura; a largura acompanha. */
export function Logo({ className = "h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="24 61 152 77"
      className={cx("w-auto shrink-0", className)}
      role="img"
      aria-label="COMPMAT"
    >
      <g
        fill="none"
        stroke={LARANJA_COMPMAT}
        strokeWidth="11"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path d="M84 67 H74 L30 99.5 L74 132 H76" />
        <path d="M124 67 H126 L170 99.5 L126 132 H116" />
        <path d="M110 67 C103.5 67 101.2 72 100.9 81 L99.1 118 C98.8 127 96.5 132 90 132" />
      </g>
    </svg>
  );
}
