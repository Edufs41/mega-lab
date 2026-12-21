"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

const LINKS = [
  { href: "/", label: "Início" },
  { href: "/concursos", label: "Concursos" },
  { href: "/frequencias", label: "Frequências" },
  { href: "/mega-da-virada", label: "Mega da Virada" },
  { href: "/padroes", label: "Padrões" },
  { href: "/metodologia", label: "Metodologia" },
];

export default function SiteNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="shrink-0 text-base font-semibold tracking-tight">
          Mega&nbsp;Lab
        </Link>
        <nav className="flex flex-1 items-center gap-1 overflow-x-auto text-sm">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-md px-2 py-1 whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
                isActive(l.href) && "bg-muted font-medium text-foreground"
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
