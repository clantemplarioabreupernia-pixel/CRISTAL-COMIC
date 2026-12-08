# Paradigma Sintergia — Manifiesto Técnico
**Autor del paradigma y diseño de arquitectura:** Javier Alberto Abreu Molina  
**Universo:** Cristal Cómics / Teatro Dimensional  
**Licencia:** Apache-2.0  

---

## 1. Definición y Fundamento Ontológico

**Sintergia** no es un motor de render tradicional ni una tubería de rasterizado convencional. Es la síntesis entre *materia computada* y *percepción consciente*.

En la computación gráfica clásica, los píxeles son valores pasivos en un framebuffer modificados por shaders basados en el reloj de la CPU/GPU (wall-clock time). En **Sintergia**, el universo es un **Tejido Vivo** de partículas viscoelásticas dotadas de masa, volumen, memoria elástica y respiración rítmica. La historia dramática no "dibuja" sobre una pantalla: **esculpe la materia** alterando su potencial tensorial. El render es simplemente el testigo óptico que captura el estado físico del tejido en instantes discretos.

---

## 2. Arquitectura de Dos Secuencias en Paralelo

El núcleo del paradigma descansa en la separación formal y estricta entre dos secuencias autónomas:

```
┌────────────────────────────────────────────────────────┐
│  SECUENCIA A: SIMULACIÓN (TejidoVivo)                  │
│  - Matemática pura: SoA con Stride 7                   │
│  - dt = 1/60s estricto, determinista (xorshift32)      │
│  - No conoce píxeles, ni canvas, ni formato MP4        │
│  - Modulación viscoelástica según beats dramáticos     │
└──────────────────────────┬─────────────────────────────┘
                           │ Sincronización por ESTADO
                           │ (Frame Boundary: paso = frame * subpasos)
                           ▼
┌────────────────────────────────────────────────────────┐
│  SECUENCIA B: CAPTURA Y ÓPTICA (Sintergia Compositor)  │
│  - Lee el estado del tejido en el punto exacto         │
│  - Aplica Gating Perceptual (Ley de Weber)             │
│  - Decimación y asignación de materiales (Atlas)       │
│  - Composición óptica 2.5D con ilustraciones del cuento │
│  - Emisión de frames a la sesión de render             │
└────────────────────────────────────────────────────────┘
```

### 2.1 Desacoplamiento Temporal
Las dos secuencias **NO** se sincronizan mediante el reloj de la computadora (`performance.now()` o `Date.now()`). Se sincronizan exclusivamente por **estado ordinal**:
1. Para renderizar el frame $N$, la captura solicita al tejido el estado en $t = N / \text{fps}$.
2. Si la simulación aún no computó los subpasos físicos correspondientes, avanza de manera determinista hasta alcanzarlos.
3. El resultado es 100% reproducible bit a bit en cualquier procesador, independientemente de la velocidad de CPU o latencia de red.

---

## 3. Principios y Leyes del Tejido Vivo

### 3.1 Pauli Flat Array (Estructura SoA con Stride 7)
Para garantizar máxima localidad de caché y cero sobrecarga de recolector de basura (GC), las 3.000 células del tejido se almacenan en un `Float32Array` contiguo:

$$\text{Offset de célula } i = i \times 7$$

| Índice relativo | Parámetro | Rango / Unidad | Función |
| :--- | :--- | :--- | :--- |
| `[+0]` | $x$ | $[-1.0, 1.0]$ | Posición horizontal en el espacio de fase |
| `[+1]` | $y$ | $[-1.0, 1.0]$ | Posición vertical en el espacio de fase |
| `[+2]` | $z$ | $[0.0, 5.0]$ | Profundidad de capa (0 = fondo, 5 = frente) |
| `[+3]` | $v_x$ | $\mathbb{R}$ | Velocidad horizontal con arrastre viscoso |
| `[+4]` | $v_y$ | $\mathbb{R}$ | Velocidad vertical con arrastre viscoso |
| `[+5]` | $\phi$ (respiración) | $[0.0, 1.0]$ | Fase osmótica y oscilación metabólica |
| `[+6]` | $\tau$ (tensión) | $[0.0, 1.0]$ | Potencial elástico y excitación armónica |

### 3.2 Ley Némesis (Disipación Viscoelástica)
La conservación de energía está modulada por la constante de disipación $k_{\text{nemesis}}$ del universo. Ante un incremento abrupto de tensión narrativa (el lobo acechando o la rotura de la cesta), la aceleración celular responde a la ecuación viscoelástica:

$$\mathbf{a}_i = \frac{\mathbf{F}_{\text{cohesión}} + \mathbf{F}_{\text{respiración}} - k_d \cdot \mathbf{v}_i}{m_i}$$

Donde la fuerza de relajación atrae a la célula a su posición de equilibrio homeostático con un factor de restitución dependiente del material asignado en el Atlas.

### 3.3 Ley de Weber (Gating Perceptual)
Basada en la psicofísica de Ernst Heinrich Weber: *un estímulo solo es percibido si el cambio relativo supera una fracción constante de la intensidad basal*.

En Sintergia, el compositor no dibuja células cuya excitación sensorial sea subumbral:

$$\Delta \phi = |\phi_{\text{actual}} - \phi_{\text{base}}|$$

$$\text{Renderizar célula } i \iff \frac{\Delta \phi}{\phi_{\text{base}} + \epsilon} \ge K_{\text{weber}} \quad (K_{\text{weber}} \approx 0.08)$$

Esto filtra micro-ruidos estocásticos y asegura que el 100% de los polígonos dibujados aporten información dramática perceptible al ojo humano.

### 3.4 Axioma de los 10.000 Triángulos
El presupuesto geométrico activo por cuadro se gobierna dinámicamente:
- En momentos de reposo (Acto 1: el sendero pacífico), el tejido respira con baja densidad celular activa (filtro Weber estricto).
- En el clímax (Acto 2: confrontación en la cabaña a $t=180\text{s}$), el umbral se expande y hasta $10.000$ vértices triangulares transmiten la dispersión Cauchy de la capa roja y el pelaje del lobo.

### 3.5 Protocolo Quantum Vanish
Para evitar fugas de memoria en renders largos (18.000 cuadros a 60 fps en 5 minutos):
- Los buffers de imagen intermedios (blobs de lote) se transfieren inmediatamente al backend y se purgan con `URL.revokeObjectURL`.
- Las matrices de deformación temporal se descartan tan pronto como se sella el frame boundary.
- La memoria heap del navegador permanece plana (<150 MB) durante todo el proceso.

---

## 4. Sello de Resonancia (Ledger Criptográfico)

Cada frame producido contiene su propio hash FNV-1a o SHA-256 de estado físico:

$$H_f = \text{Hash}\Big(\text{frame\_idx} \,\|\, \mathbf{X}_{\text{células}} \,\|\, \tau_{\text{beat}} \,\|\, \text{seed}\Big)$$

Al cerrarse la sesión de producción, el **Ledger de Resonancia** concatena los hashes de los 18.000 frames en un árbol Merkle determinista, cuyo hash raíz se graba indeleblemente en:
1. `manifest.json` dentro del archivo `.cristal`.
2. Las pistas atómicas del contenedor MP4 (`movflags +faststart`).
3. La ficha de verificación formal Z3 SMT-LIB2 (`verificacion.smt2`).

---

## 5. Conclusión
El Paradigma Sintergia transforma el cómic animado de una simple secuencia de diapositivas a una sinfonía biológica determinista, donde la historia de Caperucita Roja y el Lobo cobra vida a través de las leyes fundamentales de la física computacional y la armonía hermética.
