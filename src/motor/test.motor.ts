// src/motor/test.motor.ts
import { MotorQOmega } from "./motor";
import { ejecutarPipelineNode } from "./ejecutor.node.ts";
import { EJEMPLO_CAPERUCITA } from "../comic.schema";
import { LEXICO_CINE_V1, validarLexico, hashLexico } from "./lexico.cine";
import { Compositor } from "./compositor";

function fallar(msg: string): never {
  console.error("✗ FALLO:", msg);
  process.exit(1);
}

async function main() {
  console.log("=== TEST DEL MOTOR Q-OMEGA (NODE + Z3 + FFMPEG REAL) ===\n");

  // 1. Validar léxico
  const erroresLexico = validarLexico(LEXICO_CINE_V1);
  if (erroresLexico.length > 0) fallar(`Léxico inválido:\n${erroresLexico.join("\n")}`);
  console.log(`✓ Léxico válido: ${LEXICO_CINE_V1.herramientas.length} herramientas, hash=${hashLexico(LEXICO_CINE_V1)}`);

  // 2. Componer pipeline
  const compositor = new Compositor(LEXICO_CINE_V1);
  const intencion = {
    descripcion: "Capítulo 1 de Caperucita como .cristal",
    dominio: "cine" as const,
    tipoObra: "caperucita" as const,
    parametros: {},
  };
  const pipeline = compositor.componer(intencion);
  if (!pipeline.valido) fallar(`Pipeline inválido: ${pipeline.razon}`);
  console.log(`✓ Pipeline: ${pipeline.herramientas.map((h) => h.id).join(" → ")}`);

  // 3. Ejecutar pipeline completo con Z3 + ffmpeg reales
  console.log("\n--- Ejecutando pipeline (Z3 + ffmpeg reales) ---\n");
  const resultado = await ejecutarPipelineNode(
    pipeline,
    EJEMPLO_CAPERUCITA,
    10,   // fps
    640,  // width (más rápido para test)
    360,  // height
    (p) => {
      if (p.porcentaje % 20 === 0 || p.porcentaje === 100) {
        console.log(`  [${p.porcentaje}%] ${p.fase}: ${p.detalle}`);
      }
    }
  );

  // 4. Resultados
  console.log("\n=== RESULTADOS ===");
  console.log(`✓ Frames generados: ${resultado.framesGenerados}`);
  console.log(`✓ Sello de resonancia: ${resultado.selloResonancia}`);
  console.log(`✓ Ledger root: ${resultado.ledgerRoot}`);
  console.log(`✓ SMT2: ${resultado.smt2Bytes} bytes`);
  console.log(`✓ MP4: ${resultado.videoBytes} bytes`);
  console.log(`✓ .cristal: ${resultado.cristalBytes} bytes`);
  console.log(`✓ sha256: ${resultado.sha256}`);

  // 5. Validaciones duras
  if (resultado.smt2Bytes < 100) fallar(`SMT2 vacío: ${resultado.smt2Bytes} bytes`);
  if (resultado.videoBytes < 10000) fallar(`MP4 demasiado chico: ${resultado.videoBytes} bytes`);
  if (resultado.sha256.length !== 64) fallar(`sha256 inválido`);
  if (resultado.framesGenerados === 0) fallar(`0 frames`);

  console.log("\n=== TODO VERDE — MOTOR REAL FUNCIONANDO ===");
}

main().catch((e) => {
  console.error("✗ Error:", e);
  process.exit(1);
});
