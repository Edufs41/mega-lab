import type { Metadata } from "next";
import { getDraws, getMeta } from "@/lib/data";
import { ConcursosTable } from "@/components/concursos-table";

export const metadata: Metadata = {
  title: "Concursos",
  description: "Todos os concursos da Mega-Sena: busca por concurso, data ou dezenas, ordenação por soma e navegação de detalhes.",
};

export default function ConcursosPage() {
  const draws = getDraws();
  const meta = getMeta();
  const first = draws[0];
  const last = draws[draws.length - 1];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Concursos</h1>
        <p className="text-sm text-muted-foreground">
          {fmtNumLocal(first.contest)} a {fmtNumLocal(last.contest)} · primeiro sorteio em{" "}
          {first.date} · {draws.length.toLocaleString("pt-BR")} concursos carregados de dados
          estáticos. Clique nos cabeçalhos para ordenar; use a busca para localizar concurso,
          data ou dezenas.
        </p>
      </div>

      <ConcursosTable />

      <p className="text-xs text-muted-foreground">
        Dados da lista de resultados pública da Caixa; enriquecimento (prêmios, acumulação,
        cidade dos ganhadores) via API da Caixa apenas nos últimos concursos e nas Viradas.
        Última atualização em {meta.lastDate}.
      </p>
    </div>
  );
}

function fmtNumLocal(v: number): string {
  return v.toLocaleString("pt-BR");
}
