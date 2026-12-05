// Browser-side exporter using MediaRecorder (outputs WebM).
// For MP4, use the controller with system FFmpeg (recommended for this PC).

export async function exportVideo({ canvas, timeline, renderFrame, fps, format = "webm", onProgress }) {
  if (!canvas) throw new Error("canvas is required");
  const theTimeline = timeline;
  const totalFrames = theTimeline.totalFrames;
  const theFps = fps || theTimeline.fps || 30;

  const mime = pickMime(format);
  if (!mime) {
    throw new Error("This browser cannot record video via MediaRecorder. Try Chrome/Edge, or use the controller for FFmpeg export.");
  }

  const stream = canvas.captureStream(theFps);
  const chunks = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 6_000_000
  });

  recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };

  const done = new Promise((resolve, reject) => {
    recorder.onerror = (e) => reject(e.error || new Error("MediaRecorder error"));
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime });
      resolve({ blob, mime, ext: mime.includes("mp4") ? "mp4" : "webm" });
    };
  });

  recorder.start(250); // collect chunks

  // Render deterministically frame-by-frame by time.
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / theFps;
    renderFrame(t);
    if (onProgress) onProgress({ frame, totalFrames, t, percent: Math.round((frame / totalFrames) * 100) });
    // Yield to the browser so MediaRecorder can capture the frame.
    await nextFrame();
  }

  // render last frame
  renderFrame(theTimeline.duration);
  if (onProgress) onProgress({ frame: totalFrames, totalFrames, t: theTimeline.duration, percent: 100 });
  await waitMs(200);

  if (recorder.state !== "inactive") recorder.stop();
  return await done;
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function pickMime(prefer) {
  const mp4 = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4"
  ];
  const webm = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm"
  ];
  const candidates = (prefer === "mp4") ? [...mp4, ...webm] : [...webm, ...mp4];
  for (const m of candidates) {
    if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}
function waitMs(ms) { return new Promise((r) => setTimeout(r, ms)); }
