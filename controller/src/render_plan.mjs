#!/usr/bin/env node
/**
 * Controller: read a week plan CSV and generate a JSON spec per pending row.
 *
 * Usage (from project root):
 *   node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv
 *   node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --today
 *   node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --date 2026-12-07
 *   node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --all   (include non-pending)
 *
 * - Reads .env from project root (simple parser, no deps).
 * - For each selected row, writes projects/generated/<date>_<slug>.json
 * - Updates the plan: status -> spec-ready, output_file -> expected output path
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

function loadEnv(envPath) {
  const env = {};
  if (!fs.existsSync(envPath)) return env;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function parseCSV(text) {
  // Simple CSV parser (handles quoted fields and commas).
  const rows = [];
  let i = 0, field = "", row = [], inQuotes = false;
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 2; continue; }
      if (ch === '"') { inQuotes = false; i++; continue; }
      field += ch; i++; continue;
    } else {
      if (ch === '"') { inQuotes = true; i++; continue; }
      if (ch === ',') { row.push(field); field = ""; i++; continue; }
      if (ch === '\r') { i++; continue; }
      if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
      field += ch; i++; continue;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows[0].map(h => h.trim());
  return rows.slice(1).filter(r => r.some(c => String(c).trim() !== "")).map(r => {
    const obj = {};
    headers.forEach((h, idx) => obj[h] = (r[idx] ?? "").trim());
    return obj;
  });
}

function stringifyCSV(rows, headers) {
  const esc = (v) => {
    const s = String(v ?? "");
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const lines = [headers.join(",")];
  for (const row of rows) lines.push(headers.map(h => esc(row[h] ?? "")).join(","));
  return lines.join("\n") + "\n";
}

function argVal(name, dflt = null) {
  const idx = process.argv.indexOf(name);
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return dflt;
}
function hasFlag(name) { return process.argv.includes(name); }

function slug(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "video";
}

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function buildSpec(row, env) {
  const hook = row.hook || "";
  const body = row.body_text || "";
  const cta = row.cta || "";
  const parts = body ? body.split("|").map(s => s.trim()).filter(Boolean) : [];
  const durationS = Number(row.duration_s || env.DEFAULT_DURATION_S || 15);
  const aspect = row.aspect || env.DEFAULT_ASPECT || "9:16";
  const fps = Number(row.fps || env.DEFAULT_FPS || 30);
  const scenes = [];

  if (hook) scenes.push({ type: "kinetic-caption", duration: Math.min(3.5, Math.max(2, durationS * 0.25)), lines: [hook] });
  if (parts.length) {
    const remaining = Math.max(3, durationS - (hook ? 2.5 : 0) - (cta ? 2.5 : 0));
    const perScene = Math.max(2, remaining / Math.ceil(parts.length / 2));
    for (let i = 0; i < parts.length; i += 2) scenes.push({ type: "kinetic-caption", duration: perScene, lines: parts.slice(i, i + 2) });
  } else if (!hook) {
    scenes.push({ type: "kinetic-caption", duration: durationS, lines: ["Your message here"] });
  }
  if (cta) scenes.push({ type: "kinetic-caption", duration: 2.5, lines: [cta] });

  const total = scenes.reduce((a, s) => a + s.duration, 0);
  if (total > 0) { const scale = durationS / total; scenes.forEach(s => s.duration = +((s.duration * scale).toFixed(3))); }

  return {
    title: hook || row.title || "Untitled",
    aspect,
    fps,
    background: { type: "gradient", colors: ["#141E30", "#243B55"] },
    brand: { name: env.BRAND_NAME || "", color: env.BRAND_COLOR || "#7CFF6B", fontFamily: env.FONT_FAMILY || "Arial" },
    music: row.music ? { src: row.music } : null,
    scenes,
    meta: { date: row.date || "", platform: row.platform || "", template: row.template || "kinetic-caption", sourceRow: { ...row } }
  };
}

function main() {
  const env = loadEnv(path.join(ROOT, ".env"));
  const planPath = path.resolve(ROOT, argVal("--plan", env.PLAN_FILE || "./projects/plans/week-plan.csv"));
  const outDir = path.resolve(ROOT, env.OUTPUT_DIR || "./output");
  const projectsDir = path.resolve(ROOT, env.PROJECTS_DIR || "./projects");
  const onlyDate = hasFlag("--today") ? todayISO() : argVal("--date", null);
  const includeAll = hasFlag("--all");

  if (!fs.existsSync(planPath)) {
    console.error("Plan file not found:", planPath);
    process.exit(1);
  }

  const raw = fs.readFileSync(planPath, "utf8");
  const rows = parseCSV(raw);
  const headers = Object.keys(rows[0] || { date: "", platform: "", template: "", hook: "", body_text: "", cta: "", bg_asset: "", music: "", duration_s: "", status: "", output_file: "" });
  for (const h of ["status", "output_file", "spec_file"]) if (!headers.includes(h)) headers.push(h);

  const selected = rows.filter(r => {
    const status = (r.status || "pending").toLowerCase();
    if (!includeAll && status !== "pending") return false;
    if (onlyDate && String(r.date).trim() !== onlyDate) return false;
    return true;
  });

  if (!selected.length) {
    console.log("No matching rows. Nothing to do.");
    if (onlyDate) console.log(`Filter date: ${onlyDate}`);
    return;
  }

  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(path.join(projectsDir, "generated"), { recursive: true });

  let made = 0;
  for (const row of selected) {
    const date = row.date || "undated";
    const name = `${date}_${slug(row.hook || row.platform || "video")}`;
    const spec = buildSpec(row, env);
    const specPath = path.join(projectsDir, "generated", `${name}.json`);
    fs.writeFileSync(specPath, JSON.stringify(spec, null, 2), "utf8");

    row.status = "spec-ready";
    row.spec_file = path.relative(ROOT, specPath).replace(/\\/g, "/");
    row.output_file = path.relative(ROOT, path.join(outDir, `${name}.webm`)).replace(/\\/g, "/");
    made++;
    console.log(`[SPEC] ${name}`);
    console.log(`       spec -> ${row.spec_file}`);
  }

  fs.writeFileSync(planPath, stringifyCSV(rows, headers), "utf8");
  console.log(`\nDone. Generated ${made} spec(s).`);
  console.log(`Plan updated: ${planPath}`);
}

main();
