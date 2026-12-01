
"use client";

import Plot from "react-plotly.js";
import { getPlotlyLayout } from "@/lib/plotlyStyle";
import { reconstruirMix } from "@/lib/calculosEstadisticas";

type Props = {
  data: any[];
  estrategias: string[];
};

export default function HorasFijasChart({ data, estrategias }: Props) {

  const dataMix = reconstruirMix(data);

  const horas = [3, 7, 11, 15, 19, 23];

  const parseFecha = (str: string) => {
    if (!str) return null;

    const [fechaPart, horaPart] = str.split(" ");
    if (!fechaPart || !horaPart) return null;

    const [d, m, y] = fechaPart.split("/").map(Number);
    const [hh, mm] = horaPart.split(":").map(Number);

    return new Date(y, m - 1, d, hh, mm);
  };

  const procesar = (rows: any[], estrategia: string) => {

    const grouped: Record<number, number> = {};

    horas.forEach(hora => {
      grouped[hora] = 0;
    });

    rows.forEach((r: any) => {

      const fecha = parseFecha(r["Fecha"]);

      if (!fecha || isNaN(fecha.getTime())) return;

      const hora = fecha.getHours();

      if (!horas.includes(hora)) return;

      const val = Number(r[estrategia]);

      if (!Number.isFinite(val)) return;

      grouped[hora] += val;
    });

    return {
      x: horas.map(h => `${String(h).padStart(2, "0")}:00`),
      y: horas.map(h => Number(grouped[h].toFixed(2)))
    };
  };

  return (
    <div className="flex flex-col gap-12">

      {estrategias.map((estrategia: string) => {

        if (!estrategia || estrategia === "id") return null;

        const resultado = procesar(dataMix, estrategia);

        return (
          <div
            key={estrategia}
            className="border-b border-[#333] pb-10"
          >

            <h3 className="text-center text-[#d4af37] text-lg mb-4 font-bold">
              {estrategia}
            </h3>

            <div className="w-full">

              <Plot
                data={[
                  {
                    x: resultado.x,
                    y: resultado.y,
                    type: "scatter",
                    mode: "lines+markers",
                    name: estrategia,
                    line: {
                      color: "#d4af37",
                      width: 3
                    },
                    marker: {
                      color: "#d4af37",
                      size: 9
                    }
                  }
                ]}
                layout={{
                  ...getPlotlyLayout(
                    `Resultado por hora - ${estrategia}`,
                    resultado.y
                  ),
                  height: 350,
                  xaxis: {
                    title: { text: "Hora de entrada" },
                    type: "category",
                    categoryorder: "array",
                    categoryarray: resultado.x
                  },
                  yaxis: {
                    title: { text: "Resultado acumulado" },
                    zeroline: true
                  },
                  showlegend: false
                }}
                config={{
                  responsive: true,
                  displayModeBar: false
                }}
                style={{
                  width: "100%"
                }}
                useResizeHandler
              />

            </div>

          </div>
        );
      })}

    </div>
  );
}
