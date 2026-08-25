# N/P Ratio Calculator — Screening & Master-Mix

[![Deploy](https://github.com/WeParadox/N-P-Ratio-Calculator/actions/workflows/static.yml/badge.svg)](https://github.com/WeParadox/N-P-Ratio-Calculator/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/demo-GitHub%20Pages-brightgreen)](https://weparadox.github.io/N-P-Ratio-Calculator/)

Polyplex charge ratio calculator that does the bench work: nucleic-acid-aware (DNA ds / RNA-mRNA / siRNA / oligo), theoretical vs **effective** N/P at pH, **batch screening N/P 5–50**, master-mix with overage + pipette rounding, **w/w**, and **print-ready report** + CSV/TSV. No backend, single static site.

**Live:** https://weparadox.github.io/N-P-Ratio-Calculator/

## Why this is useful (vs single-number toy)

Single N/P math is trivial; real work is **screening 4–5 ratios × triplicate**, handling RNA vs DNA (`330 vs 340`), accounting for `PEI 20% protonated at pH 7.4` / `chitosan pKa 6.5`, avoiding `<0.5µL` pipetting, and producing a notebook record. This tool does that:

- **Nucleic-acid-aware:** `DNA ds 330` / `RNA/mRNA 340` / `siRNA duplex` molar path (`µM × phosphates`). Mass path (`ng/µL`) and molar path (`µM/nM + length`) toggle — like planner’s viability toggle. Plasmid `kb/bp` cross-check.
- **Theoretical vs effective:** optional correction for pH (`1/(1+10^(pH−pKa))` for chitosan, `% protonated` for PEI/custom), HCl-salt factor, moisture/impurity → weighed vs active mass, `effective N/P` shown alongside.
- **Batch screening:** chips for `5,10,20,30,50` + add custom, `replicates`, `final complex vol/tube`, `overage %` (pipetting loss), `pipette rounding 1/5µL`, `unit pref auto/µL/mL` → pipetting table `mass | vol | DNA vol | buffer to final | final DNA µg/µL | w/w` + master-mix totals with overage. Borrowed from `Cell-Dilution` planner’s `cells/well × wells × overage` pattern.
- **Realism:** warnings `<0.5µL → serial dilute 1:10`, `stock too dilute`, `buffer negative → increase final vol`, `>1mL`. Red `input-error` + toast not `alert()`.
- **Execution-ready:** copy table (TSV) for ELN, export CSV `NP_batch_YYYY-MM-DD.csv`, shareable URL (`?dnaConc=&naType=&targetNP=`), localStorage autosave.
- **Report:** like planner’s `Report Information` — `title/ID/operator/date/NA lot/polymer lot/buffer/pH/notes` → A4 print with `Input tables (NA, polymer) + pipetting table + master mix + calculation steps + signatures + timestamp/URL`. `window.print()` + `print-mode`.

## Quick start

```bash
git clone https://github.com/WeParadox/N-P-Ratio-Calculator.git
open index.html
# or: npx serve .  /  python -m http.server
```

## How to use

1. **Nucleic acid:** pick `DNA ds / RNA / siRNA / oligo`, choose `By mass (ng/µL)` or `By molarity (µM)` (for siRNA). Enter `conc × vol/tube`. Optional plasmid `kb/bp` for x-check.
2. **Polymer:** `Liquid Stock` (`µg/mL or mg/mL`) vs `Dry Mass (µg)`, `Chitosan DD%` or `Custom MW/N`. Optionally expand `Advanced corrections` → tick `effective at pH` → set `pH / pKa / % protonated / HCl factor / moisture`.
3. **Target:** `Check` → enter polymer amount → ratio, w/w. `Plan` → single target + **Batch** → toggle N/P chips, set `replicates`, `final vol`, `overage`, `rounding` → **Calculate**.
4. Review `P/N moles`, `w/w`, batch table, master mix, warnings. `Show calculation steps`. `Copy table` or `Export CSV`. Fill `Report Information` → **Print Report**. Share via `🔗 Share`.

## Formulas

```
mass(g) = conc(ng/µL) × vol(µL) × 1e-9                (mass path)
molesP  = mass / MW_P   (DNA 330, RNA 340)  OR  molar: molesP = (concM × vol) × phosphates
         siRNA: phosphates = 2×bp (21bp→42), nt→nt, bp(ds)→2×bp

chitosan: avgMW = DD×161.16 + (1−DD)×203.19,  N = DD
custom:   avgMW = MW_unit, N = N_per

theoreticalMass = molesP × target × avgMW / N
weighedMass     = theoreticalMass × HCl_factor / (1−moisture%)
vol             = weighedMass / stockConc   (µg / µg/µL)
activeMass      = weighedMass / correction
molesN          = (activeMass×1e-6 / avgMW) × N
molesNEff       = molesN × effFactor  (chitosan: 1/(1+10^(pH−pKa)), PEI: pct/100)
N/P             = molesN / molesP
effN/P          = molesNEff / molesP
w/w             = weighedMass / DNA_mass_µg
buffer          = finalVol − DNAvol − polymerVol
master per N/P  = perTube × replicates × (1+overage)
```

## Project structure

```
index.html  — markup (semantic, a11y, SEO, batch table, report)
style.css   — theme (vars, dark, batch table, print report)
app.js      — logic (NA-aware, effective, batch, warnings, report, share)
```

Deploys via GitHub Pages: `.github/workflows/static.yml` (upload `path: '.'` → `deploy-pages`). Keep static.

## Development

- No deps, no bundler. Edit and refresh.
- Validate: no `innerHTML` with user data (`escapeHtml`), toasts, `localStorage` `np-calc-v4-state`.
- Test matrix:
  - `DNA 184×10, PEI 43/1, stock 1µg/µL, 5µL → N/P 20.85`
  - `DNA 184×10, N/P30 → 7.19µL (mass+vol path)`
  - `siRNA 10µM×1µL 21bp → P=4.2e-10 mol` vs mass path 340
  - `Chitosan DD84.4% 5µg → N/P 4.51`
  - Batch `5,10,20,30,50 ×3 reps, 50µL final, 10% overage, round 1µL` → warnings for `<0.5µL`
  - Print report, CSV, share URL round-trip.

## License

MIT — see [LICENSE](LICENSE).
