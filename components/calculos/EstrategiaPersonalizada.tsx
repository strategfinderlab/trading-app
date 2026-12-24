
"use client";

import { useEffect, useMemo, useState } from "react";
import { reconstruirMix } from "@/lib/calculosEstadisticas";

type ResultadoPersonalizado = {
  nombre: string;
  porDia: Record<string, number>;
  total: number;
  entradasPorDia: Record<string, number>;
  entradasTotal: number;
  serieR: number[];
};

type Props = {
  data: any[];
  estrategias: string[];
  dias: string[];
  onResultadoChange: (resultado: ResultadoPersonalizado) => void;
};

const HORAS = [3, 7, 11, 15, 19, 23];

const STORAGE_KEY = "sfl_estrategia_personalizada_v1";

function convertirR(valor: any): number | null {
  if (valor === null || valor === undefined || valor === "") return null;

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

export default function EstrategiaPersonalizada({
  data,
  estrategias,
  dias,
  onResultadoChange
}: Props) {

  // MIX no se ofrece como opción: solo se pueden elegir estrategias reales.
  const opciones = estrategias.filter(
    e => e && e !== "id" && e !== "MIX"
  );

  const primeraEstrategia = opciones[0] || "";

  const [nombre, setNombre] = useState("Personalizada");

  const [estrategiasDia, setEstrategiasDia] = useState<
    Record<string, string>
  >(
    Object.fromEntries(
      dias.map(dia => [dia, primeraEstrategia])
    )
  );

  const [horasExcluidas, setHorasExcluidas] = useState<number[]>([]);

  // Admite excepciones antiguas "Lunes|23" y nuevas "GLOBAL|23".
  const [excepciones, setExcepciones] = useState<
    Record<string, string>
  >({});

  const [alcanceExcepcion, setAlcanceExcepcion] = useState("GLOBAL");

  const [diaExcepcion, setDiaExcepcion] = useState(
    dias[0] || "Lunes"
  );

  const [horaExcepcion, setHoraExcepcion] = useState(11);

  const [estrategiaExcepcion, setEstrategiaExcepcion] = useState(
    primeraEstrategia
  );

  const [configuracionCargada, setConfiguracionCargada] = useState(false);

  // =====================================================
  // RECONSTRUIR MIX IGUAL QUE EN EL ANÁLISIS POR HORAS
  // =====================================================

  const datosConMix = useMemo(() => {
    return reconstruirMix(data);
  }, [data]);

  // =====================================================
  // CARGAR CONFIGURACIÓN GUARDADA
  // =====================================================

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(STORAGE_KEY);

      if (guardado) {
        const config = JSON.parse(guardado);

        if (typeof config.nombre === "string") {
          setNombre(config.nombre);
        }

        if (config.estrategiasDia) {
          const nuevasEstrategias: Record<string, string> = {};

          dias.forEach(dia => {
            const guardada = config.estrategiasDia[dia];

            nuevasEstrategias[dia] =
              guardada === "" || opciones.includes(guardada)
                ? guardada
                : primeraEstrategia;

          });

          setEstrategiasDia(nuevasEstrategias);
        }

        if (Array.isArray(config.horasExcluidas)) {
          setHorasExcluidas(config.horasExcluidas);
        }

        if (config.excepciones && typeof config.excepciones === "object") {
          // Evitamos recuperar excepciones antiguas que seleccionaban MIX.
          const excepcionesValidas = Object.fromEntries(
            Object.entries(config.excepciones).filter(
              ([, estrategia]) => estrategia !== "MIX"
            )
          );
          setExcepciones(excepcionesValidas as Record<string, string>);
        }

        if (
          config.alcanceExcepcion === "GLOBAL" ||
          config.alcanceExcepcion === "DIA"
        ) {
          setAlcanceExcepcion(config.alcanceExcepcion);
        }

        if (config.diaExcepcion && dias.includes(config.diaExcepcion)) {
          setDiaExcepcion(config.diaExcepcion);
        }

        if (config.horaExcepcion !== undefined) {
          setHoraExcepcion(Number(config.horaExcepcion));
        }

        if (config.estrategiaExcepcion !== undefined) {
          const guardada = config.estrategiaExcepcion;

          setEstrategiaExcepcion(
            guardada === "" ||
            guardada === "NO_CONTAR" ||
            opciones.includes(guardada)
              ? guardada
              : primeraEstrategia
          );
        }
      }
    } catch (error) {
      console.error("Error cargando estrategia personalizada:", error);
    }

    setConfiguracionCargada(true);
  }, []);

  // =====================================================
  // GUARDAR CONFIGURACIÓN AUTOMÁTICAMENTE
  // =====================================================

  useEffect(() => {
    if (!configuracionCargada) return;

    const config = {
      nombre,
      estrategiasDia,
      horasExcluidas,
      excepciones,
      alcanceExcepcion,
      diaExcepcion,
      horaExcepcion,
      estrategiaExcepcion
    };

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(config)
    );

    window.dispatchEvent(
      new Event("sfl:estrategia-personalizada-actualizada")
    );

  }, [
    configuracionCargada,
    nombre,
    estrategiasDia,
    horasExcluidas,
    excepciones,
    alcanceExcepcion,
    diaExcepcion,
    horaExcepcion,
    estrategiaExcepcion
  ]);

  // =====================================================
  // CALCULAR RESULTADOS
  // =====================================================

  const resultados = useMemo(() => {

    const resumen: Record<string, number> = {};
    const entradasPorDia: Record<string, number> = {};
    const serieR: number[] = [];

    dias.forEach(dia => {
      resumen[dia] = 0;
      entradasPorDia[dia] = 0;
    });

    datosConMix.forEach((row: any) => {

      const dia = String(row["Día semana"] || "").trim();

      if (!(dia in resumen)) return;

      if (
        String(row["Contabilizar"]).trim().toUpperCase() !== "SI"
      ) {
        return;
      }

      const hora = obtenerHora(row["Fecha"]);

      if (hora === null) return;

      // 1. Las horas excluidas nunca se contabilizan.
      if (horasExcluidas.includes(hora)) return;

      // 2. Primero buscamos una excepción global para esa hora.
      const claveGlobal = `GLOBAL|${hora}`;

      // 3. Después buscamos la excepción específica del día.
      const claveDia = `${dia}|${hora}`;

      let estrategia = estrategiasDia[dia];

      if (Object.prototype.hasOwnProperty.call(excepciones, claveGlobal)) {

        const excepcionGlobal = excepciones[claveGlobal];

        if (excepcionGlobal === "NO_CONTAR") return;

        if (excepcionGlobal !== "") {
          estrategia = excepcionGlobal;
        }

      } else if (
        Object.prototype.hasOwnProperty.call(excepciones, claveDia)
      ) {

        const excepcionDia = excepciones[claveDia];

        if (excepcionDia === "NO_CONTAR") return;

        if (excepcionDia !== "") {
          estrategia = excepcionDia;
        }
      }

      if (!estrategia) return;

      const valor = convertirR(row[estrategia]);

      if (valor === null) return;

      resumen[dia] += valor;
      entradasPorDia[dia] += 1;

      // Conservamos el orden cronológico original de las operaciones.
      // Las operaciones BE también cuentan como entradas utilizadas.
      serieR.push(valor);
    });

    Object.keys(resumen).forEach(dia => {
      resumen[dia] = Number(resumen[dia].toFixed(2));
    });

    return { resumen, entradasPorDia, serieR };

  }, [
    datosConMix,
    dias,
    estrategiasDia,
    horasExcluidas,
    excepciones
  ]);

  const total = Number(
    dias.reduce(
      (acc, dia) => acc + (resultados.resumen[dia] || 0),
      0
    ).toFixed(2)
  );

  const entradasTotal = dias.reduce(
    (acc, dia) => acc + (resultados.entradasPorDia[dia] || 0),
    0
  );

  // =====================================================
  // ENVIAR RESULTADOS A LA TABLA PRINCIPAL
  // =====================================================

  useEffect(() => {

    onResultadoChange({
      nombre: nombre.trim() || "Personalizada",
      porDia: resultados.resumen,
      total,
      entradasPorDia: resultados.entradasPorDia,
      entradasTotal,
      serieR: resultados.serieR
    });

  }, [nombre, resultados, total, onResultadoChange]);

  // =====================================================
  // FUNCIONES DE CONFIGURACIÓN
  // =====================================================

  function cambiarEstrategiaDia(dia: string, estrategia: string) {
    setEstrategiasDia(prev => ({
      ...prev,
      [dia]: estrategia
    }));
  }

  function alternarHora(hora: number) {
    setHorasExcluidas(prev =>
      prev.includes(hora)
        ? prev.filter(h => h !== hora)
        : [...prev, hora]
    );
  }

  function guardarExcepcion() {

    const clave =
      alcanceExcepcion === "GLOBAL"
        ? `GLOBAL|${horaExcepcion}`
        : `${diaExcepcion}|${horaExcepcion}`;

    setExcepciones(prev => ({
      ...prev,
      [clave]: estrategiaExcepcion
    }));
  }

  function eliminarExcepcion(clave: string) {
    setExcepciones(prev => {
      const copia = { ...prev };
      delete copia[clave];
      return copia;
    });
  }

  function limpiarConfiguracion() {

    setNombre("Personalizada");

    setEstrategiasDia(
      Object.fromEntries(
        dias.map(dia => [
          dia,
          primeraEstrategia
        ])
      )
    );

    setHorasExcluidas([]);
    setExcepciones({});

    setAlcanceExcepcion("GLOBAL");
    setDiaExcepcion(dias[0] || "Lunes");
    setHoraExcepcion(11);
    setEstrategiaExcepcion(primeraEstrategia);
  }

  // =====================================================
  // INTERFAZ
  // =====================================================

  return (
    <div className="rounded-xl border border-[#d4af37] bg-[#171717] p-4 w-full">

      <h3 className="text-xl font-bold text-[#d4af37] mb-2">
        ⚙️ Estrategia personalizada
      </h3>

      <p className="text-sm text-gray-400 mb-5">
        Configura tus propias reglas para combinar estrategias por día y hora.
        Los resultados aparecerán como una fila adicional en la tabla principal.
      </p>

      {/* NOMBRE PERSONALIZADO */}

      <section className="mb-6">

        <label className="block font-bold mb-2">
          Nombre de la estrategia
        </label>

        <input
          type="text"
          value={nombre}
          onChange={e => setNombre(e.target.value)}
          placeholder="Ej. Mi estrategia optimizada"
          className="w-full bg-black border border-[#555] rounded p-2 text-white"
        />

      </section>

      {/* EXCLUSIONES GLOBALES */}

      <section className="mb-6">

        <h4 className="font-bold mb-2">
          1. Horas que no quiero contar
        </h4>

        <p className="text-xs text-gray-400 mb-3">
          Estas horas quedan excluidas todos los días, aunque tengan una excepción configurada.
        </p>

        <div className="grid grid-cols-3 gap-2">

          {HORAS.map(hora => (

            <label
              key={hora}
              className={`flex items-center justify-center gap-2 rounded border p-2 cursor-pointer ${
                horasExcluidas.includes(hora)
                  ? "border-red-500 bg-red-950 text-red-300"
                  : "border-[#444] bg-black"
              }`}
            >

              <input
                type="checkbox"
                checked={horasExcluidas.includes(hora)}
                onChange={() => alternarHora(hora)}
              />

              {String(hora).padStart(2, "0")}:00

            </label>

          ))}

        </div>

      </section>

      {/* ESTRATEGIA POR DÍA */}

      <section className="mb-6">

        <h4 className="font-bold mb-2">
          2. Estrategia general por día
        </h4>

        <div className="space-y-2">

          {dias.map(dia => (

            <div
              key={dia}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-[#333] pb-2"
            >

              <span className="font-medium min-w-24">
                {dia}
              </span>

              <select
                value={estrategiasDia[dia] || ""}
                onChange={e =>
                  cambiarEstrategiaDia(dia, e.target.value)
                }
                className="bg-black border border-[#555] rounded p-2 text-sm flex-1 min-w-36"
              >

                <option value="">
                  No contar
                </option>

                {opciones.map(est => (
                  <option key={est} value={est}>
                    {est}
                  </option>
                ))}

              </select>

            </div>

          ))}

        </div>

      </section>

      {/* EXCEPCIONES */}

      <section className="mb-6">

        <h4 className="font-bold mb-2">
          3. Cambiar estrategia en una hora concreta
        </h4>

        <p className="text-xs text-gray-400 mb-3">
          Puedes cambiar una hora en todos los días o únicamente en un día concreto.
          La excepción global tiene prioridad sobre la excepción específica del día.
        </p>

        <div className="mb-3">

          <label className="block text-xs text-gray-400 mb-1">
            Aplicar el cambio a
          </label>

          <select
            value={alcanceExcepcion}
            onChange={e => setAlcanceExcepcion(e.target.value)}
            className="w-full bg-black border border-[#555] rounded p-2"
          >

            <option value="GLOBAL">
              Todos los días
            </option>

            <option value="DIA">
              Solo un día concreto
            </option>

          </select>

        </div>

        {alcanceExcepcion === "DIA" && (

          <div className="mb-3">

            <label className="block text-xs text-gray-400 mb-1">
              Día
            </label>

            <select
              value={diaExcepcion}
              onChange={e => setDiaExcepcion(e.target.value)}
              className="w-full bg-black border border-[#555] rounded p-2"
            >

              {dias.map(dia => (
                <option key={dia} value={dia}>
                  {dia}
                </option>
              ))}

            </select>

          </div>

        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

          <div>

            <label className="block text-xs text-gray-400 mb-1">
              Hora
            </label>

            <select
              value={horaExcepcion}
              onChange={e => setHoraExcepcion(Number(e.target.value))}
              className="w-full bg-black border border-[#555] rounded p-2"
            >

              {HORAS.map(hora => (
                <option key={hora} value={hora}>
                  {String(hora).padStart(2, "0")}:00
                </option>
              ))}

            </select>

          </div>

          <div>

            <label className="block text-xs text-gray-400 mb-1">
              Estrategia para esa hora
            </label>

            <select
              value={estrategiaExcepcion}
              onChange={e => setEstrategiaExcepcion(e.target.value)}
              className="w-full bg-black border border-[#555] rounded p-2"
            >

              <option value="NO_CONTAR">
                No contar
              </option>

              <option value="">
                Usar estrategia general del día
              </option>

              {opciones.map(est => (
                <option key={est} value={est}>
                  {est}
                </option>
              ))}

            </select>

          </div>

        </div>

        <button
          type="button"
          onClick={guardarExcepcion}
          className="mt-3 w-full rounded bg-[#d4af37] text-black font-bold p-2 hover:bg-[#e6c45b]"
        >
          Aplicar excepción
        </button>

        {Object.keys(excepciones).length > 0 && (

          <div className="mt-4 space-y-2">

            <p className="text-sm font-bold text-[#d4af37]">
              Excepciones configuradas
            </p>

            {Object.entries(excepciones).map(([clave, estrategia]) => {

              const [alcance, hora] = clave.split("|");

              const esGlobal = alcance === "GLOBAL";

              return (

                <div
                  key={clave}
                  className="flex items-center justify-between gap-2 bg-black border border-[#444] rounded p-2 text-sm"
                >

                  <span>
                    {esGlobal ? "Todos los días" : alcance}
                    {" · "}
                    {String(hora).padStart(2, "0")}:00 →{" "}
                    <strong>
                      {estrategia === "NO_CONTAR"
                        ? "No contar"
                        : estrategia || "Estrategia diaria"}
                    </strong>
                  </span>

                  <button
                    type="button"
                    onClick={() => eliminarExcepcion(clave)}
                    className="text-red-400 hover:text-red-300"
                  >
                    Eliminar
                  </button>

                </div>

              );

            })}

          </div>

        )}

      </section>

      <button
        type="button"
        onClick={limpiarConfiguracion}
        className="text-sm text-gray-400 underline mb-4"
      >
        Restablecer configuración
      </button>

      <p className="text-xs text-green-400 mt-2">
        ✓ La configuración se guarda automáticamente en este navegador.
      </p>

    </div>
  );
}
