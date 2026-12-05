#!/usr/bin/env node
/**
 * Convert a rendered WebM to MP4 using system FFmpeg.
 *
 * Usage:
 *   node controller/src/convert_mp4.mjs --in ./output/video.webm --out ./output/video.mp4
 *   node controller/src/convert_mp4.mjs --in ./output/video.webm   (auto names .mp4)
 *
 * Reads FFMPEG_PATH from .env (falls back to "ffmpeg").
 */

import fs from "fs";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

function loadEnv(envPath) {
  const env = {};
  if (!fs.existsSync(envPath)) return env;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    env[key] = val;
  }
  return env;
}

function argVal(name, dflt = null) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return dflt;
}

function main() {
  const env = loadEnv(path.join(ROOT, ".env"));
  const ffmpeg = argVal("--ffmpeg", env.FFMPEG_PATH || "ffmpeg");
  const input = argVal("--in");
  if (!input) {
    console.error("Missing --in <file.webm>");
    process.exit(1);
  }
  const inPath = path.resolve(ROOT, input);
  if (!fs.existsSync(inPath)) {
    console.error("Input not found:", inPath);
    process.exit(1);
  }
  const outArg = argVal("--out");
  const outPath = path.resolve(ROOT, outArg || input.replace(/\.webm$/i, ".mp4"));

  const args = [
    "-y",
    "-i", inPath,
    "-c:v", "libx264",
    "-crf", "20",
    "-preset", "medium",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    "-c:a", "aac",
    "-b:a", "160k",
    outPath
  ];

  console.log("FFmpeg:", ffmpeg);
  console.log("Input :", inPath);
  console.log("Output:", outPath);
  const res = spawnSync(ffmpeg, args, { stdio: "inherit" });
  if (res.error) {
    console.error("Failed to run ffmpeg:", res.error.message);
    console.error("Set FFMPEG_PATH in .env to the full ffmpeg.exe path.");
    process.exit(1);
  }
  process.exit(res.status ?? 1);
}

main();
