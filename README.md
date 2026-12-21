# Metricia

**Metricia** is a modern, local-first personal fitness, macro budget, lifting split, and Zone 2 cardio command center inspired by Apple Fitness and Notion.

Built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Motion (`motion/react`)**, and **Lucide**, Metricia runs 100% locally in the browser using `localStorage`—zero backend, zero sign-in friction, zero subscriptions, and zero AI token overhead.

---

## Core Capabilities

- **Fluent 3-Tab Experience** *(Soft Obsidian Dark & Crisp Light Mode)*
  - **Today's Log (`Alt+1`):** Frictionless daily check-in with quick date stepping, Day-Type macro switching (`1,600 / 1,750 / 1,950 kcal`), Morning Weight delta tracking, precision Sleep & Energy sliders, live Calorie & Protein progress bars, dynamic Lifting logger, and Air Walker / Amazfit Bip 6 Zone 2 HR (`118–138 BPM`) telemetry.
  - **Progress & Charts (`Alt+2`):** 4 KPI summary cards, automatic **Week-over-Week Trend Check** (`Last 7d` vs `Prev 7d` pace & plateau calibration), animated interactive SVG **Morning Weight + 7-Day Rolling Average** curve with hover scrubbing, and **Every-2-Weeks Navel Waist Calibration**.
  - **History (`Alt+3`):** Filterable daily log archive (*All Entries*, *Lifting Sessions*, *Zone 2 Cardio*) with instant search, one-click **Edit**, and two-tap **Delete** confirmation.
- **Editable Profile & Day-Type Targets:** Top-right **Profile** panel to customize Age, Height (`cm` + `ft'in"`), Starting/Current Weight, Goal, preferred training split (**Anterior / Posterior** or **Arnold Split**), and all three Day-Type calorie/macro budgets.
- **Zero-Token Fast Importers:**
  - **Cronometer CSV Importer:** Supports both *Daily Nutrition* and *Servings* CSV exports (handles quoted thousands and multi-entry daily aggregation).
  - **Hevy Workout Text Parser:** Paste copied Hevy workout summaries to auto-extract working sets, convert `lbs → kg`, skip warm-ups, and populate clean exercise rows—plus a 1-click **Anterior** routine preset.
- **"Can I Eat This?" Smart Budget Check:** Queries the free **Open Food Facts API** (search or EAN/UPC barcode) alongside a curated Philippine staples & snack dictionary to evaluate portions against today's remaining calories, `145g` protein target, and time of day.
- **Full Data Ownership:** One-click **CSV Export**, **Full JSON Backup**, and **JSON Restore**, plus installable PWA manifest (`Add to Home Screen`).

---

## Tech Stack

- **UI & State:** React 19 + TypeScript (strict bundler mode)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`) + CSS custom theme tokens
- **Animations:** Motion (`motion/react`) — shared-layout spring pill gliders, staggered card reveals, animated SVG path drawing, and smooth accordion drawers
- **Icons & Typography:** `lucide-react`, `Plus Jakarta Sans`, `JetBrains Mono`
- **CI/CD:** Automated GitHub Actions deployment to **GitHub Pages** (`.github/workflows/deploy.yml`)

---

## Local Development

```bash
npm install
npm run dev
```

### Production Build

```bash
npm run build
npm run preview
```
