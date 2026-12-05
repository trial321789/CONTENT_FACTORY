// Canvas renderer. Draws a single frame for a given time.
// Designed to be deterministic: render(t) depends only on spec/time, not wall clock.

import { buildTimeline, sceneAt } from "./timeline.js";

export function createRenderer(canvas, spec) {
  const ctx = canvas.getContext("2d");
  let timeline = buildTimeline(spec);

  function resize() {
    canvas.width = timeline.width;
    canvas.height = timeline.height;
  }

  function setSpec(nextSpec) {
    timeline = buildTimeline(nextSpec);
    resize();
    return timeline;
  }

  function render(timeS = 0) {
    const t = Math.max(0, Math.min(timeS, timeline.duration));
    const scene = sceneAt(timeline, t);
    const localT = t - scene.start;
    const p = scene.duration > 0 ? localT / scene.duration : 1;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBackground(ctx, timeline, scene);
    drawScene(ctx, timeline, scene, localT, p);
    drawBrand(ctx, timeline);
    return { t, scene, p };
  }

  resize();
  render(0);
  return { render, setSpec, getTimeline: () => timeline, canvas, ctx };
}

function drawBackground(ctx, timeline, scene) {
  const w = timeline.width;
  const h = timeline.height;
  const bg = scene.bg || timeline.background || { type: "color", value: "#111318" };

  if (bg.type === "gradient") {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    const colors = bg.colors || ["#0f2027", "#203a43", "#2c5364"];
    colors.forEach((c, i) => g.addColorStop(colors.length === 1 ? 0 : i / (colors.length - 1), c));
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = bg.value || "#111318";
  }
  ctx.fillRect(0, 0, w, h);

  // subtle vignette for contrast
  const vignette = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}

function drawScene(ctx, timeline, scene, localT, p) {
  const type = scene.type || "caption";
  if (type === "kinetic-caption" || type === "caption") {
    drawKineticCaption(ctx, timeline, scene, localT, p);
  } else if (type === "title") {
    drawTitle(ctx, timeline, scene, localT, p);
  } else {
    drawKineticCaption(ctx, timeline, scene, localT, p);
  }
}

function drawKineticCaption(ctx, timeline, scene, localT, p) {
  const w = timeline.width;
  const h = timeline.height;
  const margin = Math.round(w * 0.1);
  const maxWidth = w - margin * 2;
  const fontFamily = timeline.brand.fontFamily || "Arial";
  const accent = timeline.brand.color || "#7CFF6B";

  const lines = getSceneLines(scene);
  // highlight the "active" line based on progress
  const active = Math.min(lines.length - 1, Math.floor(p * lines.length));

  // entrance animation (ease out)
  const enter = easeOutCubic(Math.min(1, localT / 0.35));
  const alpha = 0.15 + 0.85 * enter;
  const yBase = h * 0.42;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  lines.forEach((line, i) => {
    const isActive = i === active;
    const isPast = i < active;
    const fontSize = isActive ? Math.round(w * 0.085) : Math.round(w * 0.058);
    ctx.font = `800 ${fontSize}px ${fontFamily}, sans-serif`;

    const wrapped = wrapText(ctx, line, maxWidth);
    const lineBlockH = fontSize * 1.2 * wrapped.length;
    // stack lines around center
    const total = lines.length;
    const slot = (i - (total - 1) / 2);
    const y = yBase + slot * (fontSize * 1.35) + (1 - enter) * 40;

    ctx.globalAlpha = isActive ? alpha : (isPast ? 0.55 : 0.35);
    ctx.fillStyle = isActive ? "#FFFFFF" : "#E8E8E8";

    // text shadow for readability
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = Math.round(fontSize * 0.25);
    ctx.shadowOffsetY = Math.round(fontSize * 0.06);

    wrapped.forEach((wl, wi) => {
      const wy = y + (wi - (wrapped.length - 1) / 2) * (fontSize * 1.15);
      ctx.fillText(wl, w / 2, wy);
    });

    // accent underline for active line
    if (isActive) {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      const underlineW = Math.min(maxWidth, ctx.measureText(wrapped[0] || line).width) * 0.7;
      const uy = y + lineBlockH * 0.35;
      ctx.globalAlpha = 0.9 * enter;
      ctx.fillStyle = accent;
      roundRect(ctx, (w - underlineW) / 2, uy, underlineW, Math.max(6, w * 0.01), 6);
      ctx.fill();
    }
  });

  ctx.globalAlpha = 1;
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

function drawTitle(ctx, timeline, scene, localT) {
  const w = timeline.width;
  const h = timeline.height;
  const fontFamily = timeline.brand.fontFamily || "Arial";
  const enter = easeOutCubic(Math.min(1, localT / 0.4));
  ctx.globalAlpha = enter;
  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(w * 0.09)}px ${fontFamily}, sans-serif`;
  const lines = wrapText(ctx, scene.text || "", w * 0.8);
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.45 + i * w * 0.11));
  ctx.globalAlpha = 1;
}

function drawBrand(ctx, timeline) {
  const name = timeline.brand.name;
  if (!name) return;
  const w = timeline.width;
  const h = timeline.height;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `700 ${Math.round(w * 0.035)}px ${timeline.brand.fontFamily || "Arial"}, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 8;
  ctx.fillText(name, w / 2, h - Math.round(h * 0.04));
  ctx.restore();
}

function getSceneLines(scene) {
  if (Array.isArray(scene.lines) && scene.lines.length) return scene.lines.map(String);
  const text = String(scene.text || "").trim();
  if (!text) return ["Your text here"];
  // split by | or newline
  const parts = text.split(/\||\n/).map(s => s.trim()).filter(Boolean);
  return parts.length ? parts : [text];
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [String(text)];
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
