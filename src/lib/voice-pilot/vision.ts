// Never enqueue frames. Changing the scene invalidates the pending interpretation.
export class SceneMonitor {
  private last?: Uint8ClampedArray;
  private scene = 0;
  private analysed = -1;
  private running = false;
  private closed = false;
  private sent = 0;
  private stableSince = 0;
  constructor(private maxFrames = 6) {}
  change(pixels: Uint8ClampedArray, now: number) {
    if (this.closed) return;
    let difference = 0;
    const old = this.last;
    if (old && old.length === pixels.length)
      for (let i = 0; i < pixels.length; i += 4)
        difference += Math.abs(pixels[i + 1] - old[i + 1]);
    if (
      !old ||
      old.length !== pixels.length ||
      (difference * 4) / pixels.length > 10
    ) {
      this.scene++;
      this.stableSince = now;
      this.last = pixels.slice();
    }
  }
  async consider(
    now: number,
    frame: () => string,
    analyze: (image: string) => Promise<string>,
    send: (report: string) => void,
  ) {
    if (
      this.closed ||
      this.running ||
      !this.last ||
      this.analysed === this.scene ||
      this.sent >= this.maxFrames ||
      now - this.stableSince < 900
    )
      return;
    const current = this.scene;
    this.running = true;
    this.sent++;
    try {
      const answer = await analyze(frame());
      if (!this.closed && current === this.scene && answer) {
        this.analysed = current;
        send(answer.slice(0, 480));
      }
    } finally {
      this.running = false;
    }
  }
  close() {
    this.closed = true;
    this.last = undefined;
  }
}

export function watchVideo(
  canvas: HTMLCanvasElement,
  analyze: (jpeg: string) => Promise<string>,
  send: (s: string) => void,
) {
  const scenes = new SceneMonitor();
  const small = document.createElement("canvas"),
    large = document.createElement("canvas");
  small.width = 48;
  small.height = 32;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  const timer = setInterval(() => {
    if (!canvas.width || !canvas.height) return;
    ctx.drawImage(canvas, 0, 0, 48, 32);
    const now = performance.now();
    scenes.change(ctx.getImageData(0, 0, 48, 32).data, now);
    void scenes
      .consider(
        now,
        () => {
          const scale = Math.min(
            1,
            960 / Math.max(canvas.width, canvas.height),
          );
          large.width = canvas.width * scale;
          large.height = canvas.height * scale;
          large
            .getContext("2d")!
            .drawImage(canvas, 0, 0, large.width, large.height);
          const data = large.toDataURL("image/jpeg", 0.74).split(",")[1];
          large.width = 0;
          return data;
        },
        analyze,
        send,
      )
      .catch(() => {
        scenes.close();
        clearInterval(timer);
      });
  }, 500);
  return () => {
    clearInterval(timer);
    scenes.close();
    small.width = 0;
    large.width = 0;
  };
}
