---
name: phayabanshift-release-workflow
description: >-
  Run local LAN development testing, TypeScript/Vite build verification, PWA cache busting,
  knowledge base synchronization, and Vercel deployment via GitHub main for PhayabanShift.
  Use this skill whenever the user asks to test locally, verify UI/responsive builds,
  check macOS PATH/tooling issues, or deploy updates to production.
---

# PhayabanShift Local Test, Verification & Release Workflow

Follow this runbook when running local previews, verifying builds, or releasing updates for **PhayabanShift**.

## 1. macOS Environment Setup

On this machine, `node`/`npm` live in `/usr/local/bin` and `git` lives in `/opt/homebrew/bin`. In fresh shells where `node` or `git` is missing, prepend them to `PATH`:

```bash
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
```

## 2. Local Development & Real-Device LAN Preview

The user prefers testing locally on both Desktop and real iOS devices (iPhone / iPad Pro 13") **before** deploying.

1. Start the Vite dev server bound to LAN (as a daemon):
   ```bash
   export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" && npm run dev -- --host
   ```
   - Local URL: `http://localhost:5173/`
   - Find Mac LAN IP (if needed for mobile testing on the same Wi-Fi): `ipconfig getifaddr en0` → share `http://<LAN-IP>:5173/`.
2. Note on built-in webview browser: If the embedded webview reports runtime errors (`ISOLATED_WORLD_UNAVAILABLE`), do not treat it as an app crash — verify build integrity and have the user test in Safari/Chrome or on their phone via the LAN URL.

## 3. Pre-Release Verification Checklist

Run these checks before announcing readiness or committing:

1. **TypeScript & Production Build (must pass with 0 errors)**:
   ```bash
   export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" && npx tsc --noEmit && npm run build
   ```
2. **CSS Integrity Check**:
   - Confirm balanced `{` / `}` braces in `src/styles/liquid-glass.css` and `src/styles/animations.css`.
   - Confirm `.glass-lensing` does NOT set `position: relative`.
   - Confirm `.topbar` inside `@media (max-width: 768px)` keeps `backdrop-filter: none` (blur stays on `.topbar::before`).
   - Confirm mobile inputs keep `font-size: 16px` inside `@media (max-width: 768px)`.
3. **PWA Service Worker Cache Busting**:
   - Check `git diff --name-only` for changes in `index.html`, `public/manifest.webmanifest`, or `public/`.
   - If any changed, bump `CACHE_NAME` in `public/sw.js` (e.g., `nurseshift-cache-v5` → `nurseshift-cache-v6`).
4. **Manual Visual Check Matrix** (guide user / verify):
   - Light Mode & Dark Mode + theme switching (including Custom Color).
   - Breakpoints: `375px` / `390px` / `430px` (Mobile), `769px–1120px` (iPad Portrait), `> 1120px` (Desktop / iPad Pro 13" Landscape).
   - TimePicker start–end pairs remain on a single 50/50 row on mobile.

## 4. Synchronize `PROJECT_KNOWLEDGE.md`

Whenever a release adds or alters features, data types (`src/types.ts`), storage keys, z-index layers, responsive rules, or `sw.js` cache version:
- Update `PROJECT_KNOWLEDGE.md` (`Last Updated`, relevant section, and Changelog Highlights).

## 5. Commit & Deploy to Vercel (Only After User Approval)

Never push to `main` until the user explicitly approves deployment.

1. Check status and stage intended files (avoid accidentally staging untracked temp/PDF files unless requested):
   ```bash
   export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" && git status
   ```
2. Commit with a clear conventional commit message (`feat:`, `fix:`, `chore:`):
   ```bash
   export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" && git add <files> && git commit -m "<type>: <summary>"
   ```
3. Push to `origin main` (triggers Vercel auto-deploy in ~20–30 seconds):
   ```bash
   export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH" && git push origin main
   ```
4. Report the commit hash and production URL `https://phayabanshift.vercel.app/` (remind user to refresh/reopen PWA if `sw.js` was bumped).
