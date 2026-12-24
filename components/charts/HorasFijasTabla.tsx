
"use client";

import { reconstruirMix } from "@/lib/calculosEstadisticas";
import {
  obtenerDatosConEstrategiaPersonalizada
} from "@/lib/estrategiaPersonalizada";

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

  const [fechaPart, horaPart] = String(str).split(" ");

  if (!fechaPart || !horaPart) return null;

  const [d, m, y] = fechaPart.split("/").map(Number);
  const [hh, mm] = horaPart.split(":").map(Number);

  const fecha = new Date(y, m - 1, d, hh, mm);

  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function convertirResultado(valor: any): number | null {
  if (valor === null || valor === undefined || valor === "") {
    return null;
  }

  const raw = String(valor)
    .replace(/R/gi, "")
    .replace(/BE/gi, "0")
    .replace(",", ".")
    .trim();

  if (!raw) return null;

  const numero = Number(raw);

  return Number.isFinite(numero) ? numero : null;
}

function formatoResultado(valor: number | null) {
  if (valor === null) return "—";

  return valor.toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function calcularMejor(
  entradas: any[],
  estrategias: string[]
) {
  if (entradas.length === 0 || estrategias.length === 0) {
    return {
      nombre: "—",
      resultado: null
    };
  }

  const resultados = estrategias
    .map(estrategia => {
      let total = 0;
      let operacionesValidas = 0;

      entradas.forEach((r: any) => {
        const valor = convertirResultado(r[estrategia]);

        if (valor === null) return;

        total += valor;
        operacionesValidas += 1;
      });

      // Una estrategia sin operaciones válidas no compite.
      if (operacionesValidas === 0) return null;

      return {
        nombre: estrategia,
        resultado: Number(total.toFixed(2))
      };
    })
    .filter((r): r is {
      nombre: string;
      resultado: number;
    } => r !== null);

  if (resultados.length === 0) {
    return {
      nombre: "—",
      resultado: null
    };
  }

  const mejorResultado = Math.max(
    ...resultados.map(r => r.resultado)
  );

  const ganadoras = resultados.filter(
    r => Math.abs(r.resultado - mejorResultado) < 0.000001
  );

  return {
    nombre: ganadoras.map(r => r.nombre).join(" / "),
    resultado: mejorResultado
  };
}

function colorResultado(valor: number | null) {
  if (valor === null) return "text-gray-400";
  if (valor > 0) return "text-green-400";
  if (valor < 0) return "text-red-400";
  return "text-gray-400";
}

export default function HorasFijasTabla({
  data,
  estrategias
}: Props) {

  // Reconstruimos el MIX original antes de aplicar la personalizada.
  const dataMix = reconstruirMix(data);

  // Aplicamos la configuración guardada en el navegador.
  const resultadoPersonalizado =
    obtenerDatosConEstrategiaPersonalizada(dataMix);

  const operacionesConPersonalizada = resultadoPersonalizado.data;

  // Estrategias originales: nunca incluimos MIX en la competición.
  const estrategiasUnicas = Array.from(
    new Set(
      estrategias.filter(
        e =>
          Boolean(e) &&
          e !== "id" &&
          e !== "MIX"
      )
    )
  );

  // Añadimos la personalizada solo si tiene operaciones válidas.
  if (
    resultadoPersonalizado.entradas > 0 &&
    !estrategiasUnicas.includes(resultadoPersonalizado.nombre) &&
    resultadoPersonalizado.nombre !== "MIX"
  ) {
    estrategiasUnicas.push(resultadoPersonalizado.nombre);
  }

  // Preparar las operaciones y sus fechas.
  const operaciones = operacionesConPersonalizada
    .map((r: any) => ({
      ...r,
      fechaCalculada: parseFecha(r["Fecha"])
    }))
    .filter((r: any) => r.fechaCalculada !== null);

  // ==========================================
  // TABLA 1: MEJOR ESTRATEGIA POR HORA
  // SEMANA COMPLETA
  // ==========================================

  const resultadosHora = horas.map(hora => {
    const entradas = operaciones.filter(
      (r: any) =>
        r.fechaCalculada.getHours() === hora
    );

    const mejor = calcularMejor(
      entradas,
      estrategiasUnicas
    );

    return {
      hora,
      entradas: entradas.length,
      ...mejor
    };
  });

  // ==========================================
  // TABLA 2: MEJOR ESTRATEGIA POR DÍA Y HORA
  // ==========================================

  const resultadosDiaHora: any[] = [];

  dias.forEach(dia => {
    horas.forEach(hora => {
      const entradas = operaciones.filter(
        (r: any) =>
          r["Día semana"] === dia &&
          r.fechaCalculada.getHours() === hora
      );

      const mejor = calcularMejor(
        entradas,
        estrategiasUnicas
      );

      resultadosDiaHora.push({
        dia,
        hora,
        entradas: entradas.length,
        ...mejor
      });
    });
  });

  return (
    <div className="flex flex-col gap-12 w-full">

      {/* TABLA 1: SEMANA COMPLETA POR HORA */}

      <section>
        <h3 className="text-lg font-bold text-[#d4af37] mb-4">
          🕒 Mejor estrategia por hora (semana completa)
        </h3>

        <p className="text-sm text-gray-400 mb-4">
          Se comparan todas las operaciones de cada hora,
          independientemente del día de la semana.
        </p>

        <div className="overflow-x-auto rounded-lg border border-[#333]">
          <table className="w-full min-w-[550px] text-sm text-white">
            <thead className="bg-[#202020] text-[#d4af37]">
              <tr>
                <th className="px-4 py-4 text-left">Hora</th>
                <th className="px-4 py-4 text-center">Entradas</th>
                <th className="px-4 py-4 text-left">Mejor estrategia</th>
                <th className="px-4 py-4 text-right">Resultado</th>
              </tr>
            </thead>

            <tbody>
              {resultadosHora.map(fila => (
                <tr
                  key={fila.hora}
                  className="border-t border-[#333] bg-[#151515]"
                >
                  <td className="px-4 py-4 font-semibold">
                    {String(fila.hora).padStart(2, "0")}:00
                  </td>

                  <td className="px-4 py-4 text-center">
                    {fila.entradas}
                  </td>

                  <td className="px-4 py-4 font-bold text-[#d4af37]">
                    {fila.nombre}
                  </td>

                  <td
                    className={`px-4 py-4 text-right font-semibold ${
                      colorResultado(fila.resultado)
                    }`}
                  >
                    {formatoResultado(fila.resultado)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* TABLA 2: CADA DÍA Y CADA HORA */}

      <section>
        <h3 className="text-lg font-bold text-[#d4af37] mb-4">
          📅 Mejor estrategia por día y hora
        </h3>

        <p className="text-sm text-gray-400 mb-4">
          Se busca la mejor estrategia para cada combinación
          de día de la semana y hora de entrada.
        </p>

        <div className="overflow-x-auto rounded-lg border border-[#333]">
          <table className="w-full min-w-[600px] text-sm text-white">
            <thead className="bg-[#202020] text-[#d4af37]">
              <tr>
                <th className="px-4 py-4 text-left">Día</th>
                <th className="px-4 py-4 text-center">Hora</th>
                <th className="px-4 py-4 text-center">Entradas</th>
                <th className="px-4 py-4 text-left">Mejor estrategia</th>
                <th className="px-4 py-4 text-right">Resultado</th>
              </tr>
            </thead>

            <tbody>
              {resultadosDiaHora.map((fila, index) => (
                <tr
                  key={`${fila.dia}-${fila.hora}`}
                  className={`border-t border-[#333] ${
                    index % 2 === 0
                      ? "bg-[#151515]"
                      : "bg-[#1c1c1c]"
                  }`}
                >
                  <td className="px-4 py-3 font-semibold">
                    {fila.dia}
                  </td>

                  <td className="px-4 py-3 text-center">
                    {String(fila.hora).padStart(2, "0")}:00
                  </td>

                  <td className="px-4 py-3 text-center">
                    {fila.entradas}
                  </td>

                  <td className="px-4 py-3 font-bold text-[#d4af37]">
                    {fila.nombre}
                  </td>

                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      colorResultado(fila.resultado)
                    }`}
                  >
                    {formatoResultado(fila.resultado)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-gray-500">
        Se comparan las estrategias individuales y la personalizada,
        excluyendo MIX. Las estrategias sin operaciones válidas no
        compiten. En caso de empate se muestran todas las ganadoras.
      </p>
    </div>
  );
}
