/**
 * His own recordings as a video conversation. The quiet picture runs in a loop
 * underneath. An answer is shown above it as soon as its first picture is there.
 */
export class Recordings {
  private round = 0;
  constructor(private video: HTMLVideoElement, private show: (on: boolean) => void) {}
  takes(url: string) { return url.includes('/talk/clip/'); }
  async say(url: string, started: () => void, ended: () => void) {
    const round = ++this.round, v = this.video, on = () => round === this.round;
    await new Promise<void>((ok, no) => {
      const wait = window.setTimeout(() => no(new Error('timeout')), 15_000);
      const clean = () => { clearTimeout(wait); v.onplaying = v.onended = v.onerror = v.onpause = null; };
      v.onplaying = () => { clearTimeout(wait); if (on()) { this.show(true); started(); } };
      v.onended = () => { clean(); ok(); };
      v.onerror = () => { clean(); no(new Error('video')); };
      // A phone pauses the video when a call comes in or the screen goes dark.
      v.onpause = () => { if (!v.ended) { clean(); ok(); } };
      v.src = url; v.play().catch(e => { clean(); no(e); });
    }).finally(() => { if (on()) this.show(false); });
    if (on()) ended();
  }
  stop() { this.round++; this.show(false); this.video.onplaying = null; this.video.pause(); }
  close() { this.stop(); this.video.removeAttribute('src'); this.video.load(); }
}
