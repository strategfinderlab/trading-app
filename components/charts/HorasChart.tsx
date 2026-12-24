"use client";

import Plot from "react-plotly.js";
import { getPlotlyLayout } from "@/lib/plotlyStyle";
import { reconstruirMix } from "@/lib/calculosEstadisticas";
import { obtenerDatosConEstrategiaPersonalizada } from "@/lib/estrategiaPersonalizada";

const CLAVE_PERSONALIZADA = "__SFL_PERSONALIZADA__";

export default function HorasChart({ data, estrategias }: any) {
  const dataMix = reconstruirMix(data);

  const personalizada = obtenerDatosConEstrategiaPersonalizada(dataMix);

  const dataPersonalizada = personalizada.data.map((row: any) => ({
    ...row,
    [CLAVE_PERSONALIZADA]: row[personalizada.nombre]
  }));

  const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];

  const parseFecha = (str: string) => {
    if (!str) return null;

    const [fechaPart, horaPart] = str.split(" ");
    if (!fechaPart || !horaPart) return null;

    const [d, m, y] = fechaPart.split("/").map(Number);
    const [hh, mm] = horaPart.split(":").map(Number);

    const fecha = new Date(y, m - 1, d, hh, mm);

    return Number.isNaN(fecha.getTime()) ? null : fecha;
  };

  const procesar = (rows: any[], estrategia: string) => {
    const grouped: Record<number, number> = {};

    rows.forEach((r: any) => {
      const fecha = parseFecha(r["Fecha"]);
      if (!fecha) return;

      const raw = r[estrategia];

      if (raw === "" || raw === undefined || raw === null) return;

      const val = Number(
        String(raw)
          .replace(/R/gi, "")
          .replace(/BE/gi, "0")
          .replace(",", ".")
          .trim()
      );

      if (!Number.isFinite(val)) return;

      const hora = fecha.getHours();

      if (grouped[hora] === undefined) {
        grouped[hora] = 0;
      }

      grouped[hora] += val;
    });

    const x = Object.keys(grouped)
      .map(Number)
      .sort((a, b) => a - b);

    const y = x.map(h => Number(grouped[h].toFixed(2)));

    return { x, y };
  };

  // Estrategias originales recibidas desde la página.
  const estrategiasMostrar = [
    ...new Set<string>(
      (estrategias ?? []).filter(
        (e: any): e is string =>
          typeof e === "string" && e !== "" && e !== "id"
      )
    )
  ].map((nombre: string) => ({
    clave: nombre,
    nombre
  }));

  // Añadimos la personalizada sin modificar las originales.
  if (
    personalizada.entradas > 0 &&
    personalizada.nombre !== "MIX" &&
    !estrategiasMostrar.some(
      (e: any) => e.nombre === personalizada.nombre
    )
  ) {
    estrategiasMostrar.push({
      clave: CLAVE_PERSONALIZADA,
      nombre: personalizada.nombre
    });
  }

  return (
    <div className="flex flex-col gap-16">
      {estrategiasMostrar.map(({ clave, nombre }) => {
        const esPersonalizada = clave === CLAVE_PERSONALIZADA;

        const filas = esPersonalizada
          ? dataPersonalizada.filter(
              (r: any) =>
                String(r["Contabilizar"]).trim().toUpperCase() === "SI"
            )
          : dataMix;

        const global = procesar(filas, esPersonalizada ? CLAVE_PERSONALIZADA : clave);

        if (global.x.length === 0) return null;

        return (
          <div
            key={clave}
            className="border-b border-[#333] pb-10"
          >
            <h3 className="text-center text-[#d4af37] text-lg mb-4 font-bold">
              {nombre}
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Plot
                data={[
                  {
                    x: global.x.map(h => `${h}:00`),
                    y: global.y,
                    type: "scatter",
                    mode: "lines+markers",
                    name: "Global"
                  }
                ]}
                layout={{
                  ...getPlotlyLayout("Todos", global.y),
                  height: 250
                }}
              />

              {dias.map((dia) => {
                const dfDia = filas.filter(
                  (r: any) => r["Día semana"] === dia
                );

                const res = procesar(
                  dfDia,
                  esPersonalizada ? CLAVE_PERSONALIZADA : clave
                );

                if (res.x.length === 0) return null;

                return (
                  <Plot
                    key={dia}
                    data={[
                      {
                        x: res.x.map(h => `${h}:00`),
                        y: res.y,
                        type: "scatter",
                        mode: "lines+markers",
                        name: dia
                      }
                    ]}
                    layout={{
                      ...getPlotlyLayout(dia, res.y),
                      height: 250
                    }}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
