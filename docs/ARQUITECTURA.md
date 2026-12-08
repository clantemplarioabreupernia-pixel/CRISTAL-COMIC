# Arquitectura del Sistema — Sintergia & Cristal Cómics
**Arquitecto del Sistema:** Javier Alberto Abreu Molina  
**Framework:** React 19 + TypeScript 5.8 + Vite + Node.js Express + FFmpeg  
**Licencia:** Apache-2.0  

---

## 1. Visión Global de la Arquitectura

El sistema está concebido como una canalización modular de extremo a extremo, desacoplada en subsistemas de matemática pura, verificación formal lógica, síntesis de medios audiovisuales y empaquetado inmutable:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        ENTRADA: GUION / RECETA                         │
│             (Receta JSON / Script Q-Omega con 8 Leyes)                 │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│             SUBSISTEMA DE VALIDACIÓN Y VERIFICACIÓN FORMAL             │
│  - sintergia.motor.lexico.ts: Tokenizador y analizador sintáctico      │
│  - sintergia.motor.verificador.ts: Generador SMT-LIB2 y Z3 Solver (SAT)│
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ Si SAT = true
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                     SUBSISTEMA DE FÍSICA Y MATERIA                     │
│  - atlas.materia.ts: 15 Materiales Grimm (óptica, Cauchy, viscosidad)  │
│  - tejido.atlas.ts: Adaptador entre capas y catálogo de materia        │
│  - engine/TejidoVivo.ts: SoA Stride 7, 3000 células en 6 capas        │
│  - engine/deterministic.ts: xorshift32 PRNG (cero Math.random)         │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                SUBSISTEMA DE COREOGRAFÍA Y COMPOSICIÓN                 │
│  - engine/Sintergia.ts: Coordinador de captura por estado              │
│  - Gating de Weber, dispersión espectral, síntesis de audio de cristal │
│  - Streaming por lotes (25 frames/lote) a la API de render             │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   SUBSISTEMA BACKEND Y CODIFICACIÓN                    │
│  - server/renderServer.ts: Sesiones en RAM (/api/render/session/*)     │
│  - FFmpeg H.264 (-preset veryfast, -crf 23, -pix_fmt yuv420p)          │
│  - Muxing estricto de audio WAV sintetizado                            │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 SUBSISTEMA DE EMPAQUETADO DETERMINISTA                 │
│  - sintergia.packer.ts: Generador de contenedor .cristal (ZIP Store)   │
│  - Incluye: manifest.json, guion.qomega, ledger.json, video.mp4,       │
│    audio.wav, verificacion.smt2, verificacion.salida y fichas/*.yaml   │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Descripción de Componentes Clave

### 2.1 `src/engine/TejidoVivo.ts` (La Materia Computacional)
- **Propósito**: Simulación continua de un medio viscoelástico estructurado en 6 capas dimensionales (sendero, bosque profundo, casa de la abuela, caperucita, lobo, cazador).
- **Estructura**: `Float32Array` contiguo con 3.000 células (500 por capa) indexadas con `STRIDE = 7`.
- **Ecuaciones**: Integración de Euler semi-implícita con disipación viscosa (`dissipationK`), atracción elástica a anclas hexagonales y modulación de respiración $\phi(t)$.
- **Determinismo**: Alimentado exclusivamente por `xorshift32` inicializado con el hash del fingerprint de la obra.

### 2.2 `src/engine/Sintergia.ts` (Coreografía y Captura)
- **Propósito**: Ejecuta las dos secuencias en paralelo (simulación y captura de frames).
- **Funcionalidad**:
  - Aplica Gating de Weber para dibujar únicamente las células que superan el umbral psicofísico.
  - Compone en tiempo real las capas de fondo, deformación de malla y figuras con gradientes inspirados en el Atlas de Materia.
  - Calcula en cada frame el hash de estado del tejido y alimenta el ledger criptográfico.

### 2.3 `src/atlas.materia.ts` (Catálogo de Materia Grimm)
Define 15 materiales con 12 propiedades físico-ópticas y dramáticas:
1. `capa_roja_lana` (rojo escarlata, emisivo, alta viscoelástica)
2. `piel_nina` (dispersión subsuperficial, fragilidad humana)
3. `pelo_castano` (anisotropía media)
4. `pelaje_lobo` (negro azulado profundo, alta absorción)
5. `ojo_lobo` (ámbar fosforescente, alto índice de refracción)
6. `dientes_lobo` (marfil reflectivo, dureza máxima)
7. `vestido_abuela` (lino lavanda envejecido)
8. `madera_puerta` (roble texturado)
9. `tierra_bosque` (humus húmedo, absorción casi total)
10. `hojas_arbol` (verde esmeralda translúcido con dispersión)
11. `tronco_arbol` (corteza rugosa)
12. `cielo_diafano` (azul cielo con atmósfera difusa)
13. `luz_ventana` (haz volumétrico dorado)
14. `cesta_mimbre` (tejido elástico ocre)
15. `flores_campo` (amarillo y violeta vibrante)

### 2.4 `src/sintergia.motor.lexico.ts` & `src/sintergia.motor.verificador.ts`
- **Léxico**: Reconoce el lenguaje declarativo Q-Omega (`obra`, `escena`, `plano`, `duracion`, `material`, `figura`, etc.), garantizando que la receta cumpla la gramática antes de tocar la GPU.
- **Verificador Z3 SMT**: Convierte las reglas herméticas en fórmulas lógicas de primer orden (`QF_LIA`). Demuestra formalmente:
  - Duración total positiva y suma exacta de planos.
  - Existencia de un plano de clímax con materiales de alta tensión dramática (`capa_roja_lana` o `pelaje_lobo`).
  - Declaración balanceada de figuras en reposo vs. conflicto.
  - Emite estado `sat` (aprobado para render) o `unsat` (rechazado con contraejemplo).

### 2.5 `src/sintergia.packer.ts` (Contenedor Inmutable `.cristal`)
- Genera archivos ZIP deterministas sin compresión ("Store", bit flag 0) implementados en TypeScript puro sin dependencias externas.
- Graba timestamps deterministas (ej. epoch fijo 2026-10-31 06:00:00) para garantizar que dos ejecuciones idénticas produzcan exactamente el mismo checksum SHA-256 byte a byte.
- Estructura del archivo:
  ```
  caperucita-cap-01.cristal (ZIP)
  ├── manifest.json
  ├── guion.qomega
  ├── verificacion.smt2
  ├── verificacion.salida
  ├── ledger.json
  ├── video.mp4
  ├── audio.wav
  └── fichas/
      ├── capa_roja_lana.yaml
      ├── pelaje_lobo.yaml
      └── ...
  ```

### 2.6 `src/server/renderServer.ts` (Backend de Render y Streaming)
- **Problema resuelto**: Las plataformas de nube y proxies inversos limitan el payload a 32 MB. Un envío completo de 18.000 frames en un solo POST causa error HTTP 413.
- **Solución implementada**:
  - `/api/render/session/open`: Inicializa sesión y reserva buffer temporal.
  - `/api/render/session/frames`: Recibe lotes de 25 frames JPEG (peso aproximado: 1.5 - 2.5 MB por lote).
  - `/api/render/session/close`: Invoca FFmpeg de manera limpia con timeout seguro (5 minutos con `AbortController` y `SIGKILL` en caso de estancamiento).
  - Ensambla el MP4 con H.264 y muxea la pista de audio WAV generada por el sintetizador armónico.

---

## 3. Interfaces de Usuario

- **`TeatroDimensionalCanvas.tsx`**: Visualizador dinámico con soporte de transformaciones de perspectiva y monitoreo de leyes herméticas.
- **`SintergiaCanvas.tsx`**: Visor de última generación del Tejido Vivo. Incluye modos `sintergia`, `exploded` (separación 3D de capas), y `tejido-puro` (visualización de partículas y resortes de tensión), con rotación orbital 3D por ratón y telemetría en tiempo real.
- **`CristalMediaLoader.tsx`**: Reproductor y desempacador de archivos `.cristal`. Permite cargar cualquier `.cristal` generado o predeterminado, ver el video master MP4, inspeccionar el guion Q-Omega, leer el veredicto Z3 y verificar los hashes del Ledger.
- **`RenderModal.tsx`**: Panel de control de la Fábrica de Render, con streaming de logs en tiempo real, barra de progreso y descarga directa de video y cristal.
