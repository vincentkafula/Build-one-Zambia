import type { AnamClient } from '@anam-ai/js-sdk';

const RATE = 24000;
/** Turns any recording into the plain sound that the face needs: 24,000 numbers a second, one channel. */
async function plainSound(url: string) {
  const file = await (await fetch(url)).arrayBuffer();
  const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(file), x = sound.getChannelData(0), out = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = Math.max(-1, Math.min(1, x[i])) * 32767;
  return out;
}

/**
 * The live moving face of the AI assistant, made by Anam. We send it the
 * recorded voice and it sends back video and sound that fit together.
 * It gets no microphone and no camera of the visitor.
 */
export class Face {
  private client: AnamClient | null = null;
  private input: ReturnType<AnamClient['createAgentAudioInputStream']> | null = null;
  private round = 0;
  private ctx: AudioContext | null = null;
  constructor(private video: HTMLVideoElement, private lost: () => void) {}

  takes() { return true; }

  async connect(session: string) {
    const { createClient, AnamEvent } = await import('@anam-ai/js-sdk');
    const client = this.client = createClient(session, { disableInputAudio: true, metrics: { disableClientMetrics: true } });
    let up = false, timer = 0;
    try {
      await new Promise<void>((ok, no) => {
        timer = window.setTimeout(() => no(new Error('timeout')), 20_000);
        client.addListener(AnamEvent.SESSION_READY, () => ok());
        client.addListener(AnamEvent.CONNECTION_CLOSED, () => { if (up && this.client === client) { this.close(); this.lost(); } else no(new Error('closed')); });
        client.streamToVideoElement(this.video.id).catch(no);
      });
      if (this.client !== client) throw new Error('closed');
      this.input = client.createAgentAudioInputStream({ encoding: 'pcm_s16le', sampleRate: RATE, channels: 1 });
      up = true;
    } catch (e) { this.close(); throw e; } finally { clearTimeout(timer); }
  }

  /** Says a recording. `ended` comes when the face has really stopped speaking. */
  async say(url: string, started: () => void, ended: () => void) {
    const round = ++this.round, on = () => round === this.round && !!this.input;
    const sound = await plainSound(url);
    if (!on()) return;
    for (let i = 0; i < sound.length; i += RATE / 4) this.input!.sendAudioChunk(new Uint8Array(sound.buffer, i * 2, Math.min(RATE / 4, sound.length - i) * 2));
    this.input!.endSequence();
    started();
    await new Promise(r => setTimeout(r, (sound.length / RATE) * 1000 + 500));
    // The picture can run a little behind. Wait until it is quiet, at most four seconds more.
    for (let calm = 0, n = 0; on() && calm < 4 && n < 40; n++) { calm = this.loud() ? 0 : calm + 1; await new Promise(r => setTimeout(r, 100)); }
    if (on()) ended();
  }
  private meter: AnalyserNode | null = null;
  private loud() {
    try {
      if (!this.meter) {
        const s = this.video.srcObject as MediaStream | null;
        if (!s?.getAudioTracks().length) return false;
        this.ctx = new AudioContext(); this.meter = this.ctx.createAnalyser(); this.ctx.createMediaStreamSource(new MediaStream(s.getAudioTracks())).connect(this.meter);
      }
      const d = new Uint8Array(this.meter.fftSize); this.meter.getByteTimeDomainData(d);
      return d.some(x => Math.abs(x - 128) > 4);
    } catch { return false; }
  }
  stop() {
    this.round++;
    if (!this.input) return;
    try { this.client?.interruptPersona(); this.input.endSequence(); } catch { /* the connection is closing */ }
  }
  close() {
    this.round++; this.input = null; this.meter = null;
    const c = this.client; this.client = null;
    c?.stopStreaming().catch(() => {});
    this.ctx?.close().catch(() => {}); this.ctx = null;
  }
}
