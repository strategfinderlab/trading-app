"use client";

import dynamic from "next/dynamic";
import { reconstruirMix } from "@/lib/calculosEstadisticas";
import { getPlotlyLayout } from "@/lib/plotlyStyle";
import { obtenerDatosConEstrategiaPersonalizada } from "@/lib/estrategiaPersonalizada";

const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false
});

const CLAVE_PERSONALIZADA = "__SFL_PERSONALIZADA__";

export default function SemanalChart({ data, estrategias }: any) {
  // Reconstruimos MIX antes de añadir la columna personalizada.
  const dataMix = reconstruirMix(data);

  const personalizada = obtenerDatosConEstrategiaPersonalizada(dataMix);

  const dataPersonalizada = personalizada.data.map((row: any) => ({
    ...row,
    [CLAVE_PERSONALIZADA]: row[personalizada.nombre]
  }));

  const parseFecha = (fecha: string) => {
    if (!fecha) return null;

    const [datePart, timePart] = fecha.split(" ");
    if (!datePart) return null;

    const [day, month, year] = datePart.split("/");
    const [hour = "00", min = "00"] = (timePart || "").split(":");

    const d = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(min)
    );

    return Number.isNaN(d.getTime()) ? null : d;
  };

  const getSemana = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - (day === 0 ? 6 : day - 1);

    const monday = new Date(d.setDate(diff));
    monday.setHours(0, 0, 0, 0);

    return monday.toISOString();
  };

  // Tipamos explícitamente las estrategias originales.
  const estrategiasOriginales: string[] = [
    ...new Set<string>(
      (estrategias ?? []).filter(
        (e: any): e is string =>
          typeof e === "string" && e !== "" && e !== "id"
      )
    )
  ];

  const estrategiasMostrar = estrategiasOriginales.map(
    (nombre: string) => ({
      clave: nombre,
      nombre
    })
  );

  // Añadimos la personalizada solo si tiene operaciones válidas.
  if (
    personalizada.entradas > 0 &&
    personalizada.nombre !== "MIX" &&
    !estrategiasOriginales.includes(personalizada.nombre)
  ) {
    estrategiasMostrar.push({
      clave: CLAVE_PERSONALIZADA,
      nombre: personalizada.nombre
    });
  }

  return (
    <div className="flex flex-col gap-12">
      {estrategiasMostrar.map(({ clave, nombre }) => {
        const esPersonalizada = clave === CLAVE_PERSONALIZADA;

        const filas = esPersonalizada
          ? dataPersonalizada.filter(
              (row: any) =>
                String(row["Contabilizar"]).trim().toUpperCase() === "SI"
            )
          : dataMix;

        const grouped: Record<string, number> = {};

        filas.forEach((row: any) => {
          const fecha = parseFecha(row["Fecha"]);
          if (!fecha) return;

          const rawOriginal = row[esPersonalizada ? CLAVE_PERSONALIZADA : clave];

          if (
            rawOriginal === "" ||
            rawOriginal === undefined ||
            rawOriginal === null
          ) {
            return;
          }

          const raw = String(rawOriginal)
            .replace(/R/gi, "")
            .replace(/BE/gi, "0")
            .replace(",", ".")
            .trim();

          if (!raw) return;

          const val = Number(raw);

          if (!Number.isFinite(val)) return;

          const semana = getSemana(fecha);

          if (grouped[semana] === undefined) {
            grouped[semana] = 0;
          }

          grouped[semana] += val;
        });

        const semanas = Object.keys(grouped).sort(
          (a, b) =>
            new Date(a).getTime() - new Date(b).getTime()
        );

        const valores = semanas.map(s =>
          Number(grouped[s].toFixed(2))
        );

        if (semanas.length === 0) return null;

        const labels = semanas.map(s => {
          const d = new Date(s);
          const end = new Date(d);
          end.setDate(d.getDate() + 6);

          return `${d.toLocaleDateString()} → ${end.toLocaleDateString()}`;
        });

        return (
          <div key={clave}>
            <h3 className="text-center text-[#d4af37] mb-2 text-lg font-bold">
              {nombre}
            </h3>

            <Plot
              data={[
                {
                  x: labels,
                  y: valores,
                  type: "bar",
                  marker: {
                    color: valores.map((v: number) =>
                      v >= 0 ? "#d4af37" : "#666666"
                    )
                  },
                  hovertemplate:
                    "<b>%{x}</b><br>" +
                    "Resultado: %{y:.2f}<extra></extra>"
                }
              ]}
              layout={{
                ...getPlotlyLayout("", valores),
                height: 400,
                margin: { l: 40, r: 20, t: 20, b: 160 },
                xaxis: {
                  tickangle: -90
                }
              }}
              style={{ width: "100%" }}
            />
          </div>
        );
      })}
    </div>
  );
}