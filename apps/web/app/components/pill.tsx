import type { ComponentProps, ReactNode } from "react";

/** Container em formato de pílula, no estilo de barra de chat. */
export function Pill({ children, size = "md" }: { children: ReactNode; size?: "sm" | "md" }) {
  const height = size === "sm" ? "h-10 px-1" : "h-14 px-2";
  return (
    <div className={`flex ${height} w-full items-center gap-1 rounded-full bg-zinc-100 transition-shadow focus-within:ring-2 focus-within:ring-black/10 dark:bg-[#2f2f2f] dark:focus-within:ring-white/15`}>
      {children}
    </div>
  );
}

export function PillInput(props: ComponentProps<"input">) {
  return (
    <input
      autoComplete="off"
      {...props}
      className="h-full min-w-0 flex-1 bg-transparent px-2 text-base outline-none placeholder:text-zinc-500 dark:placeholder:text-zinc-400 [&::-webkit-search-cancel-button]:hidden"
    />
  );
}

/** Ícone sem fundo (ex.: 📍 à esquerda/direita). */
export function PillIconButton({
  className = "",
  size = "md",
  ...props
}: ComponentProps<"button"> & { size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...props}
      className={`flex ${size === "sm" ? "size-8" : "size-10"} shrink-0 items-center justify-center rounded-full text-zinc-700 transition-colors hover:bg-black/5 disabled:opacity-40 dark:text-zinc-200 dark:hover:bg-white/10 ${className}`}
    />
  );
}

/** Botão principal redondo e azul, à direita. */
export function PillPrimaryButton(props: ComponentProps<"button">) {
  return (
    <button
      type="submit"
      {...props}
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white transition-colors hover:bg-blue-500 disabled:opacity-40"
    />
  );
}

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export const PinIcon = () => (
  <svg {...iconProps}>
    <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

export const CrosshairIcon = () => (
  <svg {...iconProps}>
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="2" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </svg>
);

export const SearchIcon = () => (
  <svg {...iconProps}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const ArrowUpIcon = () => (
  <svg {...iconProps}>
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);
