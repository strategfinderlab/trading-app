
"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";

import HorasFijasTabla from "../../../components/charts/HorasFijasTabla";

import {
  getStrategies,
  calcularMejores,
  normalizarDia
} from "../../../lib/calculos";

const SLChart = dynamic(
  () => import("../../../components/charts/SLChart"),
  { ssr: false }
);

const DuracionChart = dynamic(
  () => import("../../../components/charts/DuracionChart"),
  { ssr: false }
);

const MixDiaMesChart = dynamic(
  () => import("../../../components/charts/MixDiaMesChart"),
  { ssr: false }
);

export default function AnalisisPage() {
  const [data, setData] = useState<any[]>([]);
  const [mejores, setMejores] = useState<Record<string, string>>({});

  const procesarDatos = (d: any[]) => {
    if (!Array.isArray(d)) return;

    const cleaned = d.map((row: any) => ({
      ...row,
      "Día semana": normalizarDia(row["Día semana"])
    }));

    const filtered = cleaned.filter(
      (r: any) =>
        String(r["Contabilizar"]).toUpperCase() === "SI"
    );

    setData(filtered);

    const strats = getStrategies(filtered);
    const mej = calcularMejores(filtered, strats);

    setMejores(mej);
  };

  useEffect(() => {
    fetch("/api/entradas")
      .then(res => res.json())
      .then(d => {
        localStorage.setItem("entradas", JSON.stringify(d));
        procesarDatos(d);
      })
      .catch(error => {
        console.error("Error cargando las entradas:", error);
      });
  }, []);

  // Todas las estrategias registradas, sin limitarse
  // a las que el cálculo considera mejores.
  const estrategiasAnalisis = Array.from(
    new Set([
      "MIX",
      ...getStrategies(data).filter(
        (e: string) => Boolean(e) && e !== "id"
      )
    ])
  );

  return (
    <div className="p-6 text-white">

      <h2 className="text-2xl font-bold mb-6 border-b border-[#d4af37] pb-2">
        📉 Análisis por Tamaño SL
      </h2>

      <SLChart
        data={data}
        estrategias={[
          "MIX",
          ...Object.values(mejores).filter(Boolean)
        ]}
      />

      <h2 className="text-2xl font-bold mt-12 mb-6 border-b border-[#d4af37] pb-2">
        ⏱️ Análisis por Duración
      </h2>

      <DuracionChart
        data={data}
        mejores={mejores}
      />

      <h2 className="text-2xl font-bold mt-12 mb-6 border-b border-[#d4af37] pb-2">
        📅 Análisis MIX por día del mes
      </h2>

      <MixDiaMesChart data={data} />

      <h2 className="text-2xl font-bold mt-12 mb-6 border-b border-[#d4af37] pb-2">
        🕒 Análisis por día y hora
      </h2>

      <p className="text-gray-400 text-sm mb-6">
        Número de entradas y resultado acumulado de todas las estrategias
        para cada día de la semana y hora de entrada.
        Solo se incluyen operaciones contabilizadas.
      </p>

      <HorasFijasTabla
        data={data}
        estrategias={estrategiasAnalisis}
      />

    </div>
  );
}
