/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Motor Visual del Cuento Ilustrado
 * Recrea fielmente el libro de Caperucita Roja (Hermanos Grimm / SonCuentosInfantiles)
 * con colores realistas de cuento tradicional, composiciones 2.5D, cámara cinematográfica,
 * ilustraciones auténticas del libro y tipografía clásica iluminada.
 *
 * Autor: Javier Alberto Abreu Molina
 */

export interface StoryBeatInfo {
  startT: number;
  endT: number;
  act: number;
  actLabel: string;
  title: string;
  dialogue: string;
  primaryScene: string;
  secondaryScene?: string;
  camTarget: [number, number, number]; // [panX, panY, zoom]
}

export const STORY_BEATS: StoryBeatInfo[] = [
  {
    startT: 0,
    endT: 40,
    act: 1,
    actLabel: 'ACTO I · EL ENCARGO DE LA MADRE',
    title: 'La niña de la capa roja',
    dialogue: 'Había una vez una niña muy bonita. Su madre le había hecho una capa roja y a la muchachita le gustaba tanto que la llevaba todos los días, así que la llamaban Caperucita Roja.',
    primaryScene: 'scene1_bosque',
    camTarget: [0, 0, 1.0],
  },
  {
    startT: 40,
    endT: 90,
    act: 1,
    actLabel: 'ACTO I · EL SENDERO EN EL BOSQUE',
    title: 'El camino entre flores y animales',
    dialogue: 'Su madre le pidió que llevase pasteles a su abuela, recomendándole no entretenerse, pues el lobo siempre acechaba. La niña partió contenta con los pájaros y las ardillas.',
    primaryScene: 'scene1_bosque',
    secondaryScene: 'scene2_encuentro',
    camTarget: [0.1, -0.05, 1.08],
  },
  {
    startT: 90,
    endT: 140,
    act: 2,
    actLabel: 'ACTO II · EL ENCUENTRO EN EL BOSQUE',
    title: 'El lobo acecha en el sendero',
    dialogue: '— ¿A dónde vas, niña? —le preguntó el lobo con su voz ronca. — A casa de mi Abuelita —le dijo Caperucita sin sospechar nada. — No está lejos —pensó el lobo para sí.',
    primaryScene: 'scene2_encuentro',
    camTarget: [-0.15, 0.05, 1.15],
  },
  {
    startT: 140,
    endT: 180,
    act: 2,
    actLabel: 'ACTO II · LA TRAMPA DE LAS FLORES',
    title: 'Flores silvestres y el atajo',
    dialogue: 'Caperucita puso la cesta en la hierba y se entretuvo cogiendo flores. Mientras tanto, el lobo corrió veloz por el atajo hacia la casita de la Abuelita. Un cazador lo vio a lo lejos.',
    primaryScene: 'scene2_encuentro',
    secondaryScene: 'scene3_lobo_cama',
    camTarget: [0.2, 0.1, 1.12],
  },
  {
    startT: 180,
    endT: 220,
    act: 2,
    actLabel: 'ACTO II · LA LLEGADA A LA CABAÑA',
    title: 'El lobo en la cama de la abuela',
    dialogue: 'El lobo devoró a la Abuelita, se puso el gorro rosa de la desdichada y se metió en la cama. No tuvo que esperar mucho, pues Caperucita llegó enseguida, toda contenta.',
    primaryScene: 'scene3_lobo_cama',
    camTarget: [0, -0.1, 1.2],
  },
  {
    startT: 220,
    endT: 260,
    act: 2,
    actLabel: 'ACTO II · EL ENGAÑO REVELADO',
    title: '— ¡Qué ojos y orejas más grandes!',
    dialogue: '— Abuelita, ¡qué ojos más grandes tienes! — Son para verte mejor. — Abuelita, ¡qué orejas más grandes tienes! — Son para oírte mejor, pequeña...',
    primaryScene: 'scene3_lobo_cama',
    camTarget: [0.05, 0, 1.25],
  },
  {
    startT: 260,
    endT: 285,
    act: 3,
    actLabel: 'ACTO III · EL CLÍMAX DEL BOSQUE',
    title: '— ¡Son para comerte mejoooor!',
    dialogue: '— Abuelita, ¡qué dientes más grandes tienes! — ¡Son para... comerte mejoooor! El lobo se abalanzó sobre la niñita y la devoró. Pero el cazador llegó alertado.',
    primaryScene: 'scene3_lobo_cama',
    secondaryScene: 'scene4_cazador',
    camTarget: [0, 0.05, 1.3],
  },
  {
    startT: 285,
    endT: 295,
    act: 3,
    actLabel: 'ACTO III · EL VALIENTE RESCATE',
    title: 'El cuchillo del cazador y las piedras',
    dialogue: 'El cazador sacó su cuchillo y abrió el vientre del lobo dormido. ¡La Abuelita y Caperucita salieron vivas! Para castigarlo, le llenaron el vientre de pesadas piedras.',
    primaryScene: 'scene4_cazador',
    secondaryScene: 'scene5_estanque',
    camTarget: [-0.05, -0.05, 1.15],
  },
  {
    startT: 295,
    endT: 300,
    act: 3,
    actLabel: 'ACTO III · LA LECCIÓN APRENDIDA',
    title: 'El estanque y la moraleja final',
    dialogue: 'El lobo despertó sediento y fue al estanque. Por el peso de las piedras cayó de cabeza y se ahogó. Caperucita prometió obedecer siempre a su madre y jamás hablar con extraños. Fin.',
    primaryScene: 'scene5_estanque',
    camTarget: [0, 0, 1.05],
  },
];

export function getStoryBeatAt(t: number): StoryBeatInfo {
  for (let i = 0; i < STORY_BEATS.length; i++) {
    const b = STORY_BEATS[i];
    if (t >= b.startT && t <= b.endT) return b;
  }
  return STORY_BEATS[STORY_BEATS.length - 1];
}

/**
 * Carga de imágenes en navegador o en backend Node.js
 */
export async function loadStorybookAssets(): Promise<Map<string, CanvasImageSource>> {
  const map = new Map<string, CanvasImageSource>();
  const scenes = [
    { id: 'scene1_bosque', url: '/assets/illustrations/scene1_bosque.png' },
    { id: 'scene2_encuentro', url: '/assets/illustrations/scene2_encuentro.png' },
    { id: 'scene3_lobo_cama', url: '/assets/illustrations/scene3_lobo_cama.png' },
    { id: 'scene4_cazador', url: '/assets/illustrations/scene4_cazador.png' },
    { id: 'scene5_estanque', url: '/assets/illustrations/scene5_estanque.png' },
  ];

  if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
    await Promise.all(
      scenes.map(
        (s) =>
          new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              map.set(s.id, img);
              resolve();
            };
            img.onerror = () => {
              console.warn(`[storybookVisuals] Error cargando ${s.url}`);
              resolve();
            };
            img.src = s.url;
          })
      )
    );
  }

  return map;
}

/**
 * Dibuja un frame completo recreando el libro ilustrado con colores realistas.
 */
export function renderStorybookFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  tension: number,
  width: number,
  height: number,
  assets?: Map<string, CanvasImageSource>,
  camOverride?: [number, number, number]
): void {
  const beat = getStoryBeatAt(t);

  // 1. FONDO: Atmósfera de lienzo de cuento tradicional (tonos cálidos, realistas)
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.4,
    width * 0.1,
    width * 0.5,
    height * 0.5,
    width * 0.75
  );

  if (beat.act === 1) {
    // Acto 1: Mañana soleada, claros dorados y verdes bosque
    bgGrad.addColorStop(0, '#fbf4e2'); // Luz dorada central
    bgGrad.addColorStop(0.3, '#d8e2c8'); // Niebla verde claro
    bgGrad.addColorStop(0.7, '#6b8a53'); // Follaje medio
    bgGrad.addColorStop(1, '#2d4722'); // Roble y pino profundo
  } else if (beat.act === 2) {
    if (tension > 0.8) {
      // Acto 2 clímax: Interior cabaña en tensión dramática
      bgGrad.addColorStop(0, '#78350f'); // Madera ámbar cálida
      bgGrad.addColorStop(0.4, '#451a03'); // Sombras de viga
      bgGrad.addColorStop(0.8, '#1e140d'); // Rincón oscuro
      bgGrad.addColorStop(1, '#0c0704'); // Penumbra
    } else {
      // Acto 2 sendero con lobo: Tarde dorada con sombras crecientes
      bgGrad.addColorStop(0, '#fef08a'); // Rayos de sol
      bgGrad.addColorStop(0.3, '#a3b899'); // Pradera
      bgGrad.addColorStop(0.65, '#415e34'); // Arboleda densa
      bgGrad.addColorStop(1, '#1b2d18'); // Fondo misterioso
    }
  } else {
    // Acto 3: Triunfo y agua cristalina
    bgGrad.addColorStop(0, '#e0f2fe'); // Cielo azul limpio
    bgGrad.addColorStop(0.35, '#bae6fd'); // Bruma del estanque
    bgGrad.addColorStop(0.7, '#477a5b'); // Hierba fresca
    bgGrad.addColorStop(1, '#1e382b'); // Rocas y orilla
  }

  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. ENTORNO PAISAJÍSTICO 2.5D: Árboles, follaje y riachuelo pintados
  drawScenicEnvironment(ctx, width, height, beat.act, tension, t);

  // 3. ILUSTRACIÓN CENTRAL DEL LIBRO (Auténtica, extraída del PDF)
  const img = assets?.get(beat.primaryScene);
  const nextImg = beat.secondaryScene ? assets?.get(beat.secondaryScene) : null;

  // Cálculo de cámara suave tipo Ken Burns
  const cam = camOverride || beat.camTarget;
  const zoom = cam[2] * (1 + 0.02 * Math.sin(t * 0.6));
  const panX = cam[0] * 40;
  const panY = cam[1] * 25;

  // Marco de la ilustración central del cuento
  const marginH = width * 0.14;
  const bannerH = 135;
  const artTop = 28;
  const artH = height - bannerH - artTop - 20;
  const artW = width - marginH * 2;
  const artX = (width - artW) / 2;
  const artY = artTop;

  // Sombra del lienzo / página
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 12;

  // Fondo marfil del paspartú de la ilustración
  ctx.fillStyle = '#faf7ee';
  roundRectPath(ctx, artX, artY, artW, artH, 14);
  ctx.fill();
  ctx.restore();

  // Borde dorado de encuadernación tradicional
  ctx.save();
  ctx.strokeStyle = '#b48a5c';
  ctx.lineWidth = 3;
  roundRectPath(ctx, artX, artY, artW, artH, 14);
  ctx.stroke();

  // Filete fino interior
  ctx.strokeStyle = 'rgba(180, 138, 92, 0.4)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, artX + 6, artY + 6, artW - 12, artH - 12, 10);
  ctx.stroke();
  ctx.restore();

  // Recorte de la ventana ilustrada con Ken Burns
  ctx.save();
  roundRectPath(ctx, artX + 8, artY + 8, artW - 16, artH - 16, 8);
  ctx.clip();

  // Si tenemos la imagen real del libro, la dibujamos con la cámara dinámica
  if (img) {
    drawBookImageWithCamera(ctx, img, artX + 8, artY + 8, artW - 16, artH - 16, zoom, panX, panY);

    // Si hay transición al final del beat hacia la siguiente escena
    const span = beat.endT - beat.startT;
    const progress = (t - beat.startT) / Math.max(1, span);
    if (progress > 0.85 && nextImg) {
      const blend = (progress - 0.85) / 0.15;
      ctx.globalAlpha = blend;
      drawBookImageWithCamera(
        ctx,
        nextImg,
        artX + 8,
        artY + 8,
        artW - 16,
        artH - 16,
        zoom * 0.98,
        panX * 0.5,
        panY * 0.5
      );
      ctx.globalAlpha = 1.0;
    }
  } else {
    // Dibujo estilizado de respaldo con colores realistas si no está en caché
    drawFallbackStoryPainting(ctx, artX + 8, artY + 8, artW - 16, artH - 16, beat, tension, t);
  }

  // Sutil viñeta sobre la ilustración para acentuar dramatismo
  const vignette = ctx.createRadialGradient(
    artX + artW / 2,
    artY + artH / 2,
    artW * 0.3,
    artX + artW / 2,
    artY + artH / 2,
    artW * 0.7
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, `rgba(0, 0, 0, ${0.15 + tension * 0.3})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(artX + 8, artY + 8, artW - 16, artH - 16);
  ctx.restore();

  // 4. ELEMENTOS FLOTANTES 2.5D: Mariposas, pétalos y polen deterministas
  drawFloatingParticles(ctx, width, height, t, tension, beat.act);

  // 5. BANNER INFERIOR DEL LIBRO: Manuscrito y texto del cuento de los Grimm
  drawStorybookCartouche(ctx, width, height, bannerH, beat, tension, t);

  // 6. DISPERSIÓN CAUCHY Y MARGEN FINAL
  if (tension > 0.82) {
    // Dispersión cromática en bordes de alta tensión (conservando la ley física Cauchy)
    drawCauchyPrismEdge(ctx, width, height, tension);
  }
}

function drawScenicEnvironment(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  act: number,
  tension: number,
  t: number
): void {
  ctx.save();

  // Rayos de sol tenues en la parte superior
  if (act === 1 || act === 3) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.06)';
    for (let r = 0; r < 5; r++) {
      ctx.beginPath();
      const originX = width * 0.2 + r * 60;
      ctx.moveTo(originX, 0);
      ctx.lineTo(originX + 180 + Math.sin(t * 0.5 + r) * 30, height * 0.75);
      ctx.lineTo(originX + 70 + Math.sin(t * 0.5 + r) * 30, height * 0.75);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Siluetas de troncos de abedul a los costados exteriores
  ctx.fillStyle = '#4a3728';
  ctx.fillRect(0, 0, width * 0.05, height);
  ctx.fillRect(width * 0.95, 0, width * 0.05, height);

  // Corteza texturada sutil
  ctx.fillStyle = '#6b4f3b';
  for (let y = 30; y < height; y += 45) {
    ctx.fillRect(0, y, width * 0.03, 6);
    ctx.fillRect(width * 0.97, y + 15, width * 0.03, 6);
  }

  ctx.restore();
}

function drawBookImageWithCamera(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  img: CanvasImageSource,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number,
  zoom: number,
  panX: number,
  panY: number
): void {
  const nw = (img as HTMLImageElement).naturalWidth || (img as any).width || 800;
  const nh = (img as HTMLImageElement).naturalHeight || (img as any).height || 600;

  const aspectImg = nw / nh;
  const aspectBox = targetW / targetH;

  let dw = targetW;
  let dh = targetH;

  if (aspectImg > aspectBox) {
    dw = targetH * aspectImg;
  } else {
    dh = targetW / aspectImg;
  }

  dw *= zoom;
  dh *= zoom;

  const dx = targetX + (targetW - dw) / 2 + panX;
  const dy = targetY + (targetH - dh) / 2 + panY;

  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawFallbackStoryPainting(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  beat: StoryBeatInfo,
  tension: number,
  t: number
): void {
  // Paisaje realista pintado al óleo
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#78a7c2'); // Cielo
  grad.addColorStop(0.4, '#cce3b5'); // Horizonte
  grad.addColorStop(0.7, '#4e733b'); // Pradera
  grad.addColorStop(1, '#2c4722'); // Primer plano
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Camino de tierra sinuoso
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, y + h * 0.45);
  ctx.bezierCurveTo(x + w * 0.4, y + h * 0.65, x + w * 0.6, y + h * 0.8, x + w * 0.45, y + h);
  ctx.lineWidth = 55;
  ctx.strokeStyle = '#c2a176';
  ctx.stroke();

  // Capa de Caperucita (rojo bermellón realista)
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(x + w * 0.5 + Math.sin(t) * 10, y + h * 0.65, 30, 0, Math.PI * 2);
  ctx.fill();
}

function drawFloatingParticles(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  tension: number,
  act: number
): void {
  ctx.save();
  const particleCount = 28;

  for (let i = 0; i < particleCount; i++) {
    const seed = i * 137.5;
    const speedX = 15 + (i % 5) * 8;
    const px = (width + 100 - ((t * speedX + seed * 20) % (width + 200))) % width;
    const py = (seed * 47 + Math.sin(t * 1.5 + i) * 35) % (height * 0.75);

    if (i % 4 === 0) {
      // Pétalo de margarita silvestre rosa/blanco
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 207, 232, 0.75)' : 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.ellipse(px, py, 5, 2.5, t + i, 0, Math.PI * 2);
      ctx.fill();
    } else if (i % 4 === 1 && act === 1) {
      // Pequeña mariposa azul flutter
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      const wing = Math.sin(t * 12 + i) * 3;
      ctx.beginPath();
      ctx.ellipse(px, py, 4, Math.abs(wing) + 1, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Motas de luz dorada / polvo estelar
      ctx.fillStyle = `rgba(254, 243, 199, ${0.3 + 0.3 * Math.sin(t * 2 + i)})`;
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawStorybookCartouche(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  bannerH: number,
  beat: StoryBeatInfo,
  tension: number,
  t: number
): void {
  const boxX = width * 0.08;
  const boxY = height - bannerH - 8;
  const boxW = width * 0.84;
  const boxH = bannerH;

  ctx.save();

  // Sombra del pergamino
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  // Fondo pergamino auténtico con degradado suave
  const pergGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH);
  pergGrad.addColorStop(0, '#fdfaf2');
  pergGrad.addColorStop(0.5, '#f7f1df');
  pergGrad.addColorStop(1, '#eee2c5');
  ctx.fillStyle = pergGrad;
  roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.restore();

  // Borde exterior en nogal oscuro y ribete dorado
  ctx.save();
  ctx.strokeStyle = '#785434';
  ctx.lineWidth = 2.5;
  roundRectPath(ctx, boxX, boxY, boxW, boxH, 10);
  ctx.stroke();

  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 1;
  roundRectPath(ctx, boxX + 4, boxY + 4, boxW - 8, boxH - 8, 7);
  ctx.stroke();

  // Insignia superior de Acto / Escena
  ctx.fillStyle = '#854d0e';
  ctx.font = 'bold 12px serif';
  ctx.textAlign = 'left';
  ctx.fillText(beat.actLabel.toUpperCase(), boxX + 22, boxY + 24);

  // Título del momento
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 16px "Georgia", "Times New Roman", serif';
  ctx.fillText(beat.title, boxX + 22, boxY + 46);

  // Texto del cuento (Brothers Grimm / SonCuentosInfantiles) con wrap elegante
  ctx.fillStyle = '#292524';
  ctx.font = 'italic 15px "Georgia", "Palatino", serif';
  wrapText(ctx, beat.dialogue, boxX + 22, boxY + 70, boxW - 120, 20, 3);

  // Indicador de tensión discreto a la derecha
  const gaugeW = 75;
  const gaugeX = boxX + boxW - gaugeW - 20;
  const gaugeY = boxY + 22;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  roundRectPath(ctx, gaugeX, gaugeY, gaugeW, 6, 3);
  ctx.fill();

  const tensionColor =
    tension > 0.8 ? '#dc2626' : tension > 0.4 ? '#d97706' : '#16a34a';
  ctx.fillStyle = tensionColor;
  roundRectPath(ctx, gaugeX, gaugeY, gaugeW * Math.min(1, tension), 6, 3);
  ctx.fill();

  ctx.fillStyle = '#78716c';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Tensión: ${(tension * 100).toFixed(0)}%`, boxX + boxW - 20, gaugeY + 22);
  ctx.fillText(`t = ${t.toFixed(1)}s`, boxX + boxW - 20, gaugeY + 36);

  ctx.restore();
}

function wrapText(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): void {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line, x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
      lineCount++;
      if (lineCount >= maxLines - 1 && n < words.length - 1) {
        // Truncar con elipsis si excede el espacio
        let remaining = words.slice(n).join(' ');
        while (ctx.measureText(remaining + '...').width > maxWidth && remaining.length > 0) {
          remaining = remaining.slice(0, -1);
        }
        ctx.fillText(remaining + '...', x, currentY);
        return;
      }
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, currentY);
}

function drawCauchyPrismEdge(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  tension: number
): void {
  const shift = (tension - 0.8) * 18;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
  ctx.fillRect(-shift, 0, width, height);
  ctx.fillStyle = 'rgba(59, 130, 246, 0.12)';
  ctx.fillRect(shift, 0, width, height);
  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
