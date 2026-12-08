// src/server/renderServer.ts
// Backend render server para Cristal Cómics.
// Recibe frames por lotes en memoria, audio WAV y ejecuta ffmpeg con timeout duro y logs detallados.

import express, { Router, Request, Response } from "express";
import multer from "multer";
import { spawn } from "child_process";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import os from "os";

export const renderRouter = Router();

const FFMPEG_TIMEOUT_MS = 5 * 60 * 1000;

// ── Multer: lotes de 25 frames, límite 100 MB por request ──
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 35 },
});

// ── Estado de sesiones en memoria ──
export type Session = {
  id: string;
  dir: string;
  fps: number;
  width: number;
  height: number;
  totalFrames: number;
  received: number;
  createdAt: number;
};

export const sessions = new Map<string, Session>();

function logSession(s: Session | undefined, tag: string, extra = "") {
  if (!s) {
    console.log(`[${tag}] (sin sesión) ${extra}`);
    return;
  }
  console.log(
    `[${tag}] session=${s.id} frames=${s.received}/${s.totalFrames} ` +
    `${s.width}x${s.height}@${s.fps}fps ${extra}`
  );
}

// ── 1) Abrir sesión ──
async function handleOpen(req: Request, res: Response) {
  try {
    const { sessionId, fps, width, height, totalFrames } = req.body ?? {};
    if (!sessionId || !fps || !width || !height || !totalFrames) {
      return res.status(400).json({ error: "faltan campos: sessionId, fps, width, height, totalFrames" });
    }
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), `cristal-${sessionId}-`));
    const session: Session = {
      id: sessionId,
      dir,
      fps: Number(fps),
      width: Number(width),
      height: Number(height),
      totalFrames: Number(totalFrames),
      received: 0,
      createdAt: Date.now(),
    };
    sessions.set(sessionId, session);
    logSession(session, "OPEN", `dir=${dir}`);
    res.json({ ok: true, sessionId });
  } catch (err: any) {
    console.error("[OPEN] error:", err);
    res.status(500).json({ error: err.message });
  }
}

// ── 2) Recibir lote de frames ──
async function handleFrames(req: Request, res: Response) {
  const sessionId = (req.body?.sessionId as string) ?? "";
  const startIndex = Number(req.body?.startIndex ?? 0);
  const session = sessions.get(sessionId);
  if (!session) {
    console.error(`[FRAMES] sesión inexistente: ${sessionId}`);
    return res.status(404).json({ error: "sesión inexistente" });
  }
  try {
    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) {
      console.error(`[FRAMES] sin archivos. session=${sessionId}`);
      return res.status(400).json({ error: "sin frames" });
    }
    // Escribir los frames en orden en el dir de la sesión
    await Promise.all(
      files.map((f, i) => {
        const idx = startIndex + i;
        const name = `frame_${String(idx).padStart(6, "0")}.jpg`;
        return fsp.writeFile(path.join(session.dir, name), f.buffer);
      })
    );
    session.received += files.length;
    logSession(session, "FRAMES", `lote ${startIndex}..${startIndex + files.length - 1} (${files.length} archivos)`);
    res.json({ ok: true, received: session.received, totalFramesReceived: session.received });
  } catch (err: any) {
    console.error(`[FRAMES] error. session=${sessionId}`, err);
    res.status(500).json({ error: err.message });
  }
}

// ── 3) Cerrar sesión: audio + ffmpeg + devolver MP4 ──
async function handleClose(req: Request, res: Response) {
  const sessionId = (req.body?.sessionId as string) ?? "";
  const session = sessions.get(sessionId);
  if (!session) {
    console.error(`[CLOSE] sesión inexistente: ${sessionId}`);
    return res.status(404).json({ error: "sesión inexistente" });
  }
  try {
    logSession(session, "CLOSE", "iniciando ffmpeg");

    const audioPath = req.file
      ? path.join(session.dir, "audio.wav")
      : null;
    if (audioPath && req.file) {
      await fsp.writeFile(audioPath, req.file.buffer);
      console.log(`[CLOSE] audio escrito: ${audioPath} (${req.file.size} bytes)`);
    }

    const outPath = path.join(session.dir, "output.mp4");
    const framesGlob = path.join(session.dir, "frame_%06d.jpg");

    const args: string[] = [
      "-y",
      "-framerate", String(session.fps),
      "-i", framesGlob,
    ];
    if (audioPath) {
      args.push("-i", audioPath);
    }
    args.push(
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
    );
    if (audioPath) {
      args.push("-c:a", "aac", "-b:a", "128k", "-shortest");
    }
    args.push("-movflags", "+faststart", outPath);

    console.log(`[CLOSE] ffmpeg ${args.join(" ")}`);

    const ffmpegStart = Date.now();
    await new Promise<void>((resolve, reject) => {
      const proc = spawn("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
      let stderr = "";
      proc.stderr.on("data", (d) => {
        stderr += d.toString();
        if (stderr.length > 8000) stderr = stderr.slice(-8000);
      });
      proc.stdout.on("data", () => {});
      const killer = setTimeout(() => {
        console.error(`[CLOSE] ffmpeg TIMEOUT tras ${FFMPEG_TIMEOUT_MS / 1000}s. Matando.`);
        try { proc.kill("SIGKILL"); } catch {}
        reject(new Error("ffmpeg timeout"));
      }, FFMPEG_TIMEOUT_MS);
      proc.on("error", (e) => {
        clearTimeout(killer);
        reject(e);
      });
      proc.on("close", (code) => {
        clearTimeout(killer);
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exit ${code}\n${stderr}`));
      });
    });
    console.log(`[CLOSE] ffmpeg OK en ${Date.now() - ffmpegStart}ms`);

    const stat = await fsp.stat(outPath);
    console.log(`[CLOSE] MP4 listo: ${outPath} (${stat.size} bytes)`);

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Length", String(stat.size));
    const stream = fs.createReadStream(outPath);
    stream.pipe(res);

    // Limpieza diferida: borrar el dir temporal tras 60s
    setTimeout(async () => {
      try {
        await fsp.rm(session.dir, { recursive: true, force: true });
        console.log(`[CLEANUP] dir borrado: ${session.dir}`);
      } catch (e) {
        console.error(`[CLEANUP] error borrando ${session.dir}`, e);
      }
      sessions.delete(sessionId);
    }, 60_000);
  } catch (err: any) {
    console.error(`[CLOSE] error. session=${sessionId}`, err);
    res.status(500).json({ error: err.message });
  }
}

// ── Rutas en renderRouter (admiten tanto con como sin /api si router está montado en /api o en /) ──
renderRouter.post("/render/session/open", handleOpen);
renderRouter.post("/api/render/session/open", handleOpen);
renderRouter.post("/render/session/start", handleOpen);

renderRouter.post("/render/session/frames", upload.array("frames", 35), handleFrames);
renderRouter.post("/api/render/session/frames", upload.array("frames", 35), handleFrames);
renderRouter.post("/render/session/batch", upload.array("frames", 35), handleFrames);

renderRouter.post("/render/session/close", upload.single("audio"), handleClose);
renderRouter.post("/api/render/session/close", upload.single("audio"), handleClose);
renderRouter.post("/render/session/finish", upload.single("audio"), handleClose);

// ── Healthcheck ──
renderRouter.get("/health", (_req, res) => {
  res.json({ ok: true, sessions: sessions.size, ts: Date.now() });
});
renderRouter.get("/api/health", (_req, res) => {
  res.json({ ok: true, sessions: sessions.size, ts: Date.now() });
});
