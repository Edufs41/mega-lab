import { cn } from "cn";

/**
 * Volante 6×10 da Mega-Sena: 60 casas em ordem (linha 1 = 01–10 ... linha 6 = 51–60).
 * As dezenas sorteadas ficam destacadas. Componente estático (server-safe).
 */
export function Volante({
  numbers,
  className,
}: {
  numbers: number[];
  className?: string;
}) {
  const drawn = new Set(numbers);
  return (
    <div
      className={cn(
        "grid grid-cols-10 gap-1 rounded-xl border bg-card p-2 sm:p-3",
        className
      )}
      aria-label="Volante 6 por 10 com as dezenas sorteadas destacadas"
    >
      {Array.from({ length: 60 }, (_, i) => i + 1).map((n) => (
        <div
          key={n}
          className={cn(
            "flex aspect-square items-center justify-center rounded-md text-[11px] tabular-nums sm:text-xs",
            drawn.has(n)
              ? "bg-primary font-semibold text-primary-foreground"
              : "text-muted-foreground/70"
          )}
        >
          {String(n).padStart(2, "0")}
        </div>
      ))}
    </div>
  );
}
