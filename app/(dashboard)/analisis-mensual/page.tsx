
"use client";

import { useEffect, useState } from "react";
import React from "react";
import { calcularTop3Mensual } from "@/lib/calculosMensual";
import { normalizarDia } from "@/lib/calculos";

export default function AnalisisMensualPage() {
  const [tabla, setTabla] = useState<any[]>([]);

  useEffect(() => {
    const cached = localStorage.getItem("entradas");

    if (cached) {
      try {
        procesar(JSON.parse(cached));
        return;
      } catch (error) {
        console.error("Error leyendo las entradas guardadas:", error);
      }
    }

    fetch("/api/entradas")
      .then(res => res.json())
      .then(d => {
        localStorage.setItem("entradas", JSON.stringify(d));
        procesar(d);
      })
      .catch(error => {
        console.error("Error cargando las entradas:", error);
      });
  }, []);

  const procesar = (data: any[]) => {
    if (!Array.isArray(data)) return;

    const cleaned = data.map(row => ({
      ...row,
      "Día semana": normalizarDia(row["Día semana"])
    }));

    const res = calcularTop3Mensual(cleaned);
    setTabla(res);
  };

  return (
    <div className="text-white">
      <h2 className="text-2xl font-bold mb-6 border-b border-[#d4af37] pb-2">
        📅 Análisis Mensual
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full border border-[#444] text-sm">
          <thead>
            <tr className="bg-[#2c3e50] text-white">
              <th className="p-2">Mes</th>

              <th className="p-2 bg-[#1a252f]">MIX</th>
              <th className="p-2 bg-[#1a252f]">Valor</th>
              <th className="p-2 bg-[#1a252f]">Trades</th>

              <th className="p-2 bg-[#34495e] border-l-4 border-[#888]">
                TOP 1
              </th>
              <th className="p-2 bg-[#34495e]">Valor</th>
              <th className="p-2 bg-[#34495e]">Trades</th>

              <th className="p-2 bg-[#34495e] border-l-4 border-[#888]">
                TOP 2
              </th>
              <th className="p-2 bg-[#34495e]">Valor</th>
              <th className="p-2 bg-[#34495e]">Trades</th>

              <th className="p-2 bg-[#34495e] border-l-4 border-[#888]">
                TOP 3
              </th>
              <th className="p-2 bg-[#34495e]">Valor</th>
              <th className="p-2 bg-[#34495e]">Trades</th>
            </tr>
          </thead>

          <tbody>
            {tabla.map((row, i) => (
              <tr key={i} className="text-center">
                <td className="p-2 text-[#d4af37] font-bold">
                  {row.mes}
                </td>

                <td className="p-2 bg-[#111] font-bold">
                  MIX
                </td>

                <td className="p-2 bg-[#111] font-bold">
                  {row.mix.valor.toFixed(2)}
                </td>

                <td className="p-2 bg-[#111]">
                  {row.mix.trades}
                </td>

                {[0, 1, 2].map(idx => {
                  const t = row.top[idx];

                  return (
                    <React.Fragment key={`top-${idx}`}>
                      <td className="p-2 border-l-4 border-[#888]">
                        {t?.nombre ?? "—"}
                      </td>

                      <td className="p-2">
                        {t ? t.valor.toFixed(2) : "—"}
                      </td>

                      <td className="p-2">
                        {t ? t.trades : "—"}
                      </td>
                    </React.Fragment>
                  );
                })}
              </tr>
            ))}

            {tabla.length === 0 && (
              <tr>
                <td
                  colSpan={13}
                  className="p-6 text-center text-gray-400"
                >
                  No hay operaciones contabilizables para mostrar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
