
import { reconstruirMix } from "@/lib/calculosEstadisticas";
import {
  obtenerDatosConEstrategiaPersonalizada
} from "@/lib/estrategiaPersonalizada";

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

export const calcularTop3Mensual = (data: any[]) => {
  if (!Array.isArray(data) || data.length === 0) return [];

  // Reconstruimos el MIX exclusivamente con las estrategias originales.
  const dataMix = reconstruirMix(data);

  // Aplicamos la configuración personalizada sin guardar nada en la BD.
  const resultadoPersonalizado =
    obtenerDatosConEstrategiaPersonalizada(dataMix);

  const filtrado = resultadoPersonalizado.data.filter(
    (r: any) =>
      String(r["Contabilizar"] ?? "").trim().toUpperCase() === "SI"
  );

  if (filtrado.length === 0) return [];

  const parseFecha = (fecha: any): Date | null => {
    if (!fecha) return null;

    const [datePart] = String(fecha).split(" ");
    const [d, m, y] = datePart.split("/").map(Number);

    if (!d || !m || !y) return null;

    const date = new Date(y, m - 1, d);
    return Number.isNaN(date.getTime()) ? null : date;
  };

  const base = [
    "Fecha",
    "Día semana",
    "Par",
    "Direc",
    "Link antes",
    "Tamaño SL",
    "Comentarios",
    "Link después",
    "Fecha cierre",
    "Duración",
    "SL/TP",
    "Filtro 1",
    "Filtro 2",
    "Contabilizar",
    "MIX",
    "id"
  ];

  // Detectamos las estrategias originales aunque la primera fila
  // no tenga un resultado numérico para alguna de ellas.
  const estrategiasOriginales = Object.keys(filtrado[0])
    .filter(c => !base.includes(c))
    .filter(c =>
      filtrado.some((row: any) => convertirResultado(row[c]) !== null)
    );

  const nombrePersonalizada = resultadoPersonalizado.nombre;

  const incluirPersonalizada =
    resultadoPersonalizado.entradas > 0 &&
    !estrategiasOriginales.includes(nombrePersonalizada) &&
    nombrePersonalizada !== "MIX";

  const estrategiasTop = [
    ...estrategiasOriginales,
    ...(incluirPersonalizada ? [nombrePersonalizada] : [])
  ];

  const grouped: Record<string, any> = {};

  filtrado.forEach((row: any) => {
    const fecha = parseFecha(row["Fecha"]);
    if (!fecha) return;

    const mes = `${fecha.getFullYear()}-${String(
      fecha.getMonth() + 1
    ).padStart(2, "0")}`;

    if (!grouped[mes]) {
      grouped[mes] = {
        fecha,
        valores: {
          MIX: 0
        } as Record<string, number>,
        conteo: {
          MIX: 0
        } as Record<string, number>
      };

      estrategiasTop.forEach(estrategia => {
        grouped[mes].valores[estrategia] = 0;
        grouped[mes].conteo[estrategia] = 0;
      });
    }

    // MIX siempre se calcula de forma independiente.
    const valorMix = convertirResultado(row["MIX"]);

    if (valorMix !== null) {
      grouped[mes].valores.MIX += valorMix;
      grouped[mes].conteo.MIX += 1;
    }

    // Estrategias originales + personalizada.
    estrategiasTop.forEach(estrategia => {
      const valor = convertirResultado(row[estrategia]);

      if (valor === null) return;

      grouped[mes].valores[estrategia] += valor;
      grouped[mes].conteo[estrategia] += 1;
    });
  });

  const resultado = Object.values(grouped)
    .sort((a: any, b: any) => a.fecha.getTime() - b.fecha.getTime())
    .map((grupo: any) => {
      const mixValor = Number(grupo.valores.MIX.toFixed(2));
      const mixTrades = grupo.conteo.MIX;

      // Solo compiten las estrategias que realmente tienen operaciones
      // válidas en ese mes. MIX queda fuera de esta clasificación.
      const top3 = estrategiasTop
        .filter(estrategia => grupo.conteo[estrategia] > 0)
        .map(estrategia => ({
          nombre: estrategia,
          valor: Number(grupo.valores[estrategia].toFixed(2)),
          trades: grupo.conteo[estrategia]
        }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, 3);

      const mesTexto = grupo.fecha.toLocaleDateString("es-ES", {
        month: "long",
        year: "numeric"
      });

      return {
        mes: mesTexto,
        mix: {
          nombre: "MIX",
          valor: mixValor,
          trades: mixTrades
        },
        top: top3
      };
    });

  return resultado;
};
