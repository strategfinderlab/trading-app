
"use client";

import Plot from "react-plotly.js";
import { getPlotlyLayout } from "@/lib/plotlyStyle";
import { reconstruirMix } from "@/lib/calculosEstadisticas";
import { obtenerDatosConEstrategiaPersonalizada } from "@/lib/estrategiaPersonalizada";

const CLAVE_PERSONALIZADA = "__SFL_PERSONALIZADA__";

export default function DuracionChart({ data, mejores }: any) {
  const dataMix = reconstruirMix(data);

  const personalizada = obtenerDatosConEstrategiaPersonalizada(dataMix);

  const dataPersonalizada = personalizada.data.map((row: any) => ({
    ...row,
    [CLAVE_PERSONALIZADA]: row[personalizada.nombre]
  }));

  const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];

  const renderGrafico = (
    filas: any[],
    dia: string,
    estrategia: string,
    clave: string,
    esPersonalizada = false
  ) => {
    const filtered = filas
      .filter((r: any) => {
        const raw = r[clave];

        return (
          r["Día semana"] === dia &&
          r["Duración"] !== "" &&
          raw !== "" &&
          raw !== undefined &&
          raw !== null &&
          (!esPersonalizada ||
            String(r["Contabilizar"]).toUpperCase() === "SI")
        );
      })
      .map((r: any) => ({
        dur: Number(r["Duración"]),
        val: Number(r[clave])
      }))
      .filter((r: any) =>
        Number.isFinite(r.dur) &&
        Number.isFinite(r.val)
      );

    if (filtered.length === 0) return null;

    const grouped: Record<number, { pos: number; neg: number }> = {};

    filtered.forEach((row: any) => {
      const d = Number(row.dur.toFixed(2));

      if (!grouped[d]) {
        grouped[d] = { pos: 0, neg: 0 };
      }

      if (row.val >= 0) {
        grouped[d].pos += row.val;
      } else {
        grouped[d].neg += row.val;
      }
    });

    const x = Object.keys(grouped)
      .map(Number)
      .sort((a, b) => a - b);

    const pos = x.map(k => grouped[k].pos);
    const neg = x.map(k => grouped[k].neg);
    const valores = [...pos, ...neg];

    return (
      <div key={`${dia}-${clave}`}>
        <Plot
          data={[
            {
              x,
              y: pos,
              type: "bar",
              name: "R > 0",
              marker: { color: "#d4af37" }
            },
            {
              x,
              y: neg,
              type: "bar",
              name: "R < 0",
              marker: { color: "#666666" }
            }
          ]}
          layout={{
            ...getPlotlyLayout(`${dia} - ${estrategia}`, valores),
            barmode: "relative"
          }}
          style={{ width: "100%", height: "400px" }}
        />
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-12">
      {dias.map((dia) => {
        const estrategiaMejor = mejores[dia];

        return (
          <div key={dia} className="flex flex-col gap-8">
            {estrategiaMejor &&
              renderGrafico(
                dataMix,
                dia,
                estrategiaMejor,
                estrategiaMejor
              )}

            {renderGrafico(
              dataPersonalizada,
              dia,
              personalizada.nombre,
              CLAVE_PERSONALIZADA,
              true
            )}
          </div>
        );
      })}
    </div>
  );
}
