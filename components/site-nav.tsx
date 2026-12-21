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
    <header className="sticky top-0 z-10 border-b border-white/10 bg-black text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="shrink-0 text-base font-bold tracking-tight text-white uppercase"
        >
          Mega&nbsp;<span className="text-mega-light">Lab</span>
        </Link>
        <nav className="flex flex-1 items-center gap-1 overflow-x-auto text-sm">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-md px-2 py-1 whitespace-nowrap text-white/65 transition-colors hover:text-white",
                isActive(l.href) && "font-medium text-mega-light"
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
