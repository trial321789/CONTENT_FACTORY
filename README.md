# Content Factory - Auto Video Maker

Lightweight, template-driven motion-graphics video maker (HTML/CSS/JS + Canvas).

## Structure
- `engines/video-engine/` - core renderer, timeline, templates, exporter (reusable)
- `dashboard/` - local web UI to preview and render videos
- `controller/` - batch/automation scripts (reads a week plan and renders videos)
- `projects/plans/` - Excel/CSV content plans (date-wise, week-wise)
- `assets/` - images, video backgrounds, music
- `output/` - rendered videos
- `SYSTEM/` - patch/backup utilities

## Quick start (dashboard preview)
The dashboard is static HTML/JS. For local file loading, serve the folder with a small local server:

```powershell
# from the project root
python -m http.server 8080
# then open http://localhost:8080/dashboard/
```

(You can also open `dashboard/index.html` directly for basic previews; some browsers block local media/file access.)

## Week plan workflow
1. Edit `projects/plans/week-plan.csv` (one row per post, date-wise).
2. Run the controller to render pending rows (see `controller/README.md`).
3. Rendered files go to `output/` and the plan status is updated.

## Config
- `.env` (root) holds local settings for scripts (paths, ffmpeg, defaults). **Do not commit.**
- `.env.example` is the committed template.
- `dashboard/config.js` holds browser-side defaults (non-secret).

## Export notes
- Default export: **WebM** via browser MediaRecorder (no extra deps).
- **MP4**: use system FFmpeg (recommended on 8GB RAM) via the controller/export script. Avoid ffmpeg.wasm on this machine.

## Git
Use Git/GitHub for history/backup. `.env`, `output/`, and `BACKUPS/` are ignored.
