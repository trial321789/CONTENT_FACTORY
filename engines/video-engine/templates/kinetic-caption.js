// Template: kinetic-caption
// Turns a plan row or simple input into a video spec (scenes).

export function buildSpecFromRow(row = {}, defaults = {}) {
  const aspect = row.aspect || defaults.aspect || "9:16";
  const fps = toNum(row.fps, defaults.fps || 30);
  const durationS = toNum(row.duration_s || row.duration, defaults.durationS || 15);
  const hook = (row.hook || "").trim();
  const body = (row.body_text || row.text || "").trim();
  const cta = (row.cta || "").trim();

  const parts = body ? body.split("|").map(s => s.trim()).filter(Boolean) : [];
  const scenes = [];

  // Scene 1: hook (big, fast)
  if (hook) {
    scenes.push({
      type: "kinetic-caption",
      duration: Math.min(3.5, Math.max(2, durationS * 0.25)),
      lines: [hook]
    });
  }

  // Middle: body lines as one or more scenes
  if (parts.length) {
    const remaining = Math.max(3, durationS - (hook ? 2.5 : 0) - (cta ? 2.5 : 0));
    const perScene = Math.max(2, remaining / Math.ceil(parts.length / 2));
    for (let i = 0; i < parts.length; i += 2) {
      scenes.push({
        type: "kinetic-caption",
        duration: perScene,
        lines: parts.slice(i, i + 2)
      });
    }
  } else if (!hook) {
    scenes.push({ type: "kinetic-caption", duration: durationS, lines: ["Your message here"] });
  }

  // Last: CTA
  if (cta) {
    scenes.push({
      type: "kinetic-caption",
      duration: 2.5,
      lines: [cta]
    });
  }

  // normalize total duration to requested duration by scaling if needed
  const total = scenes.reduce((a, s) => a + s.duration, 0);
  if (total > 0 && durationS > 0) {
    const scale = durationS / total;
    scenes.forEach(s => { s.duration = +(s.duration * scale).toFixed(3); });
  }

  return {
    title: row.title || hook || "Kinetic Caption",
    aspect,
    fps,
    background: { type: "gradient", colors: ["#141E30", "#243B55"] },
    brand: {
      name: defaults.brandName || row.brand_name || "",
      color: defaults.brandColor || "#7CFF6B",
      fontFamily: defaults.fontFamily || "Arial"
    },
    music: row.music ? { src: row.music } : null,
    scenes
  };
}

export const templateInfo = {
  id: "kinetic-caption",
  name: "Kinetic Caption",
  description: "Big hook + animated caption lines + CTA. Best for Reels/Shorts/TikTok."
};

function toNum(v, dflt) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : dflt;
}
