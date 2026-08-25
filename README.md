# N/P Ratio Calculator

[![Deploy](https://github.com/WeParadox/N-P-Ratio-Calculator/actions/workflows/static.yml/badge.svg)](https://github.com/WeParadox/N-P-Ratio-Calculator/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-brightgreen)](https://weparadox.github.io/N-P-Ratio-Calculator/)

Polymer amine / DNA phosphate charge ratio calculator for gene delivery (chitosan, PEI, PBAE polyplexes). No install, no backend — single static site.

**Live:** https://weparadox.github.io/N-P-Ratio-Calculator/

## Features

- **Two modes:** Check (find N/P from amount added) and Plan (find required amount for a target N/P).
- **Two input methods:** Liquid stock (µg/mL or mg/mL → µL) or dry mass (µg).
- **Polymers:** Chitosan via DD% (avg MW = DD·161.16 + (1−DD)·203.19, N/unit = DD) or Custom (MW per repeat unit + N per unit) for PEI/PBAE/etc.
- **DNA:** concentration (ng/µL) × volume (µL) → moles phosphate (330 g/mol per phosphate).
- **Presets:** save/load polymer configs to localStorage — no more retyping MW/N.
- **Steps:** expandable calculation trace with formulas and highlighted values.
- **UX:** autosave, dark mode (persists), toast errors not `alert()`, copy result, keyboard (Enter to calculate), responsive, a11y labels, XSS-safe rendering.

## Quick start

```bash
git clone https://github.com/WeParadox/N-P-Ratio-Calculator.git
# just open index.html — no build step
open index.html
# or: npx serve .  /  python -m http.server
```

## How to use

1. Enter DNA concentration + volume.
2. Choose Liquid Stock vs Dry Mass, set stock concentration if needed.
3. Pick Chitosan (enter DD%) or Custom (enter MW + N per unit). Save as preset if you reuse it.
4. Choose **Check** → enter polymer amount added → **Calculate** → ratio. Or **Plan** → enter target N/P → amount to pipette/weigh.
5. Review Moles P / N and result. Expand **Show calculation steps** for the math. Copy the result.
6. Data persists in browser storage; **Reset** clears it.

## Formula

```
mass_DNA(g) = conc(ng/µL) × vol(µL) × 1e-9
moles_P     = mass_DNA / 330

chitosan: avgMW = DD×161.16 + (1−DD)×203.19
          N     = DD
custom:   avgMW = MW_unit, N = N_per_unit

mass_poly(g) = moles_N × avgMW / N
moles_N      = (mass_poly_µg × 1e-6 / avgMW) × N
ratio        = moles_N / moles_P     (Check)
mass_needed  = (moles_P × target × avgMW / N)  (Plan)
vol_needed   = mass_needed / stock_conc
```

## Project structure

```
index.html  — markup (semantic, a11y, SEO)
style.css   — theme (CSS vars, dark mode, responsive, print)
app.js      — logic (validation, calc, presets, persistence)
```

Deploys via GitHub Pages: `.github/workflows/static.yml`.

## Development

- No dependencies, no bundler. Edit `index.html`/`style.css`/`app.js` and refresh.
- Validate locally: check console for no `innerHTML` with user input (escaped via `escapeHtml()`), toasts for errors, localStorage keys `np-calc-v3-*`.
- Before pushing: test DNA 184 ng/µL × 10 µL, chitosan DD 84.4% vs custom MW 43 / N 1, both stock/mass paths, and both Check/Plan modes.

## License

MIT — see [LICENSE](LICENSE).

## Contributing

Issues/PRs welcome. Keep it static (no build) and accessible.
