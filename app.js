// N/P Ratio Calculator — app.js
"use strict";

const $ = (id) => document.getElementById(id);

// --- Utils ---
function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function showToast(msg, type = "error") {
  const container = $("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.setAttribute("role", "alert");
  el.textContent = msg;
  el.addEventListener("click", () => el.remove());
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.3s";
    setTimeout(() => el.remove(), 320);
  }, 3500);
}

function setFieldError(id, msg) {
  const input = $(id);
  if (!input) return;
  const errId = id + "-error";
  let err = $(errId);
  if (!err) {
    err = document.createElement("div");
    err.id = errId;
    err.className = "field-error";
    err.setAttribute("role", "alert");
    input.after(err);
  }
  if (msg) {
    err.textContent = msg;
    input.classList.add("input-error");
    input.setAttribute("aria-invalid", "true");
  } else {
    err.textContent = "";
    input.classList.remove("input-error");
    input.removeAttribute("aria-invalid");
  }
}
function clearFieldErrors() {
  document.querySelectorAll(".field-error").forEach((e) => (e.textContent = ""));
  document.querySelectorAll(".input-error").forEach((e) => e.classList.remove("input-error"));
  document.querySelectorAll("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));
}

function gv(id) {
  const el = $(id);
  if (!el) return 0;
  const v = String(el.value).trim();
  if (v === "") return NaN;
  const n = parseFloat(v);
  return Number.isNaN(n) ? NaN : n;
}
function gvOrNull(id) {
  const v = gv(id);
  return Number.isNaN(v) ? null : v;
}

// --- State ---
const STORAGE_KEY = "np-calc-v3-state";
const PRESET_KEY = "np-calc-v3-presets";
const THEME_KEY = "np-calc-theme";

let currentMode = "findRatio"; // 'findRatio' | 'findVol'
let inputMethod = "stock"; // 'stock' | 'mass'

// --- Theme ---
function applyTheme(theme) {
  if (theme === "dark") document.body.setAttribute("data-theme", "dark");
  else document.body.removeAttribute("data-theme");
  const btn = $("themeToggle");
  if (btn) btn.textContent = theme === "dark" ? "☀️ Light" : "🌗 Dark";
}
function toggleTheme() {
  const isDark = document.body.hasAttribute("data-theme");
  const next = isDark ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch {}
}
function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") { applyTheme(saved); return; }
  } catch {}
  if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) applyTheme("dark");
}

// --- Persistence ---
function saveState() {
  try {
    const state = {
      inputMethod, currentMode,
      dnaConc: $("dnaConc")?.value ?? "",
      dnaVol: $("dnaVol")?.value ?? "",
      polyStock: $("polyStock")?.value ?? "",
      polyStockUnit: $("polyStockUnit")?.value ?? "ug",
      polymerType: $("polymerType")?.value ?? "custom",
      ddPercent: $("ddPercent")?.value ?? "",
      mwUnit: $("mwUnit")?.value ?? "",
      nPerUnit: $("nPerUnit")?.value ?? "",
      polyAmountAdded: $("polyAmountAdded")?.value ?? "",
      targetNP: $("targetNP")?.value ?? "",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s.inputMethod) setInputMethod(s.inputMethod, false);
    if (s.currentMode) setMode(s.currentMode, false);
    const map = ["dnaConc","dnaVol","polyStock","polyStockUnit","polymerType","ddPercent","mwUnit","nPerUnit","polyAmountAdded","targetNP"];
    map.forEach((k) => { const el = $(k); if (el && s[k] != null) el.value = s[k]; });
    togglePolymerType(false);
    syncLabels();
  } catch {}
}

// --- Input method ---
function setInputMethod(method, doSave = true) {
  inputMethod = method;
  const stockBtn = $("btnMethodStock");
  const massBtn = $("btnMethodMass");
  if (stockBtn && massBtn) {
    stockBtn.classList.toggle("active", method === "stock");
    massBtn.classList.toggle("active", method === "mass");
    stockBtn.setAttribute("aria-pressed", String(method === "stock"));
    massBtn.setAttribute("aria-pressed", String(method === "mass"));
  }
  const stockGroup = $("stockInputGroup");
  if (stockGroup) stockGroup.classList.toggle("hidden", method !== "stock");
  syncLabels();
  $("resultBox")?.classList.add("hidden");
  if (doSave) saveState();
}
function syncLabels() {
  const lbl = $("lblPolyAdded");
  const unit = $("unitPolyAdded");
  if (!lbl || !unit) return;
  if (inputMethod === "stock") {
    lbl.textContent = "Polymer volume added";
    unit.textContent = "µL";
  } else {
    lbl.textContent = "Polymer mass added";
    unit.textContent = "µg";
  }
}

// --- Mode ---
function setMode(mode, doSave = true) {
  currentMode = mode;
  const btnR = $("btnRatio"), btnV = $("btnVol");
  if (btnR && btnV) {
    btnR.classList.toggle("active", mode === "findRatio");
    btnV.classList.toggle("active", mode === "findVol");
    btnR.setAttribute("aria-pressed", String(mode === "findRatio"));
    btnV.setAttribute("aria-pressed", String(mode === "findVol"));
  }
  $("inputForRatio")?.classList.toggle("hidden", mode !== "findRatio");
  $("inputForVol")?.classList.toggle("hidden", mode !== "findVol");
  const h = $("targetHeader"), sub = $("targetSubtitle");
  if (h && sub) {
    if (mode === "findRatio") { h.textContent = "Target"; sub.textContent = "How much polymer you added → check the ratio"; }
    else { h.textContent = "Target"; sub.textContent = "Desired N/P → find required polymer amount"; }
  }
  $("resultBox")?.classList.add("hidden");
  if (doSave) saveState();
}

// --- Presets ---
function updatePresetDropdown() {
  const select = $("savedPolymers");
  if (!select) return;
  select.innerHTML = '<option value="">— Select saved —</option>';
  try {
    const presets = JSON.parse(localStorage.getItem(PRESET_KEY) || "{}");
    for (const name in presets) {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      select.appendChild(opt);
    }
  } catch {}
}
function saveCurrentAsPreset() {
  const input = $("presetName");
  const name = input ? input.value.trim() : "";
  if (!name) { showToast("Enter a preset name."); input?.focus(); return; }
  if (name.length > 40) { showToast("Preset name too long (max 40)."); return; }
  // validate polymer fields before saving
  const type = $("polymerType")?.value ?? "custom";
  const dd = $("ddPercent")?.value ?? "";
  const mw = $("mwUnit")?.value ?? "";
  const n = $("nPerUnit")?.value ?? "";
  if (type === "chitosan") {
    const v = parseFloat(dd);
    if (!dd || Number.isNaN(v) || v < 0 || v > 100) { showToast("Enter valid DD % (0–100) before saving."); return; }
  } else {
    const mv = parseFloat(mw), nv = parseFloat(n);
    if (!mw || Number.isNaN(mv) || mv <= 0 || !n || Number.isNaN(nv) || nv <= 0) { showToast("Enter valid MW and N per unit before saving."); return; }
  }
  try {
    const presets = JSON.parse(localStorage.getItem(PRESET_KEY) || "{}");
    presets[name] = { type, dd, mw, n };
    localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    updatePresetDropdown();
    if (input) input.value = "";
    // select the newly saved
    const sel = $("savedPolymers");
    if (sel) sel.value = name;
    showToast(`Saved "${name}"`, "success");
  } catch { showToast("Failed to save preset."); }
}
function loadPreset() {
  const sel = $("savedPolymers");
  const name = sel ? sel.value : "";
  if (!name) return;
  try {
    const presets = JSON.parse(localStorage.getItem(PRESET_KEY) || "{}");
    const data = presets[name];
    if (!data) return;
    const typeEl = $("polymerType");
    if (typeEl) typeEl.value = data.type;
    togglePolymerType();
    if (data.type === "chitosan") {
      const dd = $("ddPercent"); if (dd) dd.value = data.dd ?? "";
    } else {
      const mw = $("mwUnit"), n = $("nPerUnit");
      if (mw) mw.value = data.mw ?? "";
      if (n) n.value = data.n ?? "";
    }
    saveState();
    showToast(`Loaded "${name}"`, "success");
  } catch {}
}
function clearPresets() {
  try {
    const presets = JSON.parse(localStorage.getItem(PRESET_KEY) || "{}");
    const count = Object.keys(presets).length;
    if (count === 0) { showToast("No presets to clear."); return; }
    if (!confirm(`Clear all ${count} saved preset(s)?`)) return;
    localStorage.removeItem(PRESET_KEY);
    updatePresetDropdown();
    showToast("Presets cleared.", "success");
  } catch {}
}

// --- Polymer type ---
function togglePolymerType(doSave = true) {
  const type = $("polymerType")?.value ?? "custom";
  $("chitosanFields")?.classList.toggle("hidden", type !== "chitosan");
  $("customFields")?.classList.toggle("hidden", type === "chitosan");
  if (doSave) saveState();
}

// --- Logic toggle ---
function toggleLogic() {
  const card = $("logicCard");
  const btn = $("logicToggle");
  if (!card || !btn) return;
  const isHidden = card.classList.contains("hidden");
  card.classList.toggle("hidden", !isHidden);
  btn.textContent = isHidden ? "Hide calculation steps" : "Show calculation steps";
  btn.setAttribute("aria-expanded", String(isHidden));
}

// --- Copy ---
async function copyResult() {
  const val = $("valResultReq")?.textContent?.trim() ?? "";
  const unit = $("unitResultReq")?.textContent?.trim() ?? "";
  const toCopy = val && unit ? `${val} ${unit}` : val;
  if (!toCopy || toCopy === "—") { showToast("Nothing to copy."); return; }
  try {
    await navigator.clipboard.writeText(toCopy);
    const btn = $("copyBtn");
    if (btn) { const prev = btn.textContent; btn.textContent = "Copied!"; setTimeout(() => btn.textContent = prev, 1500); }
    showToast(`Copied: ${toCopy}`, "success");
  } catch {
    // fallback
    const ta = document.createElement("textarea");
    ta.value = toCopy; document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); showToast("Copied!", "success"); } catch { showToast("Copy failed."); }
    ta.remove();
  }
}

// --- Validation helpers ---
function validateRequired(id, label) {
  const v = gv(id);
  if (Number.isNaN(v)) { setFieldError(id, `${label} required`); return false; }
  if (v < 0) { setFieldError(id, "Must be ≥ 0"); return false; }
  setFieldError(id, "");
  return true;
}

// --- Calculation core ---
function calculate() {
  clearFieldErrors();
  let hasError = false;

  // DNA validation
  const dnaConc = gv("dnaConc");
  const dnaVol = gv("dnaVol");
  if (Number.isNaN(dnaConc) || dnaConc <= 0) { setFieldError("dnaConc", "Enter concentration > 0"); hasError = true; }
  if (Number.isNaN(dnaVol) || dnaVol <= 0) { setFieldError("dnaVol", "Enter volume > 0"); hasError = true; }

  // Polymer type validation
  const type = $("polymerType")?.value ?? "custom";
  let avgMw = 0, nFactor = 0;
  if (type === "chitosan") {
    const ddRaw = gv("ddPercent");
    if (Number.isNaN(ddRaw) || ddRaw < 0 || ddRaw > 100) { setFieldError("ddPercent", "Enter 0–100"); hasError = true; }
    else {
      const dd = ddRaw / 100;
      avgMw = (dd * 161.16) + ((1 - dd) * 203.19);
      nFactor = dd;
      setFieldError("ddPercent", "");
      if (nFactor === 0) { setFieldError("ddPercent", "DD must be > 0 for N/P"); hasError = true; }
    }
  } else {
    const mw = gv("mwUnit");
    const npu = gv("nPerUnit");
    if (Number.isNaN(mw) || mw <= 0) { setFieldError("mwUnit", "Enter MW > 0"); hasError = true; } else setFieldError("mwUnit", "");
    if (Number.isNaN(npu) || npu <= 0) { setFieldError("nPerUnit", "Enter N > 0"); hasError = true; } else setFieldError("nPerUnit", "");
    if (!Number.isNaN(mw) && !Number.isNaN(npu) && mw > 0 && npu > 0) { avgMw = mw; nFactor = npu; }
  }

  // Stock validation if needed
  let stockConcUgPerUl = 0;
  if (inputMethod === "stock") {
    const stockVal = gv("polyStock");
    const unit = $("polyStockUnit")?.value ?? "ug";
    if (Number.isNaN(stockVal) || stockVal <= 0) { setFieldError("polyStock", "Enter stock > 0"); hasError = true; }
    else {
      // stock input is µg/mL or mg/mL → convert to µg/µL
      // µg/mL → /1000 = µg/µL; mg/mL → mg/mL *1000 µg/mg /1000 = mg/mL µg/µL? Actually 1 mg/mL = 1 µg/µL
      stockConcUgPerUl = unit === "ug" ? stockVal / 1000 : stockVal; // mg/mL → µg/µL directly
      setFieldError("polyStock", "");
    }
  }

  if (hasError) { showToast("Please fix highlighted fields."); return; }

  // Additional mode-specific validation
  let amountInput = null, target = null;
  if (currentMode === "findRatio") {
    amountInput = gv("polyAmountAdded");
    if (Number.isNaN(amountInput) || amountInput <= 0) { setFieldError("polyAmountAdded", "Enter amount > 0"); showToast("Enter polymer amount added."); return; }
    setFieldError("polyAmountAdded", "");
  } else {
    target = gv("targetNP");
    if (Number.isNaN(target) || target <= 0) { setFieldError("targetNP", "Enter target > 0"); showToast("Enter target N/P ratio."); return; }
    setFieldError("targetNP", "");
  }

  // --- Step 1: P ---
  const totalDnaG = (dnaConc * dnaVol) * 1e-9; // ng→g: ng/µL * µL = ng → *1e-9 g
  const molesP = totalDnaG / 330;

  // --- Steps 2/3 depending on mode ---
  const logicStep1 = $("logicStep1");
  const logicStep2 = $("logicStep2");
  const logicStep3 = $("logicStep3");
  let molesN = 0;
  let massUg = 0;

  // Build logic step 1 safely (text + escaped formula)
  if (logicStep1) {
    logicStep1.innerHTML = "";
    const t = document.createElement("div"); t.className = "step-title"; t.textContent = "1. DNA charge (P)";
    const l1 = document.createElement("div"); l1.className = "calc-line";
    l1.appendChild(document.createTextNode(`Mass = ${dnaConc} ng/µL × ${dnaVol} µL = ${totalDnaG.toExponential(2)} g`));
    const l2 = document.createElement("div"); l2.className = "calc-line";
    const formula = document.createElement("span"); formula.className = "formula"; formula.textContent = "P = Mass / 330";
    l2.appendChild(formula);
    l2.appendChild(document.createTextNode(` = `));
    const hl = document.createElement("span"); hl.className = "val-highlight"; hl.textContent = `${molesP.toExponential(2)} mol`;
    l2.appendChild(hl);
    logicStep1.append(t, l1, l2);
  }

  if (currentMode === "findRatio") {
    // Determine mass
    const labelDetail = inputMethod === "stock" ? `Vol added: ${amountInput} µL (stock ${stockConcUgPerUl} µg/µL)` : `Mass added: ${amountInput} µg`;
    massUg = inputMethod === "stock" ? amountInput * stockConcUgPerUl : amountInput;

    if (logicStep2) {
      logicStep2.innerHTML = "";
      const t = document.createElement("div"); t.className = "step-title"; t.textContent = "2. Polymer charge (N)";
      const l1 = document.createElement("div"); l1.className = "calc-line"; l1.textContent = labelDetail;
      const l2 = document.createElement("div"); l2.className = "calc-line"; l2.textContent = `Mass = ${massUg.toFixed(2)} µg`;
      const l3 = document.createElement("div"); l3.className = "calc-line";
      const f = document.createElement("span"); f.className = "formula"; f.textContent = "N = (Mass / MW) × N_Count";
      l3.appendChild(f);
      logicStep2.append(t, l1, l2, l3);
    }

    molesN = (massUg * 1e-6 / avgMw) * nFactor;
    const ratio = molesP === 0 ? 0 : molesN / molesP;

    // UI
    const valRatio = $("valRatio");
    if (valRatio) valRatio.textContent = Number.isFinite(ratio) ? ratio.toFixed(2) : "—";
    $("resRatioBlock")?.classList.remove("hidden");
    $("resVolBlock")?.classList.add("hidden");

    if (logicStep2) {
      const l4 = document.createElement("div"); l4.className = "calc-line";
      l4.appendChild(document.createTextNode(`= (${massUg.toFixed(2)}e-6 / ${avgMw.toFixed(2)}) × ${nFactor} = `));
      const hl = document.createElement("span"); hl.className = "val-highlight"; hl.textContent = `${molesN.toExponential(2)} mol`;
      l4.appendChild(hl);
      logicStep2.appendChild(l4);
    }
    if (logicStep3) {
      logicStep3.innerHTML = "";
      const t = document.createElement("div"); t.className = "step-title"; t.textContent = "3. Final ratio";
      const l = document.createElement("div"); l.className = "calc-line";
      l.appendChild(document.createTextNode(`${molesN.toExponential(2)} / ${molesP.toExponential(2)} = `));
      const hl = document.createElement("span"); hl.className = "val-highlight"; hl.style.fontSize = "1.05em"; hl.textContent = Number.isFinite(ratio) ? ratio.toFixed(2) : "—";
      l.appendChild(hl);
      logicStep3.append(t, l);
    }

  } else {
    // Plan amount
    molesN = molesP * target;
    const massG = (molesN * avgMw) / nFactor;
    massUg = massG * 1e6;

    if (logicStep2) {
      logicStep2.innerHTML = "";
      const t = document.createElement("div"); t.className = "step-title"; t.textContent = "2. Target mass";
      const l1 = document.createElement("div"); l1.className = "calc-line"; l1.textContent = `Req. N = P × ${target} = ${molesN.toExponential(2)} mol`;
      const l2 = document.createElement("div"); l2.className = "calc-line";
      const f = document.createElement("span"); f.className = "formula"; f.textContent = "Mass = (N × MW) / N_Count";
      l2.appendChild(f);
      const l3 = document.createElement("div"); l3.className = "calc-line";
      l3.appendChild(document.createTextNode(`= (${molesN.toExponential(2)} × ${avgMw.toFixed(2)}) / ${nFactor} = `));
      const hl = document.createElement("span"); hl.className = "val-highlight"; hl.textContent = `${massUg.toFixed(2)} µg`;
      l3.appendChild(hl);
      logicStep2.append(t, l1, l2, l3);
    }

    if (inputMethod === "stock") {
      const volReq = stockConcUgPerUl === 0 ? 0 : massUg / stockConcUgPerUl;
      const lbl = $("lblResultReq"), unit = $("unitResultReq"), val = $("valResultReq"), helper = $("resHelperText");
      if (lbl) lbl.textContent = "Pipette";
      if (unit) unit.textContent = "µL";
      if (val) val.textContent = Number.isFinite(volReq) ? volReq.toFixed(2) : "—";
      if (helper) helper.textContent = `Contains ${massUg.toFixed(2)} µg polymer`;
      if (logicStep3) {
        logicStep3.innerHTML = "";
        const t = document.createElement("div"); t.className = "step-title"; t.textContent = "3. Required volume";
        const l = document.createElement("div"); l.className = "calc-line";
        l.appendChild(document.createTextNode("Pipette = Mass / Conc = "));
        l.appendChild(document.createTextNode(`${massUg.toFixed(2)} / ${stockConcUgPerUl} = `));
        const hl = document.createElement("span"); hl.className = "val-highlight"; hl.textContent = `${Number.isFinite(volReq) ? volReq.toFixed(2) : "—"} µL`;
        l.appendChild(hl);
        logicStep3.append(t, l);
      }
    } else {
      const lbl = $("lblResultReq"), unit = $("unitResultReq"), val = $("valResultReq"), helper = $("resHelperText");
      if (lbl) lbl.textContent = "Weigh";
      if (unit) unit.textContent = "µg";
      if (val) val.textContent = massUg.toFixed(2);
      if (helper) helper.textContent = "";
      if (logicStep3) {
        logicStep3.innerHTML = "";
        const t = document.createElement("div"); t.className = "step-title"; t.textContent = "3. Result";
        const l = document.createElement("div"); l.className = "calc-line";
        l.appendChild(document.createTextNode("Required mass = "));
        const hl = document.createElement("span"); hl.className = "val-highlight"; hl.textContent = `${massUg.toFixed(2)} µg`;
        l.appendChild(hl);
        logicStep3.append(t, l);
      }
    }

    $("resVolBlock")?.classList.remove("hidden");
    $("resRatioBlock")?.classList.add("hidden");
  }

  // Shared results
  const resP = $("resP"), resN = $("resN");
  if (resP) resP.textContent = molesP.toExponential(2) + " mol";
  if (resN) resN.textContent = molesN.toExponential(2) + " mol";
  $("resultBox")?.classList.remove("hidden");
  saveState();

  // live region
  const live = $("liveRegion");
  if (live) {
    const ratioText = currentMode === "findRatio" ? `Ratio ${($("valRatio")?.textContent ?? "")}` : `Required ${$("valResultReq")?.textContent ?? ""} ${$("unitResultReq")?.textContent ?? ""}`;
    live.textContent = `Calculated. P ${molesP.toExponential(2)}, N ${molesN.toExponential(2)}. ${ratioText}`;
  }
  showToast("Calculated", "success");
  $("resultBox")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function resetAll() {
  const ids = ["dnaConc","dnaVol","polyStock","ddPercent","mwUnit","nPerUnit","polyAmountAdded","targetNP"];
  ids.forEach((id) => { const el = $(id); if (el) el.value = ""; });
  const presetName = $("presetName"); if (presetName) presetName.value = "";
  const typeEl = $("polymerType"); if (typeEl) typeEl.value = "custom";
  const stockUnit = $("polyStockUnit"); if (stockUnit) stockUnit.value = "ug";
  togglePolymerType(false);
  setInputMethod("stock", false);
  setMode("findRatio", false);
  $("resultBox")?.classList.add("hidden");
  $("logicCard")?.classList.add("hidden");
  const lt = $("logicToggle"); if (lt) { lt.textContent = "Show calculation steps"; lt.setAttribute("aria-expanded", "false"); }
  clearFieldErrors();
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  showToast("Reset complete", "success");
  const live = $("liveRegion"); if (live) live.textContent = "Form reset";
}

// --- Init ---
document.addEventListener("DOMContentLoaded", () => {
  loadTheme();
  loadState();
  updatePresetDropdown();
  togglePolymerType(false);

  // Buttons
  $("themeToggle")?.addEventListener("click", toggleTheme);
  $("btnRatio")?.addEventListener("click", () => setMode("findRatio"));
  $("btnVol")?.addEventListener("click", () => setMode("findVol"));
  $("btnMethodStock")?.addEventListener("click", () => setInputMethod("stock"));
  $("btnMethodMass")?.addEventListener("click", () => setInputMethod("mass"));
  $("polymerType")?.addEventListener("change", () => togglePolymerType());
  $("polyStockUnit")?.addEventListener("change", saveState);
  $("savePresetBtn")?.addEventListener("click", saveCurrentAsPreset);
  $("clearPresetsBtn")?.addEventListener("click", clearPresets);
  $("savedPolymers")?.addEventListener("change", loadPreset);
  $("calcBtn")?.addEventListener("click", calculate);
  $("resetBtn")?.addEventListener("click", resetAll);
  $("logicToggle")?.addEventListener("click", toggleLogic);
  $("copyBtn")?.addEventListener("click", copyResult);

  // Preset pill buttons for N/P targets
  document.querySelectorAll("[data-target][data-value]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-target");
      const value = btn.getAttribute("data-value");
      const el = target ? $(target) : null;
      if (el && value != null) { el.value = value; saveState(); el.focus(); }
    });
  });

  // Autosave + clear error on input
  document.querySelectorAll("input, select").forEach((el) => {
    el.addEventListener("change", saveState);
    el.addEventListener("input", () => {
      if (el.id) setFieldError(el.id, "");
      // also auto-save typing for persistence
      saveState();
    });
  });

  // Enter to calculate
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName !== "TEXTAREA" && e.target.tagName !== "BUTTON") {
      const card = e.target.closest(".card");
      if (card) { e.preventDefault(); calculate(); }
    }
  });

  // Toast dismiss
  $("toastContainer")?.addEventListener("click", (e) => {
    if (e.target.classList.contains("toast")) e.target.remove();
  });
});

// Expose for console
window.calculate = calculate;
window.resetAll = resetAll;
