# Metricia

**Metricia** is a clean, minimalist, zero-dependency single-page personal fitness and fat-loss tracker inspired by Notion and Apple Fitness. It runs 100% locally in any browser using `localStorage`—no backend, no login, no paid subscriptions, and zero AI tokens.

## Features

- **Minimalist 3-Tab Dashboard** *(Soft Dark Mode & Crisp Light Mode)*
  - **Today's Log:** Fast daily check-in for Date, Day Type, Morning Weight, Sleep & Energy sliders, Calories & Macros with live progress bars, Lifting session logger, and Air Walker / Amazfit Bip 6 Zone 2 HR cardio stats.
  - **Progress & Charts:** 4 KPI summary cards, automatic **Week-over-Week Trend Check**, interactive SVG **Morning Weight + 7-Day Rolling Average** chart, and **Every-2-Weeks Navel Waist Calibration**.
  - **History:** Filterable daily log history with one-click Edit and Delete.
- **Editable Profile & Day-Type Targets:** Customize Age, Height, Starting/Current Weight, Goal, preferred split (**Anterior / Posterior** or **Arnold Split**), and daily calorie/macro targets.
- **Fast Zero-Token Importers:**
  - **Cronometer CSV Importer** (supports both *Daily Nutrition* and *Servings* CSV exports).
  - **Hevy Workout Text Parser** (paste copied Hevy workout summaries to auto-extract Exercise, Weight in `kg`, and Reps).
- **"Can I Eat This?" Smart Food Check:** Queries the free **Open Food Facts API** plus a built-in dictionary of Philippine staples and common snacks to evaluate foods against today's remaining calories, `145g` protein target, and time of day.
- **Full Data Ownership:** One-click **CSV Export**, **JSON Full Backup**, and **JSON Restore**.

## Quick Start

Open `index.html` directly in any modern web browser (Chrome, Edge, Safari, Firefox), or host it statically via GitHub Pages.
