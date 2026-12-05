// Timeline / scene model for Content Factory video engine.
// A "spec" describes a video; scenes are normalized into a time-based timeline.

export function normalizeSpec(spec = {}) {
  const aspect = spec.aspect || "9:16";
  const size = aspectToSize(aspect, spec.width, spec.height);
  return {
    title: spec.title || "Untitled",
    aspect,
    width: size.width,
    height: size.height,
    fps: clampInt(spec.fps, 1, 60, 30),
    background: spec.background || { type: "color", value: "#111318" },
    music: spec.music || null,
    brand: {
      name: spec.brand?.name || "",
      color: spec.brand?.color || "#7CFF6B",
      fontFamily: spec.brand?.fontFamily || "Arial"
    },
    scenes: Array.isArray(spec.scenes) && spec.scenes.length
      ? spec.scenes.map(normalizeScene)
      : [normalizeScene({ text: spec.text || "Hello world", duration: spec.duration || 5 })]
  };
}

export function buildTimeline(spec) {
  const s = normalizeSpec(spec);
  let t = 0;
  const scenes = s.scenes.map((scene) => {
    const start = t;
    const duration = Math.max(0.2, Number(scene.duration) || 2);
    const end = start + duration;
    t = end;
    return { ...scene, start, end, duration };
  });
  return { ...s, scenes, duration: t, totalFrames: Math.max(1, Math.round(t * s.fps)) };
}

export function sceneAt(timeline, timeS) {
  const t = Math.max(0, Math.min(timeS, Math.max(0, timeline.duration - 0.0001)));
  return timeline.scenes.find((s) => t >= s.start && t < s.end) || timeline.scenes[timeline.scenes.length - 1];
}

function normalizeScene(scene = {}) {
  return {
    type: scene.type || "caption",
    duration: Math.max(0.2, Number(scene.duration) || 2),
    text: scene.text ?? "",
    lines: Array.isArray(scene.lines) ? scene.lines : null,
    bg: scene.bg || scene.background || null,
    image: scene.image || null,
    align: scene.align || "center",
    theme: scene.theme || {}
  };
}

function aspectToSize(aspect, width, height) {
  if (width && height) return { width: Number(width), height: Number(height) };
  switch (aspect) {
    case "16:9": return { width: 1920, height: 1080 };
    case "1:1":  return { width: 1080, height: 1080 };
    case "9:16":
    default:     return { width: 1080, height: 1920 };
  }
}

function clampInt(v, min, max, dflt) {
  const n = Number(v);
  if (!Number.isFinite(n)) return dflt;
  return Math.min(max, Math.max(min, Math.round(n)));
}
