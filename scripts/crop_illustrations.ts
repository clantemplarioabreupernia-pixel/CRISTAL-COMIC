import { createCanvas, loadImage } from '@napi-rs/canvas';
import fs from 'fs';
import path from 'path';

async function crop() {
  const dir = path.join(process.cwd(), 'public/assets/illustrations');
  
  // Page 1: Caperucita en el bosque
  const p1 = await loadImage(path.join(dir, 'page_01.png'));
  // Illustration is roughly x: 230 to 1100, y: 620 to 1320 (in 1653x2339)
  // Let's create an extracted high-quality crop
  const c1 = createCanvas(900, 720);
  const ctx1 = c1.getContext('2d');
  ctx1.drawImage(p1, 230, 620, 880, 700, 0, 0, 900, 720);
  fs.writeFileSync(path.join(dir, 'scene1_bosque.png'), c1.toBuffer('image/png'));
  console.log('Saved scene1_bosque.png');

  // Page 2: Encuentro con el lobo y camino a la abuela
  const p2 = await loadImage(path.join(dir, 'page_02.png'));
  // Top left illustration: x: 220 to 880, y: 190 to 650
  const c2 = createCanvas(680, 480);
  const ctx2 = c2.getContext('2d');
  ctx2.drawImage(p2, 220, 190, 660, 460, 0, 0, 680, 480);
  fs.writeFileSync(path.join(dir, 'scene2_encuentro.png'), c2.toBuffer('image/png'));
  console.log('Saved scene2_encuentro.png');

  // Page 3: Lobo en la cama
  const p3 = await loadImage(path.join(dir, 'page_03.png'));
  // Top illustration: x: 220 to 670, y: 190 to 780
  const c3 = createCanvas(480, 620);
  const ctx3 = c3.getContext('2d');
  ctx3.drawImage(p3, 220, 190, 440, 590, 0, 0, 480, 620);
  fs.writeFileSync(path.join(dir, 'scene3_lobo_cama.png'), c3.toBuffer('image/png'));
  console.log('Saved scene3_lobo_cama.png');

  // Page 3: Cazador y el lobo
  // Bottom illustration: x: 220 to 670, y: 1060 to 1680
  const c4 = createCanvas(480, 640);
  const ctx4 = c4.getContext('2d');
  ctx4.drawImage(p3, 220, 1060, 440, 620, 0, 0, 480, 640);
  fs.writeFileSync(path.join(dir, 'scene4_cazador.png'), c4.toBuffer('image/png'));
  console.log('Saved scene4_cazador.png');

  // Page 4: Estanque y final
  const p4 = await loadImage(path.join(dir, 'page_04.png'));
  // Illustration on right: x: 820 to 1270, y: 230 to 830
  const c5 = createCanvas(480, 620);
  const ctx5 = c5.getContext('2d');
  ctx5.drawImage(p4, 820, 230, 440, 600, 0, 0, 480, 620);
  fs.writeFileSync(path.join(dir, 'scene5_estanque.png'), c5.toBuffer('image/png'));
  console.log('Saved scene5_estanque.png');
}

crop().catch(console.error);
