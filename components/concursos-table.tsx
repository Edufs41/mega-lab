"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  useLegacyTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  legacyCreateColumnHelper,
} from "@tanstack/react-table/legacy";
import type { LegacyColumnDef, LegacyTableOptions } from "@tanstack/react-table/legacy";
import { flexRender } from "@tanstack/react-table/flex-render";
import { getDraws, fmtDate } from "@/lib/data";
import { drawStats } from "@/lib/stats";
import { Button } from "@/components/ui/button";

interface Row {
  contest: number;
  date: string; // ISO
  numbers: number[];
  sum: number;
  hvl: string;
  search: string;
}

const PAGE_SIZES = [25, 50, 100];

// A camada legacy do TanStack v9 declara CellContext como <in out …> (variância
// invariante em TValue) e o hook fixa TValue = CellData (unknown). Colunas com
// TValue distintos (ex.: number do helper.accessor) não cabem em um array
// tipado de LegacyColumnDef, então o único cast vive no ponto de interop com
// useLegacyTable. Aqui, CellCtx é o tipo real do ctx recebido pelas células.
type CellCtx = Parameters<Exclude<NonNullable<LegacyColumnDef<Row>["cell"]>, string>>[0];

export function ConcursosTable() {
  const rows = useMemo<Row[]>(() => {
    return getDraws()
      .map((d) => {
        const st = drawStats(d);
        return {
          contest: d.contest,
          date: d.date,
          numbers: d.numbers,
          sum: st.sum,
          hvl: `${st.h}H ${st.v}V ${st.l}L`,
          search: `${d.contest} ${d.date} ${d.numbers.map((n) => String(n).padStart(2, "0")).join(" ")}`.toLowerCase(),
        };
      })
      .reverse(); // mais recente primeiro
  }, []);

  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => r.search.includes(q));
  }, [rows, query]);

  // Colunas (API legacy do TanStack v9 — compatibilidade com a API v8)
  const helper = legacyCreateColumnHelper<Row>();
  const columns = [
    helper.accessor("contest", { header: "Concurso", enableSorting: true }),
    {
      id: "date",
      header: "Data",
      accessorFn: (r: Row) => r.date,
      enableSorting: true,
      cell: (ctx: CellCtx) => fmtDate(String(ctx.getValue())),
    },
    {
      id: "numbers",
      header: "Dezenas",
      accessorFn: (r: Row) => r.numbers.map((n: number) => String(n).padStart(2, "0")).join("  "),
    },
    helper.accessor("sum", { header: "Soma", enableSorting: true }),
    { id: "hvl", header: "H/V/L", accessorFn: (r: Row) => r.hvl },
    {
      id: "link",
      header: "",
      cell: (ctx: CellCtx) => (
        <Link href={`/concursos/${ctx.row.original.contest}`} className="underline underline-offset-2">
          detalhes
        </Link>
      ),
    },
  ];

  const table = useLegacyTable({
    data: filtered,
    columns: columns as LegacyTableOptions<Row>["columns"],
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 25 } },
  });

  const { pageIndex, pageSize } = table.getState().pagination;
  const pageCount = table.getPageCount();
  const rowCount = table.getRowCount();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: concurso, data ou dezenas (ex.: 3099, 14 16, 2026-12)"
          className="h-8 flex-1 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label="Buscar concursos"
        />
        <span className="text-xs text-muted-foreground tabular-nums">
          {rowCount.toLocaleString("pt-BR")} concurso(s)
          {query.trim() ? ` · página ${pageIndex + 1} de ${pageCount || 1}` : ""}
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              {table.getHeaderGroups().map((hg) =>
                hg.headers.map((h) => (
                  <th
                    key={h.id}
                    onClick={() => h.column.toggleSorting()}
                    className="px-2 py-2 text-left font-medium text-muted-foreground select-none hover:text-foreground"
                    title={h.column.getIsSorted() ? `Ordenado por ${h.id} (${h.column.getIsSorted()})` : "Clique para ordenar"}
                  >
                    {String(h.column.columnDef.header)}
                    {h.column.getIsSorted() === "asc" && " ↑"}
                    {h.column.getIsSorted() === "desc" && " ↓"}
                  </th>
                ))
              )}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b last:border-0 hover:bg-muted/40">
                {row.getVisibleCells().map((cell) => {
                  const def = cell.column.columnDef;
                  return (
                    <td key={cell.id} className="px-2 py-1.5 tabular-nums">
                      {def.cell ? flexRender(def.cell, cell.getContext()) : (cell.renderValue() as React.ReactNode)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!table.getCanPreviousPage()}
          onClick={() => table.previousPage()}
        >
          ← Página anterior
        </Button>
        <span className="text-sm tabular-nums">
          Página {pageIndex + 1} de {Math.max(pageCount, 1)}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={!table.getCanNextPage()}
          onClick={() => table.nextPage()}
        >
          Próxima página →
        </Button>
        <div className="ml-auto flex items-center gap-1">
          <span className="text-xs text-muted-foreground">Por página:</span>
          {PAGE_SIZES.map((s) => (
            <Button
              key={s}
              variant={pageSize === s ? "default" : "outline"}
              size="xs"
              onClick={() => table.setPageSize(s)}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
