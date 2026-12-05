import { createVideoApp } from "../../engines/video-engine/index.js";
import { buildSpecFromRow } from "../../engines/video-engine/templates/kinetic-caption.js";

const cfg = window.CONTENT_FACTORY_CONFIG || {};
const el = (id) => document.getElementById(id);

const canvas = el("canvas");
const statusEl = el("status");
const metaSize = el("metaSize");
const metaTime = el("metaTime");

const inputs = {
  template: el("template"),
  aspect: el("aspect"),
  duration: el("duration"),
  fps: el("fps"),
  hook: el("hook"),
  body: el("body"),
  cta: el("cta"),
  brandName: el("brandName"),
  brandColor: el("brandColor"),
  specFile: el("specFile"),
  specSelect: el("specSelect")
};

const btnPreview = el("btnPreview");
const btnPlay = el("btnPlay");
const btnStop = el("btnStop");
const btnExport = el("btnExport");
const btnLoadSpec = el("btnLoadSpec");

let app = null;
let playingTicker = null;
let lastSpecName = "video";

function applyDefaults() {
  inputs.aspect.value = cfg.aspect || "9:16";
  inputs.duration.value = cfg.durationS || 15;
  inputs.fps.value = cfg.fps || 30;
  inputs.brandName.value = cfg.brandName || "";
  inputs.brandColor.value = cfg.brandColor || "#7CFF6B";
}

function readSpecFromForm() {
  const row = {
    hook: inputs.hook.value.trim(),
    body_text: inputs.body.value.replace(/\r/g, "").split("\n").map(s => s.trim()).filter(Boolean).join("|"),
    cta: inputs.cta.value.trim(),
    aspect: inputs.aspect.value,
    duration_s: Number(inputs.duration.value) || 15,
    fps: Number(inputs.fps.value) || 30
  };
  const defaults = {
    aspect: inputs.aspect.value,
    fps: Number(inputs.fps.value) || 30,
    durationS: Number(inputs.duration.value) || 15,
    brandName: inputs.brandName.value.trim(),
    brandColor: inputs.brandColor.value,
    fontFamily: cfg.fontFamily || "Arial"
  };
  const spec = buildSpecFromRow(row, defaults);
  lastSpecName = slug(inputs.hook.value.trim() || "video");
  return spec;
}

function setStatus(msg) { statusEl.textContent = msg; }

function updateMeta(t = 0) {
  if (!app) return;
  const tl = app.getTimeline();
  metaSize.textContent = `${tl.width}x${tl.height} @ ${tl.fps}fps`;
  metaTime.textContent = `${t.toFixed(1)}s / ${tl.duration.toFixed(1)}s`;
}

function applySpec(spec, nameHint = "video") {
  if (!app) app = createVideoApp({ canvas, spec });
  else app.setSpec(spec);
  app.render(0);
  updateMeta(0);
  lastSpecName = slug(nameHint || spec.title || "video");
  // reflect key fields in form (best-effort)
  if (spec.aspect) inputs.aspect.value = spec.aspect;
  if (spec.fps) inputs.fps.value = spec.fps;
  if (spec.brand?.name != null) inputs.brandName.value = spec.brand.name;
  if (spec.brand?.color) inputs.brandColor.value = spec.brand.color;
  const dur = spec.scenes?.reduce((a, s) => a + (Number(s.duration) || 0), 0);
  if (dur) inputs.duration.value = Math.round(dur);
}

function preview() {
  applySpec(readSpecFromForm(), inputs.hook.value);
  setStatus("Preview updated.");
}

function play() {
  if (!app) preview();
  setStatus("Playing preview...");
  app.play(0);
  startMetaTicker();
}

function stop() {
  if (app) app.stop();
  stopMetaTicker();
  if (app) { app.render(0); updateMeta(0); }
  setStatus("Stopped.");
}

function startMetaTicker() {
  stopMetaTicker();
  const started = performance.now();
  const tl = app.getTimeline();
  playingTicker = setInterval(() => {
    const t = Math.min(tl.duration, (performance.now() - started) / 1000);
    updateMeta(t);
    if (t >= tl.duration) {
      stopMetaTicker();
      setStatus("Preview finished.");
    }
  }, 100);
}
function stopMetaTicker() { if (playingTicker) { clearInterval(playingTicker); playingTicker = null; } }

async function exportVideo() {
  try {
    if (!app) preview();
    btnExport.disabled = true;
    setStatus("Exporting... rendering frames (keep this tab visible).");
    const result = await app.exportAndDownload({
      filenameBase: lastSpecName,
      format: "webm",
      onProgress: ({ percent }) => setStatus(`Exporting... ${percent}%`)
    });
    setStatus(`Exported: ${result.name} (${(result.size / (1024 * 1024)).toFixed(2)} MB)`);
  } catch (err) {
    console.error(err);
    setStatus(`Export failed: ${err.message || err}`);
  } finally {
    btnExport.disabled = false;
  }
}

async function loadSpecFromUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load spec (${res.status})`);
  return await res.json();
}

async function handleLoadSpec() {
  try {
    const file = inputs.specFile.files && inputs.specFile.files[0];
    let spec;
    let nameHint = "video";
    if (file) {
      spec = JSON.parse(await file.text());
      nameHint = file.name.replace(/\.json$/i, "");
    } else {
      const url = inputs.specSelect.value;
      if (!url) { setStatus("Choose a spec from the list or pick a JSON file."); return; }
      spec = await loadSpecFromUrl(url);
      nameHint = url.split("/").pop().replace(/\.json$/i, "");
    }
    stop();
    applySpec(spec, nameHint);
    // populate hook/body/cta from spec scenes for convenience
    const lines = [];
    for (const s of (spec.scenes || [])) {
      if (Array.isArray(s.lines)) lines.push(...s.lines);
      else if (s.text) lines.push(...String(s.text).split("|"));
    }
    if (lines[0]) inputs.hook.value = lines[0];
    if (lines.length > 1) inputs.body.value = lines.slice(1, -1).join("\n") || lines.slice(1).join("\n");
    if (lines.length > 1) inputs.cta.value = lines[lines.length - 1];
    setStatus(`Loaded spec: ${nameHint}`);
  } catch (err) {
    console.error(err);
    setStatus(`Load spec failed: ${err.message || err}`);
  }
}

function slug(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "video";
}

btnPreview.addEventListener("click", preview);
btnPlay.addEventListener("click", play);
btnStop.addEventListener("click", stop);
btnExport.addEventListener("click", exportVideo);
btnLoadSpec.addEventListener("click", handleLoadSpec);

["aspect","duration","fps","brandName","brandColor"].forEach(id => {
  inputs[id].addEventListener("change", () => { if (app) preview(); });
});

applyDefaults();
// seed example content
inputs.hook.value = "Stop scrolling";
inputs.body.value = "3 quick tips to grow faster\nTip 1: Hook in 1 second\nTip 2: Add captions\nTip 3: One idea per video";
inputs.cta.value = "Follow for more";
preview();
