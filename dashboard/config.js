// Browser-side config (non-secret). The dashboard cannot read .env directly.
// Keep this in sync with your .env defaults if you change them.
window.CONTENT_FACTORY_CONFIG = {
  defaultTemplate: "kinetic-caption",
  aspect: "9:16",      // "9:16" | "16:9" | "1:1"
  fps: 30,
  width: 1080,
  height: 1920,
  durationS: 15,
  brandName: "",
  brandColor: "#7CFF6B",
  fontFamily: "Arial",
  exportFormat: "webm" // browser export; use controller+ffmpeg for mp4
};
