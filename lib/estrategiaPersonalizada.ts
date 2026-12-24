
export const STORAGE_KEY = "sfl_estrategia_personalizada_v1";

export type ConfiguracionEstrategiaPersonalizada = {
  nombre?: string;
  estrategiasDia?: Record<string, string>;
  horasExcluidas?: number[];
  excepciones?: Record<string, string>;
};

export type ResultadoAplicacionPersonalizada = {
  nombre: string;
  data: any[];
  total: number;
  entradas: number;
};

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"];

function convertirR(valor: any): number | null {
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

function obtenerHora(fecha: any): number | null {
  if (!fecha) return null;

  const coincidencia = String(fecha).match(/\s(\d{1,2}):\d{2}/);

  if (!coincidencia) return null;

  const hora = Number(coincidencia[1]);

  return Number.isInteger(hora) && hora >= 0 && hora <= 23
    ? hora
    : null;
}

export function leerConfiguracionPersonalizada():
  ConfiguracionEstrategiaPersonalizada | null {
  if (typeof window === "undefined") return null;

  try {
    const guardado = window.localStorage.getItem(STORAGE_KEY);

    if (!guardado) return null;

    const config = JSON.parse(guardado);

    if (!config || typeof config !== "object") return null;

    return config as ConfiguracionEstrategiaPersonalizada;
  } catch (error) {
    console.error(
      "Error leyendo la estrategia personalizada:",
      error
    );

    return null;
  }
}

export function aplicarEstrategiaPersonalizada(
  data: any[],
  config: ConfiguracionEstrategiaPersonalizada | null
): ResultadoAplicacionPersonalizada {
  const nombreOriginal =
    typeof config?.nombre === "string" && config.nombre.trim()
      ? config.nombre.trim()
      : "Personalizada";

  // Evitamos que la estrategia personalizada pueda llamarse MIX.
  const nombre =
    nombreOriginal.toUpperCase() === "MIX"
      ? "Personalizada"
      : nombreOriginal;

  const estrategiasDia = config?.estrategiasDia ?? {};
  const horasExcluidas = config?.horasExcluidas ?? [];
  const excepciones = config?.excepciones ?? {};

  let total = 0;
  let entradas = 0;

  const dataPersonalizada = (data ?? []).map((row: any) => {
    let valorPersonalizado: number | "" = "";

    const dia = String(row["Día semana"] ?? "").trim();

    const contabilizar =
      String(row["Contabilizar"] ?? "")
        .trim()
        .toUpperCase() === "SI";

    if (!contabilizar || !DIAS.includes(dia)) {
      return {
        ...row,
        [nombre]: ""
      };
    }

    const hora = obtenerHora(row["Fecha"]);

    if (hora === null || horasExcluidas.includes(hora)) {
      return {
        ...row,
        [nombre]: ""
      };
    }

    const claveGlobal = `GLOBAL|${hora}`;
    const claveDia = `${dia}|${hora}`;

    let estrategia = estrategiasDia[dia] ?? "";

    // La excepción global tiene prioridad sobre la excepción del día.
    if (
      Object.prototype.hasOwnProperty.call(
        excepciones,
        claveGlobal
      )
    ) {
      const excepcion = excepciones[claveGlobal];

      if (excepcion === "NO_CONTAR") {
        return {
          ...row,
          [nombre]: ""
        };
      }

      if (excepcion !== "") {
        estrategia = excepcion;
      }
    } else if (
      Object.prototype.hasOwnProperty.call(
        excepciones,
        claveDia
      )
    ) {
      const excepcion = excepciones[claveDia];

      if (excepcion === "NO_CONTAR") {
        return {
          ...row,
          [nombre]: ""
        };
      }

      if (excepcion !== "") {
        estrategia = excepcion;
      }
    }

    if (!estrategia || estrategia === "MIX") {
      return {
        ...row,
        [nombre]: ""
      };
    }

    const valor = convertirR(row[estrategia]);

    if (valor === null) {
      return {
        ...row,
        [nombre]: ""
      };
    }

    valorPersonalizado = valor;
    total += valor;
    entradas += 1;

    return {
      ...row,
      [nombre]: valorPersonalizado
    };
  });

  return {
    nombre,
    data: dataPersonalizada,
    total: Number(total.toFixed(2)),
    entradas
  };
}

export function obtenerDatosConEstrategiaPersonalizada(
  data: any[]
): ResultadoAplicacionPersonalizada {
  const config = leerConfiguracionPersonalizada();

  return aplicarEstrategiaPersonalizada(data, config);
}
