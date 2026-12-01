
"use client";

import { reconstruirMix } from "@/lib/calculosEstadisticas";

type Props = {
  data: any[];
  estrategias: string[];
};

const dias = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo"
];

const horas = [3, 7, 11, 15, 19, 23];

function parseFecha(str: string) {
  if (!str) return null;

  const [fechaPart, horaPart] = str.split(" ");

  if (!fechaPart || !horaPart) return null;

  const [d, m, y] = fechaPart.split("/").map(Number);
  const [hh, mm] = horaPart.split(":").map(Number);

  const fecha = new Date(y, m - 1, d, hh, mm);

  return isNaN(fecha.getTime()) ? null : fecha;
}

function formatoResultado(valor: number) {
  return valor.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

export default function HorasFijasTabla({
  data,
  estrategias
}: Props) {

  // Reconstruimos MIX igual que en el análisis por horas.
  const dataMix = reconstruirMix(data);

  const estrategiasUnicas = Array.from(
    new Set(
      estrategias.filter(
        e => Boolean(e) && e !== "id"
      )
    )
  );

  const resultados: any[] = [];

  dias.forEach(dia => {
    horas.forEach(hora => {

      const entradas = dataMix.filter((r: any) => {
        const fecha = parseFecha(r["Fecha"]);

        if (!fecha) return false;

        return (
          r["Día semana"] === dia &&
          fecha.getHours() === hora
        );
      });

      const fila: any = {
        dia,
        hora,
        entradas: entradas.length
      };

      estrategiasUnicas.forEach(estrategia => {

        fila[estrategia] = entradas.reduce(
          (total: number, r: any) => {
            const valor = Number(r[estrategia]);

            return total + (
              Number.isFinite(valor) ? valor : 0
            );
          },
          0
        );

      });

      resultados.push(fila);
    });
  });

  return (
    <div className="w-full mt-6">

      <div className="overflow-x-auto rounded-lg border border-[#333]">

        <table className="w-full min-w-max text-sm text-right text-white">

          <thead className="bg-[#202020] text-[#d4af37]">

            <tr>
              <th className="px-4 py-4 text-left sticky left-0 bg-[#202020] z-10">
                Día
              </th>

              <th className="px-4 py-4">
                Hora
              </th>

              <th className="px-4 py-4">
                Entradas
              </th>

              {estrategiasUnicas.map(estrategia => (
                <th
                  key={estrategia}
                  className="px-4 py-4 whitespace-nowrap"
                >
                  {estrategia}
                </th>
              ))}

            </tr>

          </thead>

          <tbody>

            {resultados.map((fila, index) => (

              <tr
                key={`${fila.dia}-${fila.hora}`}
                className={`border-t border-[#333] ${
                  index % 2 === 0
                    ? "bg-[#111]"
                    : "bg-[#191919]"
                }`}
              >

                <td className="px-4 py-3 text-left font-semibold sticky left-0 z-10 bg-inherit">
                  {fila.dia}
                </td>

                <td className="px-4 py-3 whitespace-nowrap">
                  {String(fila.hora).padStart(2, "0")}:00
                </td>

                <td className="px-4 py-3 font-semibold">
                  {fila.entradas}
                </td>

                {estrategiasUnicas.map(estrategia => {

                  const valor = fila[estrategia];

                  return (
                    <td
                      key={estrategia}
                      className={`px-4 py-3 font-medium ${
                        valor > 0
                          ? "text-green-400"
                          : valor < 0
                          ? "text-red-400"
                          : "text-gray-400"
                      }`}
                    >
                      {formatoResultado(valor)}
                    </td>
                  );

                })}

              </tr>

            ))}

          </tbody>

        </table>

      </div>

      <p className="text-xs text-gray-500 mt-3">
        7 días × 6 horas. Los resultados representan la suma
        acumulada de cada estrategia. Las combinaciones sin
        operaciones muestran cero.
      </p>

    </div>
  );
}
