# Content Factory - Workflow (MVP)

## 1) One-time setup
- Node.js: installed (v24.x)
- FFmpeg: installed at `C:\Program Files\ffmpeg\bin\ffmpeg.exe` (set in `.env` as `FFMPEG_PATH`)
- Edit `.env` in the project root for your defaults/branding. (Do not commit `.env`.)

## 2) Plan a week (Excel/date-wise)
Edit: `projects/plans/week-plan.csv` (open in Excel).

Columns:
- `date` (YYYY-MM-DD), `platform`, `template` (kinetic-caption)
- `hook` (first 1-2s), `body_text` (lines separated by `|`), `cta`
- `duration_s`, `status` (`pending` -> generated), `spec_file`, `output_file`

## 3) Generate specs from the plan
From project root:

```powershell
# all pending rows
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv

# only today's pending rows
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --today

# a specific date
node controller/src/render_plan.mjs --plan ./projects/plans/week-plan.csv --date 2026-12-07
```

This creates `projects/generated/*.json` and marks rows as `spec-ready`.

## 4) Preview & export (dashboard)
Serve the project (needed to load generated spec files):

```powershell
python -m http.server 8080
```

Open: `http://localhost:8080/dashboard/`

- Pick a generated spec from the dropdown and click **Load spec**, or fill the form manually.
- **Preview / Play** to check.
- **Export WebM** downloads the video (browser-native MediaRecorder). Keep the tab visible during export.

## 5) Convert to MP4 (FFmpeg)
```powershell
node controller/src/convert_mp4.mjs --in ./output/your-video.webm --out ./output/your-video.mp4
```

(Uses `FFMPEG_PATH` from `.env`.)

## Notes
- Default format: 9:16 kinetic captions (good for Reels/Shorts/TikTok).
- GitHub is the code backup; `.env`, `output/`, and `BACKUPS/` are gitignored.
- The patch engine keeps a small pre-patch rollback backup by design (safety).
