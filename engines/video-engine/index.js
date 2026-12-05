// Public entry point for the video engine.
export { normalizeSpec, buildTimeline, sceneAt } from "./timeline.js";
export { createRenderer } from "./renderer.js";
export { exportVideo, downloadBlob } from "./exporter.js";

import { buildTimeline } from "./timeline.js";
import { createRenderer } from "./renderer.js";
import { exportVideo, downloadBlob } from "./exporter.js";

// Convenience helper: mount a renderer on a canvas and return control functions.
export function createVideoApp({ canvas, spec }) {
  const renderer = createRenderer(canvas, spec);
  let raf = null;
  let playing = false;
  let startWall = 0;
  let startT = 0;

  function getTimeline() { return renderer.getTimeline(); }

  function render(t = 0) {
    return renderer.render(t);
  }

  function play(fromT = 0) {
    stop();
    playing = true;
    startWall = performance.now();
    startT = fromT;
    const tick = () => {
      if (!playing) return;
      const elapsed = (performance.now() - startWall) / 1000;
      const t = startT + elapsed;
      const tl = getTimeline();
      if (t >= tl.duration) {
        renderer.render(tl.duration);
        playing = false;
        return;
      }
      renderer.render(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
  }

  async function exportAndDownload({ filenameBase = "video", format = "webm", onProgress } = {}) {
    stop();
    const tl = getTimeline();
    const { blob, ext } = await exportVideo({
      canvas: renderer.canvas,
      timeline: tl,
      renderFrame: (t) => renderer.render(t),
      fps: tl.fps,
      format,
      onProgress
    });
    const name = `${filenameBase}.${ext}`;
    downloadBlob(blob, name);
    return { name, size: blob.size, type: blob.type };
  }

  return {
    ...renderer,
    getTimeline,
    render,
    play,
    stop,
    exportAndDownload
  };
}
