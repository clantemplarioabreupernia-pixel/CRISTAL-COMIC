import { createCanvas, loadImage } from '@napi-rs/canvas';
import { EJEMPLO_CAPERUCITA } from '../src/comic.schema';
import { renderFrame, FrameRenderContext, TeatroState } from '../src/comic.renderer';
import fs from 'fs';
import path from 'path';

async function renderSamples() {
  const width = 1280;
  const height = 720;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const state = new TeatroState(EJEMPLO_CAPERUCITA.gender.container.length, EJEMPLO_CAPERUCITA.mentalism.seed);

  // Load illustrations
  const assets = new Map<string, any>();
  const scenes = ['scene1_bosque', 'scene2_encuentro', 'scene3_lobo_cama', 'scene4_cazador', 'scene5_estanque'];
  for (const s of scenes) {
    const p = path.join(process.cwd(), 'public/assets/illustrations', `${s}.png`);
    assets.set(s, await loadImage(p));
  }

  const rc: FrameRenderContext = {
    width,
    height,
    recipe: EJEMPLO_CAPERUCITA,
    state,
    assets,
  };

  const sampleTimes = [10, 100, 230, 288, 298];
  for (const t of sampleTimes) {
    renderFrame(ctx as any, t, rc);
    const buf = canvas.toBuffer('image/png');
    const outPath = path.join(process.cwd(), 'public/assets/illustrations', `preview_t${t}.png`);
    fs.writeFileSync(outPath, buf);
    console.log(`Rendered sample at t=${t}s -> ${outPath}`);
  }
}

renderSamples().catch(console.error);
