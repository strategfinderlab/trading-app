
"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from "recharts";

import { reconstruirMix } from "@/lib/calculosEstadisticas";
import { obtenerDatosConEstrategiaPersonalizada } from "@/lib/estrategiaPersonalizada";

type Props = {
  data: any[];
};

function obtenerDia(fecha: any): number | null {
  if (!fecha) return null;

  const partes = String(fecha).split(/[\/-]/);
  const dia = Number(partes[0]);

  return Number.isInteger(dia) && dia >= 1 && dia <= 31
    ? dia
    : null;
}

function convertirNumero(valor: any): number {
  if (valor === null || valor === undefined || valor === "") {
    return 0;
  }

  const numero = Number(String(valor).replace(",", "."));

  return Number.isFinite(numero) ? numero : 0;
}

export default function MixDiaMesChart({ data }: Props) {
  // El MIX se reconstruye antes de añadir la personalizada.
  const dataMix = reconstruirMix(data);

  const personalizada = obtenerDatosConEstrategiaPersonalizada(dataMix);

  const resultados = Array.from({ length: 31 }, (_, i) => {
    const dia = i + 1;

    const entradasDia = dataMix.filter((r: any) =>
      obtenerDia(r["Fecha"]) === dia
    );

    const entradasPersonalizadasDia = personalizada.data.filter(
      (r: any) =>
        obtenerDia(r["Fecha"]) === dia &&
        String(r["Contabilizar"]).toUpperCase() === "SI" &&
        r[personalizada.nombre] !== "" &&
        r[personalizada.nombre] !== undefined &&
        r[personalizada.nombre] !== null
    );

    const totalMix = entradasDia.reduce((sum: number, r: any) => {
      return sum + convertirNumero(r["MIX"]);
    }, 0);

    const totalPersonalizada = entradasPersonalizadasDia.reduce(
      (sum: number, r: any) => {
        return sum + convertirNumero(r[personalizada.nombre]);
      },
      0
    );

    return {
      dia: String(dia),
      mix: Number(totalMix.toFixed(2)),
      personalizada: Number(totalPersonalizada.toFixed(2)),
      operaciones: entradasDia.length,
      operacionesPersonalizadas: entradasPersonalizadasDia.length
    };
  });

  return (
    <div className="w-full bg-[#111] border border-[#333] rounded-xl p-4">
      <h3 className="text-lg font-bold text-[#d4af37] mb-1">
        Resultados por día del mes
      </h3>

      <p className="text-xs text-gray-400 mb-5">
        Comparación del MIX y la estrategia personalizada.
      </p>

      <div className="w-full h-[350px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={resultados}>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#333"
            />

            <XAxis
              dataKey="dia"
              stroke="#aaa"
              tick={{ fill: "#aaa", fontSize: 11 }}
            />

            <YAxis
              stroke="#aaa"
              tick={{ fill: "#aaa", fontSize: 11 }}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: "#1a1a1a",
                border: "1px solid #d4af37",
                borderRadius: "8px",
                color: "#fff"
              }}
              formatter={(value: any, name: any) => [
                value,
                name === "mix"
                  ? "MIX"
                  : personalizada.nombre
              ]}
              labelFormatter={(label) => `Día ${label}`}
            />

            <ReferenceLine
              y={0}
              stroke="#888"
              strokeDasharray="4 4"
            />

            <Line
              type="monotone"
              dataKey="mix"
              name="MIX"
              stroke="#d4af37"
              strokeWidth={2.5}
              dot={{ fill: "#d4af37", r: 3 }}
              activeDot={{ r: 6 }}
            />

            <Line
              type="monotone"
              dataKey="personalizada"
              name={personalizada.nombre}
              stroke="#5da9e9"
              strokeWidth={2.5}
              dot={{ fill: "#5da9e9", r: 3 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
