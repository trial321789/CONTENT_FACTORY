# Controller

Batch/automation scripts for Content Factory.

## 1) Generate specs from a week plan

Reads the week plan CSV and generates a JSON spec per selected row.

```powershell
# from project root
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv          # pending rows
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --today  # today's pending rows
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --date 2026-12-07
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --all    # regenerate all
```

What it does:
- loads `.env` from the project root (defaults/branding/paths)
- writes `projects/generated/<date>_<slug>.json`
- updates plan row: `status=spec-ready`, fills `spec_file` and `output_file`

## 2) Convert WebM -> MP4 (FFmpeg)

```powershell
node controller/src/convert_mp4.mjs --in ./output/your-video.webm --out ./output/your-video.mp4
```

Uses `FFMPEG_PATH` from `.env` (on this machine: `C:\Program Files\ffmpeg\bin\ffmpeg.exe`).

## Next (to wire up)
- Headless auto-render (Playwright) so a row can be rendered to WebM without manual clicks
- Scheduler: Windows Task Scheduler to run "today" rows daily

