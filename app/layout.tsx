import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import SiteNav from "@/components/site-nav";
import { getMeta } from "@/lib/data";
import { fmtDate } from "@/lib/data";

const geistSans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: {
    default: "Mega Lab — Estatística da Mega-Sena",
    template: "%s | Mega Lab",
  },
  description:
    "Laboratório estatístico da Mega-Sena: histórico completo de concursos, frequências, padrões geométricos e Mega da Virada. Dados estáticos e análise honesta — sem promessas de previsão.",
};

export const viewport: Viewport = {
  themeColor: "#209869",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const meta = getMeta();
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="antialiased">
        <div className="flex min-h-screen flex-col">
          <SiteNav />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
            {children}
          </main>
          <footer className="bg-[#222] text-[#ccc]">
            <div className="mx-auto max-w-6xl px-4 py-5 text-xs sm:px-6">
              <p>
                Mega Lab usa dados públicos estáticos (lista de resultados e API da Caixa,
                atualizada via GitHub Action). Nenhum jogo tem chance maior que outro:
                {" "}
                <Link href="/metodologia" className="text-mega-light underline underline-offset-2">
                  metodologia e limitações
                </Link>
                .
              </p>
              <p className="mt-1">
                Última atualização dos dados: {fmtDate(meta.lastDate)} · concurso {meta.lastContest} ·{" "}
                {fmtNumSafe(meta.drawsCount)} concursos no histórico.
              </p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}

function fmtNumSafe(v: number): string {
  return v.toLocaleString("pt-BR");
}
