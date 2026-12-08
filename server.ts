// server.ts
// Servidor Express con Vite middleware en dev y endpoint /api/render.
//
// Autor: Javier Alberto Abreu Molina
// Licencia: Apache-2.0

import express from 'express';
import { createServer as createViteServer } from 'vite';
import { renderRouter, sessions } from './src/server/renderServer';
import path from 'path';

async function startServer() {
  const app = express();
  const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;

  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ extended: true, limit: '100mb' }));

  // Endpoint de salud
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, sessions: sessions.size, ts: Date.now() });
  });

  // Montar router de render (/api/render)
  app.use('/api', renderRouter);

  const rootDir = process.cwd();

  // Servir archivos estáticos de /public (ilustraciones, assets)
  app.use(express.static(path.resolve(rootDir, 'public')));

  // En modo desarrollo, montar Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // En producción servir archivos estáticos de dist
    app.use(express.static(path.resolve(rootDir, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(rootDir, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[server] Servidor Cristal Cómics activo en http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('[server] Error fatal iniciando servidor:', err);
  process.exit(1);
});
