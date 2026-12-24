
"use client";

import Plot from "react-plotly.js";
import { getPlotlyLayout } from "@/lib/plotlyStyle";
import { reconstruirMix } from "@/lib/calculosEstadisticas";
import { obtenerDatosConEstrategiaPersonalizada } from "@/lib/estrategiaPersonalizada";

const CLAVE_PERSONALIZADA = "__SFL_PERSONALIZADA__";

type Props = {
  data: any[];
  estrategias: string[];
};

export default function SLChart({ data, estrategias }: Props) {
  // Primero reconstruimos el MIX exclusivamente con los datos originales.
  const dataMix = reconstruirMix(data);

  // Después añadimos la estrategia personalizada sin alterar el MIX.
  const personalizada = obtenerDatosConEstrategiaPersonalizada(dataMix);

  const dataPersonalizada = personalizada.data.map((row: any) => ({
    ...row,
    [CLAVE_PERSONALIZADA]: row[personalizada.nombre]
  }));

  const estrategiasLimpias = [
    ...new Set(
      estrategias.filter(e => e && e !== "id")
    )
  ];

  const estrategiasMostrar = [
    ...estrategiasLimpias.map(nombre => ({
      clave: nombre,
      nombre
    })),
    {
      clave: CLAVE_PERSONALIZADA,
      nombre: personalizada.nombre
    }
  ];

  return (
    <div className="flex flex-col gap-12">
      {estrategiasMostrar.map(({ clave, nombre }) => {
        const filas = clave === CLAVE_PERSONALIZADA
          ? dataPersonalizada
          : dataMix;

        const filtered = filas
          .filter((r: any) => {
            const raw = r[clave];

            return (
              String(r["Contabilizar"]).toUpperCase() === "SI" &&
              r["Tamaño SL"] !== "" &&
              raw !== "" &&
              raw !== undefined &&
              raw !== null
            );
          })
          .map((r: any) => ({
            sl: Number(r["Tamaño SL"]),
            val: Number(r[clave])
          }))
          .filter((r: any) =>
            Number.isFinite(r.sl) &&
            Number.isFinite(r.val)
          );

        if (filtered.length === 0) return null;

        const grouped: Record<number, { pos: number; neg: number }> = {};

        filtered.forEach((row: any) => {
          if (!grouped[row.sl]) {
            grouped[row.sl] = { pos: 0, neg: 0 };
          }

          if (row.val >= 0) {
            grouped[row.sl].pos += row.val;
          } else {
            grouped[row.sl].neg += row.val;
          }
        });

        const x = Object.keys(grouped)
          .map(Number)
          .sort((a, b) => a - b);

        const pos = x.map(k => grouped[k].pos);
        const neg = x.map(k => grouped[k].neg);
        const valores = [...pos, ...neg];

        return (
          <div key={clave} className="w-full">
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
                ...getPlotlyLayout(nombre, valores),
                barmode: "relative"
              }}
              style={{ width: "100%", height: "400px" }}
            />
          </div>
        );
      })}
    </div>
  );
}
