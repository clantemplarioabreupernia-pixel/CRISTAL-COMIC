/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Cristal Cómics — Sintetizador Armónico de Cristal
 * Modulación sonora en tiempo real según las 8 leyes (Vibración y Ritmo exp(-2*k*t)).
 */

class HarmonicSynthesizer {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = true;
  private masterGain: GainNode | null = null;
  private oscs: { osc: OscillatorNode; gain: GainNode }[] = [];
  private lastTension: number = 0;

  init() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.25, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Crear acordes de cristal (frecuencias basadas en afinación pitagórica)
      const freqs = [146.83, 220.0, 277.18, 329.63, 440.0, 554.37];
      this.oscs = freqs.map((f, i) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();

        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, this.ctx!.currentTime);

        gain.gain.setValueAtTime(0.02, this.ctx!.currentTime);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start();

        return { osc, gain };
      });
    } catch (e) {
      console.warn('Web Audio not available:', e);
    }
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    if (!this.ctx) {
      if (!muted) this.init();
      return;
    }
    if (this.ctx.state === 'suspended' && !muted) {
      this.ctx.resume();
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.25, this.ctx.currentTime, 0.05);
    }
  }

  getMuted(): boolean {
    return this.isMuted;
  }

  updateTension(tension: number, dissipationK: number) {
    if (!this.ctx || this.isMuted || this.oscs.length === 0) return;
    this.lastTension = tension;

    const now = this.ctx.currentTime;
    const decay = Math.exp(-2 * dissipationK * 1.0);

    this.oscs.forEach(({ osc, gain }, idx) => {
      // Modulación armónica cristalina
      const baseFreq = [146.83, 220.0, 277.18, 329.63, 440.0, 554.37][idx];
      const targetFreq = baseFreq * (1 + tension * 0.4);
      osc.frequency.setTargetAtTime(targetFreq, now, 0.1);

      // Mayor volumen y brillo en armónicos superiores según la tensión
      const harmonicWeight = (idx + 1) / this.oscs.length;
      const targetGain = (0.015 + tension * 0.05 * harmonicWeight) * decay;
      gain.gain.setTargetAtTime(targetGain, now, 0.08);
    });
  }

  triggerCueChime(action: string) {
    if (!this.ctx || this.isMuted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = action === 'play' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(action === 'set' ? 880 : 1046.5, now);
      osc.frequency.exponentialRampToValueAtTime(1760, now + 0.3);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      osc.connect(gain);
      gain.connect(this.masterGain || this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.55);
    } catch {
      // Ignorar si el contexto no está listo
    }
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

export const audioSynth = new HarmonicSynthesizer();
