// N/P Ratio Calculator — app.js v4 (screening + realism + report)
"use strict";
const $ = (id) => document.getElementById(id);

// --- Utils ---
function escapeHtml(str){ if(str==null) return ""; return String(str).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;"); }
function showToast(msg,type="error"){
  const c=$("toastContainer"); if(!c) return;
  const el=document.createElement("div"); el.className=`toast ${type}`; el.setAttribute("role","alert"); el.textContent=msg;
  el.addEventListener("click",()=>el.remove()); c.appendChild(el);
  setTimeout(()=>{ el.style.opacity="0"; el.style.transition="opacity 0.3s"; setTimeout(()=>el.remove(),320); },3500);
}
function setFieldError(id,msg){
  const input=$(id); if(!input) return;
  const errId=id+"-error"; let err=$(errId);
  if(!err){ err=document.createElement("div"); err.id=errId; err.className="field-error"; err.setAttribute("role","alert"); input.after(err); }
  if(msg){ err.textContent=msg; input.classList.add("input-error"); input.setAttribute("aria-invalid","true"); }
  else { err.textContent=""; input.classList.remove("input-error"); input.removeAttribute("aria-invalid"); }
}
function clearFieldErrors(){
  document.querySelectorAll(".field-error").forEach(e=>e.textContent="");
  document.querySelectorAll(".input-error").forEach(e=>e.classList.remove("input-error"));
  document.querySelectorAll("[aria-invalid]").forEach(e=>e.removeAttribute("aria-invalid"));
}
function gv(id){
  const el=$(id); if(!el) return NaN;
  const v=String(el.value).trim(); if(v==="") return NaN;
  const n=parseFloat(v); return Number.isNaN(n)?NaN:n;
}
function fmtNum(n){
  if(n==null||Number.isNaN(n)||!Number.isFinite(n)) return "—";
  if(n>=1e6) return (n/1e6).toFixed(2)+" ×10⁶";
  if(n>=1e4) return (n/1e4).toFixed(2)+" ×10⁴";
  if(n>=1000) return n.toLocaleString(undefined,{maximumFractionDigits:0});
  if(n>=1) return n.toFixed(2);
  return n.toFixed(3);
}
function fmtVol(uL, opts={}){
  if(uL==null||Number.isNaN(uL)||!Number.isFinite(uL)) return "—";
  const unitPref = opts.unitPref || $("unitPref")?.value || "auto";
  const round = opts.roundPref || $("roundPref")?.value || "none";
  let v=uL;
  if(round==="1") v=Math.round(v);
  else if(round==="5") v=Math.round(v/5)*5;
  if(unitPref==="uL") return (round==="none"? (v<1? v.toFixed(2): v.toFixed(1)): String(v))+" µL";
  else if(unitPref==="mL") return (v/1000).toFixed(round==="none"?4:3)+" mL";
  else { if(v>=1000) return (v/1000).toFixed(3)+" mL"; return (round==="none"? (v<1? v.toFixed(2): v.toFixed(1)): String(v))+" µL"; }
}

// --- State ---
const STORAGE_KEY="np-calc-v4-state";
const PRESET_KEY="np-calc-v3-presets";
const THEME_KEY="np-calc-theme";
let currentMode="findRatio"; // findRatio | findVol
let inputMethod="stock"; // stock | mass
let naInputMethod="mass"; // mass | molar
const DEFAULT_BATCH=[5,10,20,30,50];
let batchNPs=[...DEFAULT_BATCH];

// --- Theme ---
function applyTheme(t){ if(t==="dark") document.body.setAttribute("data-theme","dark"); else document.body.removeAttribute("data-theme"); const b=$("themeToggle"); if(b) b.textContent=t==="dark"?"☀️ Light":"🌗 Dark"; }
function toggleTheme(){ const isDark=document.body.hasAttribute("data-theme"); const nxt=isDark?"light":"dark"; applyTheme(nxt); try{localStorage.setItem(THEME_KEY,nxt);}catch{} }
function loadTheme(){ try{ const s=localStorage.getItem(THEME_KEY); if(s==="dark"||s==="light"){applyTheme(s); return;}}catch{} if(window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches) applyTheme("dark"); }

// --- Persistence + URL ---
function saveState(){
  try{
    const state={
      inputMethod, currentMode, naInputMethod, batchNPs,
      naType:$("naType")?.value??"dna_ds",
      dnaConc:$("dnaConc")?.value??"", dnaVol:$("dnaVol")?.value??"", plasmidSize:$("plasmidSize")?.value??"", plasmidSizeUnit:$("plasmidSizeUnit")?.value??"kb",
      naConcMolar:$("naConcMolar")?.value??"", naMolarUnit:$("naMolarUnit")?.value??"uM", naVolMolar:$("naVolMolar")?.value??"", naLength:$("naLength")?.value??"", naLengthUnit:$("naLengthUnit")?.value??"bp_sirna",
      polyStock:$("polyStock")?.value??"", polyStockUnit:$("polyStockUnit")?.value??"ug", polymerType:$("polymerType")?.value??"custom", ddPercent:$("ddPercent")?.value??"", mwUnit:$("mwUnit")?.value??"", nPerUnit:$("nPerUnit")?.value??"",
      enableEffective:$("enableEffective")?.checked??false, phValue:$("phValue")?.value??"7.4", peiProtonation:$("peiProtonation")?.value??"20", chitosanPka:$("chitosanPka")?.value??"6.5", hclFactor:$("hclFactor")?.value??"1.0", moisturePct:$("moisturePct")?.value??"0",
      polyAmountAdded:$("polyAmountAdded")?.value??"", targetNP:$("targetNP")?.value??"",
      replicates:$("replicates")?.value??"3", finalVol:$("finalVol")?.value??"50", overage:$("overage")?.value??"10", roundPref:$("roundPref")?.value??"none", unitPref:$("unitPref")?.value??"auto", enableBatch:$("enableBatch")?.checked??true,
      metaTitle:$("metaTitle")?.value??"", metaExpId:$("metaExpId")?.value??"", metaOperator:$("metaOperator")?.value??"", metaDate:$("metaDate")?.value??"", metaNaId:$("metaNaId")?.value??"", metaPolymerLot:$("metaPolymerLot")?.value??"", metaBuffer:$("metaBuffer")?.value??"", metaNotes:$("metaNotes")?.value??"", metaNotesLong:$("metaNotesLong")?.value??"",
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    encodeStateToUrl(state);
  }catch{}
}
function loadState(){
  // URL first
  try{
    const params=new URLSearchParams(location.search);
    if(params.toString()){
      // decode minimal URL params if present
      const map=["naType","dnaConc","dnaVol","polyStock","polymerType","targetNP","replicates"];
      let hasUrl=false;
      map.forEach(k=>{ if(params.has(k)) hasUrl=true; });
      if(hasUrl){
        if(params.has("naType")) {$("naType").value=params.get("naType");}
        if(params.has("dnaConc")) $("dnaConc").value=params.get("dnaConc");
        if(params.has("dnaVol")) $("dnaVol").value=params.get("dnaVol");
        if(params.has("polyStock")) $("polyStock").value=params.get("polyStock");
        if(params.has("polymerType")) $("polymerType").value=params.get("polymerType");
        if(params.has("targetNP")) $("targetNP").value=params.get("targetNP");
      }
    }
  }catch{}
  try{
    const raw=localStorage.getItem(STORAGE_KEY); if(!raw) return;
    const s=JSON.parse(raw);
    if(s.inputMethod) setInputMethod(s.inputMethod,false);
    if(s.currentMode) setMode(s.currentMode,false);
    if(s.naInputMethod) setNaInputMethod(s.naInputMethod,false);
    if(Array.isArray(s.batchNPs) && s.batchNPs.length) batchNPs=[...s.batchNPs];
    const ids=["naType","dnaConc","dnaVol","plasmidSize","plasmidSizeUnit","naConcMolar","naMolarUnit","naVolMolar","naLength","naLengthUnit","polyStock","polyStockUnit","polymerType","ddPercent","mwUnit","nPerUnit","phValue","peiProtonation","chitosanPka","hclFactor","moisturePct","polyAmountAdded","targetNP","replicates","finalVol","overage","roundPref","unitPref","metaTitle","metaExpId","metaOperator","metaDate","metaNaId","metaPolymerLot","metaBuffer","metaNotes","metaNotesLong"];
    ids.forEach(k=>{ const el=$(k); if(el && s[k]!=null) el.value=s[k]; });
    if(s.enableEffective!=null) {$("enableEffective").checked=s.enableEffective; toggleAdvanced(s.enableEffective,false);}
    if(s.enableBatch!=null) {$("enableBatch").checked=s.enableBatch;}
    togglePolymerType(false);
    syncLabels(); updateNaHint(); renderBatchChips();
  }catch{}
}
function encodeStateToUrl(state){
  try{
    const params=new URLSearchParams();
    if(state.dnaConc) params.set("dnaConc",state.dnaConc);
    if(state.dnaVol) params.set("dnaVol",state.dnaVol);
    if(state.naType && state.naType!=="dna_ds") params.set("naType",state.naType);
    if(state.polymerType) params.set("polymerType",state.polymerType);
    if(state.targetNP) params.set("targetNP",state.targetNP);
    if(state.polyStock) params.set("polyStock",state.polyStock);
    const url=params.toString() ? `${location.pathname}?${params.toString()}` : location.pathname;
    history.replaceState(null,"",url);
  }catch{}
}

// --- UI toggles ---
function setInputMethod(m,save=true){
  inputMethod=m;
  $("btnMethodStock")?.classList.toggle("active",m==="stock");
  $("btnMethodMass")?.classList.toggle("active",m==="mass");
  $("btnMethodStock")?.setAttribute("aria-pressed",String(m==="stock"));
  $("btnMethodMass")?.setAttribute("aria-pressed",String(m==="mass"));
  $("stockInputGroup")?.classList.toggle("hidden",m!=="stock");
  syncLabels();
  $("resultBox")?.classList.add("hidden");
  $("batchResultBox")?.classList.add("hidden");
  if(save) saveState();
}
function setNaInputMethod(m,save=true){
  naInputMethod=m;
  $("btnNaMass")?.classList.toggle("active",m==="mass");
  $("btnNaMolar")?.classList.toggle("active",m==="molar");
  $("btnNaMass")?.setAttribute("aria-pressed",String(m==="mass"));
  $("btnNaMolar")?.setAttribute("aria-pressed",String(m==="molar"));
  $("naMassFields")?.classList.toggle("hidden",m!=="mass");
  $("naMolarFields")?.classList.toggle("hidden",m!=="molar");
  updateNaHint();
  $("resultBox")?.classList.add("hidden");
  $("batchResultBox")?.classList.add("hidden");
  if(save) saveState();
}
function syncLabels(){
  const lbl=$("lblPolyAdded"), unit=$("unitPolyAdded");
  if(lbl&&unit){
    if(inputMethod==="stock"){ lbl.textContent="Polymer volume added"; unit.textContent="µL"; }
    else { lbl.textContent="Polymer mass added"; unit.textContent="µg"; }
  }
}
function setMode(mode,save=true){
  currentMode=mode;
  $("btnRatio")?.classList.toggle("active",mode==="findRatio");
  $("btnVol")?.classList.toggle("active",mode==="findVol");
  $("btnRatio")?.setAttribute("aria-pressed",String(mode==="findRatio"));
  $("btnVol")?.setAttribute("aria-pressed",String(mode==="findVol"));
  $("inputForRatio")?.classList.toggle("hidden",mode!=="findRatio");
  $("inputForVol")?.classList.toggle("hidden",mode!=="findVol");
  const h=$("targetHeader"), sub=$("targetSubtitle");
  if(h&&sub){
    if(mode==="findRatio"){ h.textContent="Target"; sub.textContent="How much polymer you added → check the ratio"; }
    else { h.textContent="Target"; sub.textContent="Desired N/P → find required amount + batch screening"; }
  }
  $("resultBox")?.classList.add("hidden");
  $("batchResultBox")?.classList.add("hidden");
  if(save) saveState();
}
function togglePolymerType(save=true){
  const t=$("polymerType")?.value??"custom";
  $("chitosanFields")?.classList.toggle("hidden",t!=="chitosan");
  $("customFields")?.classList.toggle("hidden",t==="chitosan");
  if(save) saveState();
}
function toggleAdvanced(force, save=true){
  const card=$("advancedCard"), btn=$("advancedToggle");
  const isHidden = card.classList.contains("hidden");
  const show = typeof force==="boolean"? force : isHidden;
  card.classList.toggle("hidden",!show);
  if(btn){ btn.textContent=show?"− Advanced corrections (pH, salt, moisture)":"+ Advanced corrections (pH, salt, moisture)"; btn.setAttribute("aria-expanded",String(show)); }
  if(save) saveState();
}
function updateNaHint(){
  const type=$("naType")?.value??"dna_ds";
  const hint=$("naMassHint"), sub=$("naSubtitle");
  const map={ dna_ds:"DNA ds/plasmid: divisor 330 g/mol per P. Option: fill plasmid kb for cross-check.", rna:"RNA/mRNA: divisor 340 g/mol per P.", sirna:"siRNA: mass path uses 340; or switch to Molar tab (µM) for duplex precise.", oligo_ss:"Oligo ss: divisor 330 (DNA) / 340 (RNA). Use Molar tab for µM." };
  if(hint) hint.textContent=map[type]||map.dna_ds;
  if(sub && naInputMethod==="molar") sub.textContent="Molar input → phosphates per duplex";
}

// --- Presets ---
function updatePresetDropdown(){
  const sel=$("savedPolymers"); if(!sel) return;
  sel.innerHTML='<option value="">— Select saved —</option>';
  try{
    const presets=JSON.parse(localStorage.getItem(PRESET_KEY)||"{}");
    for(const name in presets){ const o=document.createElement("option"); o.value=name; o.textContent=name; sel.appendChild(o); }
  }catch{}
}
function saveCurrentAsPreset(){
  const input=$("presetName"); const name=input?input.value.trim():"";
  if(!name){ showToast("Enter a preset name."); input?.focus(); return; }
  if(name.length>40){ showToast("Preset name too long (max 40)."); return; }
  const type=$("polymerType")?.value??"custom"; const dd=$("ddPercent")?.value??""; const mw=$("mwUnit")?.value??""; const n=$("nPerUnit")?.value??"";
  if(type==="chitosan"){ const v=parseFloat(dd); if(!dd||Number.isNaN(v)||v<0||v>100){ showToast("Enter valid DD % (0–100) before saving."); return; } }
  else { const mv=parseFloat(mw), nv=parseFloat(n); if(!mw||Number.isNaN(mv)||mv<=0||!n||Number.isNaN(nv)||nv<=0){ showToast("Enter valid MW and N per unit before saving."); return; } }
  try{
    const presets=JSON.parse(localStorage.getItem(PRESET_KEY)||"{}");
    presets[name]={type,dd,mw,n};
    localStorage.setItem(PRESET_KEY, JSON.stringify(presets));
    updatePresetDropdown(); if(input) input.value=""; const sel=$("savedPolymers"); if(sel) sel.value=name;
    showToast(`Saved "${name}"`,"success");
  }catch{ showToast("Failed to save preset."); }
}
function loadPreset(){
  const sel=$("savedPolymers"); const name=sel?sel.value:""; if(!name) return;
  try{
    const presets=JSON.parse(localStorage.getItem(PRESET_KEY)||"{}"); const data=presets[name]; if(!data) return;
    const typeEl=$("polymerType"); if(typeEl) typeEl.value=data.type;
    togglePolymerType();
    if(data.type==="chitosan"){ const dd=$("ddPercent"); if(dd) dd.value=data.dd??""; }
    else { const mw=$("mwUnit"), n=$("nPerUnit"); if(mw) mw.value=data.mw??""; if(n) n.value=data.n??""; }
    saveState(); showToast(`Loaded "${name}"`,"success");
  }catch{}
}
function clearPresets(){
  try{
    const presets=JSON.parse(localStorage.getItem(PRESET_KEY)||"{}"); const c=Object.keys(presets).length;
    if(c===0){ showToast("No presets to clear."); return; }
    if(!confirm(`Clear all ${c} saved preset(s)?`)) return;
    localStorage.removeItem(PRESET_KEY); updatePresetDropdown(); showToast("Presets cleared.","success");
  }catch{}
}

// --- Batch chips ---
function renderBatchChips(){
  const wrap=$("batchChips"); if(!wrap) return;
  wrap.innerHTML="";
  const all=[...new Set([...DEFAULT_BATCH, ...batchNPs])].sort((a,b)=>a-b);
  all.forEach(val=>{
    const btn=document.createElement("button");
    btn.type="button"; btn.className="preset-btn"; btn.textContent=String(val);
    const active=batchNPs.includes(val);
    if(active) btn.classList.add("active");
    btn.addEventListener("click",()=>{
      if(batchNPs.includes(val)) batchNPs=batchNPs.filter(v=>v!==val);
      else batchNPs=[...batchNPs,val].sort((a,b)=>a-b);
      if(batchNPs.length===0) batchNPs=[val];
      renderBatchChips(); saveState();
    });
    wrap.appendChild(btn);
  });
}
function addBatchNP(){
  const input=$("customBatchNP"); const v=parseFloat(input?.value??"");
  if(Number.isNaN(v)||v<=0){ showToast("Enter valid N/P >0"); return; }
  if(v>500){ showToast("N/P too large (max 500)"); return; }
  if(!batchNPs.includes(v)) batchNPs=[...batchNPs,v].sort((a,b)=>a-b);
  renderBatchChips(); if(input) input.value=""; saveState(); showToast(`Added N/P ${v}`,"success");
}

// --- Helpers for NA molesP ---
function getMolesP(){
  const naType=$("naType")?.value??"dna_ds";
  const mwMap={ dna_ds:330, rna:340, sirna:340, oligo_ss:330 };
  // Molar mode
  if(naInputMethod==="molar"){
    const conc = gv("naConcMolar");
    const unit=$("naMolarUnit")?.value??"uM";
    const vol = gv("naVolMolar");
    const lenRaw = gv("naLength");
    const lenUnit=$("naLengthUnit")?.value??"bp_sirna";
    if(Number.isNaN(conc)||Number.isNaN(vol)) return {molesP:NaN, dnaMassUg:NaN, method:"molar", mw:mwMap[naType]??330, details:"Molar path incomplete"};
    // moles NA duplex/molecule
    const concMolPerL = unit==="uM" ? conc*1e-6 : conc*1e-9;
    const volL = vol*1e-6;
    const molesNA = concMolPerL * volL;
    let phosphates;
    if(!Number.isNaN(lenRaw)){
      if(lenUnit==="bp_sirna") phosphates=lenRaw*2;
      else if(lenUnit==="nt") phosphates=lenRaw;
      else if(lenUnit==="bp") phosphates=lenRaw*2;
      else if(lenUnit==="P") phosphates=lenRaw;
      else phosphates=lenRaw;
    } else {
      // fallback: assume DNA 21bp siRNA -> 42 etc? Use type default
      if(naType==="sirna") phosphates=42;
      else if(naType==="rna") phosphates=1000; // placeholder unknown
      else phosphates=NaN;
      if(Number.isNaN(phosphates)) return {molesP:NaN, dnaMassUg:NaN, method:"molar", mw:mwMap[naType]??330, details:"Need length for molar P"};
    }
    const molesP=molesNA * phosphates;
    const dnaMassUg = molesP * (mwMap[naType]??330) *1e6; // for w/w
    return {molesP, dnaMassUg, method:"molar", mw:mwMap[naType]??330, details:`${conc}${unit}×${vol}µL×${phosphates}P`, phosphates, molesNA};
  } else {
    // Mass mode
    const conc = gv("dnaConc");
    const vol = gv("dnaVol");
    if(Number.isNaN(conc)||Number.isNaN(vol)) return {molesP:NaN, dnaMassUg:NaN, method:"mass", mw:mwMap[naType]??330, details:"Mass path incomplete"};
    const mw = mwMap[naType]??330;
    const massG = conc*vol*1e-9;
    const molesP = massG / mw;
    const dnaMassUg = conc*vol/1000; // ng->ug: ng per tube /1000
    // optional plasmid size cross-check info
    const sizeVal=gv("plasmidSize");
    const sizeUnit=$("plasmidSizeUnit")?.value??"kb";
    let altInfo="";
    if(!Number.isNaN(sizeVal) && sizeVal>0){
      const bp = sizeUnit==="kb"? sizeVal*1000 : sizeVal;
      const molesPlasmid = massG / (bp*660);
      const altMolesP = molesPlasmid * 2*bp;
      altInfo=` (x-check via ${bp}bp → ${altMolesP.toExponential(2)} mol P)`;
    }
    return {molesP, dnaMassUg, method:"mass", mw, details:`${conc}ng/µL×${vol}µL= ${massG.toExponential(2)}g /${mw}${altInfo}`};
  }
}
function getPolymerParams(){
  const type=$("polymerType")?.value??"custom";
  let avgMw=NaN, nFactor=NaN;
  if(type==="chitosan"){
    const ddRaw=gv("ddPercent");
    if(Number.isNaN(ddRaw)) return {avgMw:NaN,nFactor:NaN, type};
    const dd=ddRaw/100; avgMw=(dd*161.16)+((1-dd)*203.19); nFactor=dd;
  } else {
    avgMw=gv("mwUnit"); nFactor=gv("nPerUnit");
  }
  // corrections
  const hclFactor = parseFloat($("hclFactor")?.value) || 1;
  const moisture = parseFloat($("moisturePct")?.value) || 0;
  const correction = hclFactor * (moisture>0 ? 1/(1-moisture/100) : 1);
  // effective fraction
  let effFactor=1;
  if($("enableEffective")?.checked){
    const pH = parseFloat($("phValue")?.value) || 7.4;
    if(type==="chitosan"){
      const pKa=parseFloat($("chitosanPka")?.value) || 6.5;
      effFactor = 1 / (1 + Math.pow(10, pH - pKa));
    } else {
      const pct=parseFloat($("peiProtonation")?.value) || 20;
      effFactor = pct/100;
    }
  }
  return {avgMw,nFactor,type, hclFactor, moisture, correction, effFactor};
}

// --- Logic toggle ---
function toggleLogic(){
  const card=$("logicCard"), btn=$("logicToggle"); if(!card||!btn) return;
  const isHidden=card.classList.contains("hidden");
  card.classList.toggle("hidden",!isHidden);
  btn.textContent=isHidden?"Hide calculation steps":"Show calculation steps";
  btn.setAttribute("aria-expanded",String(isHidden));
}

// --- Copy helpers ---
async function copyText(t){
  if(!t||t==="—"){ showToast("Nothing to copy."); return; }
  try{ await navigator.clipboard.writeText(t); showToast(`Copied`, "success"); }
  catch{
    const ta=document.createElement("textarea"); ta.value=t; document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); showToast("Copied!","success"); }catch{ showToast("Copy failed."); }
    ta.remove();
  }
}
async function copyResult(){
  const val=$("valResultReq")?.textContent?.trim()??"";
  const unit=$("unitResultReq")?.textContent?.trim()??"";
  const toCopy=val&&unit?`${val} ${unit}`:val;
  const btn=$("copyBtn");
  await copyText(toCopy);
  if(btn){ const prev=btn.textContent; btn.textContent="Copied!"; setTimeout(()=>btn.textContent=prev,1500); }
}
async function copyBatch(){
  const rows=[...document.querySelectorAll("#batchTable tbody tr")];
  if(rows.length===0){ showToast("No batch to copy."); return; }
  const header=["N/P","Mass(ug)","Vol","DNA(ul)","Buffer(ul)","FinalDNA","w/w"].join("\t");
  const lines=[header];
  rows.forEach(tr=>{ const cells=[...tr.querySelectorAll("td")].slice(0,7).map(td=>td.textContent.trim()); lines.push(cells.join("\t")); });
  await copyText(lines.join("\n"));
}
function exportCsv(){
  const rows=[...document.querySelectorAll("#batchTable tbody tr")];
  if(rows.length===0){ showToast("No batch to export."); return; }
  const header=["N/P","Polymer mass ug","Polymer vol","DNA vol ul","Buffer to final ul","Final DNA ug per ul","w/w","Warning"];
  const csv=[header.join(",")];
  rows.forEach(tr=>{
    const cells=[...tr.querySelectorAll("td")].map(td=>`"${td.textContent.trim().replaceAll('"','""')}"`);
    csv.push(cells.join(","));
  });
  // add master mix
  const masterBox=$("masterMixBox")?.textContent??"";
  csv.push(`"Master mix: ${masterBox.replaceAll('"','""').replaceAll('\n',' ')}"`);
  const blob=new Blob([csv.join("\n")],{type:"text/csv"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a"); a.href=url; a.download=`NP_batch_${new Date().toISOString().slice(0,10)}.csv`; a.click();
  URL.revokeObjectURL(url);
  showToast("CSV exported","success");
}
async function copyShare(){
  const url=location.href;
  await copyText(url);
}

// --- Calculation core ---
let lastCalc={}; // for report
function calculate(){
  clearFieldErrors();
  let hasError=false;

  // Validate NA via getMolesP will check, but early error highlight
  const naRes=getMolesP();
  if(Number.isNaN(naRes.molesP)){
    if(naInputMethod==="mass"){
      if(Number.isNaN(gv("dnaConc"))) {setFieldError("dnaConc","Enter conc >0"); hasError=true;} else setFieldError("dnaConc","");
      if(Number.isNaN(gv("dnaVol"))) {setFieldError("dnaVol","Enter vol >0"); hasError=true;} else setFieldError("dnaVol","");
    } else {
      if(Number.isNaN(gv("naConcMolar"))) {setFieldError("naConcMolar","Enter conc"); hasError=true;} else setFieldError("naConcMolar","");
      if(Number.isNaN(gv("naVolMolar"))) {setFieldError("naVolMolar","Enter vol"); hasError=true;} else setFieldError("naVolMolar","");
      if(Number.isNaN(gv("naLength"))) {setFieldError("naLength","Need length"); hasError=true;} else setFieldError("naLength","");
    }
  }
  // Polymer params validation
  const poly = getPolymerParams();
  if(Number.isNaN(poly.avgMw)||poly.avgMw<=0){ setFieldError(poly.type==="chitosan"?"ddPercent":"mwUnit","Enter valid"); hasError=true; }
  else { setFieldError(poly.type==="chitosan"?"ddPercent":"mwUnit",""); }
  if(Number.isNaN(poly.nFactor)||poly.nFactor<=0){ setFieldError(poly.type==="chitosan"?"ddPercent":"nPerUnit","Enter valid N"); hasError=true; }
  else { if(poly.type!=="chitosan") setFieldError("nPerUnit",""); else if(poly.nFactor===0){ setFieldError("ddPercent","DD must be >0"); hasError=true; } }

  let stockConcUgPerUl=NaN;
  if(inputMethod==="stock"){
    const stockVal=gv("polyStock"); const unit=$("polyStockUnit")?.value??"ug";
    if(Number.isNaN(stockVal)||stockVal<=0){ setFieldError("polyStock","Enter stock >0"); hasError=true; }
    else { stockConcUgPerUl = unit==="ug"? stockVal/1000 : stockVal; setFieldError("polyStock",""); }
  }

  if(hasError){ showToast("Please fix highlighted fields."); return; }
  if(Number.isNaN(naRes.molesP) || !Number.isFinite(naRes.molesP) || naRes.molesP<=0){ showToast("Check nucleic acid inputs."); return; }

  // Mode-specific validation
  let amountInput=null, target=null;
  if(currentMode==="findRatio"){
    amountInput=gv("polyAmountAdded");
    if(Number.isNaN(amountInput)||amountInput<=0){ setFieldError("polyAmountAdded","Enter amount >0"); showToast("Enter polymer amount added."); return; }
    setFieldError("polyAmountAdded","");
  } else {
    target=gv("targetNP");
    // target optional if batch only? Require for single
    const enableBatch=$("enableBatch")?.checked;
    if(Number.isNaN(target) && !enableBatch){ setFieldError("targetNP","Enter target"); showToast("Enter target N/P."); return; }
    if(!Number.isNaN(target) && target>0) setFieldError("targetNP",""); else if(!Number.isNaN(target) && target<=0){ setFieldError("targetNP","Must be >0"); showToast("Target must be >0"); return; }
    // batch validation: need at least one NP
    if(enableBatch && batchNPs.length===0){ showToast("Add at least one N/P to batch."); return; }
  }

  const molesP=naRes.molesP;
  const dnaMassUg=naRes.dnaMassUg;
  const dnaVolPerTube = naInputMethod==="mass"? gv("dnaVol") : gv("naVolMolar");

  // Build logic step1
  const s1=$("logicStep1"), s2=$("logicStep2"), s3=$("logicStep3"), s4=$("logicStep4");
  if(s1){
    s1.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="1. Nucleic acid → P";
    const l1=document.createElement("div"); l1.className="calc-line"; l1.textContent=`${naRes.details} → P = ${molesP.toExponential(2)} mol`;
    const l2=document.createElement("div"); l2.className="calc-line"; const f=document.createElement("span"); f.className="formula"; f.textContent=`MW per P = ${naRes.mw} g/mol`; l2.appendChild(f);
    if(naRes.method==="molar"){ const l3=document.createElement("div"); l3.className="calc-line"; l3.textContent=`Moles NA = ${naRes.molesNA?.toExponential(2)} mol × ${naRes.phosphates} P = ${molesP.toExponential(2)} mol`; s1.append(t,l1,l2,l3); }
    else { s1.append(t,l1,l2); }
  }
  // polymer info step2 header
  let effInfo="";
  if($("enableEffective")?.checked) effInfo=` (eff fraction ${(poly.effFactor*100).toFixed(1)}% at pH ${$("phValue")?.value})`;
  const correctionInfo = poly.correction!==1 ? ` × corr ${poly.correction.toFixed(2)} (HCl/moisture)` : "";

  let molesN=0, massUg=0;
  let warnings=[];

  if(currentMode==="findRatio"){
    // mass based on method
    const massRaw = inputMethod==="stock"? amountInput*stockConcUgPerUl : amountInput;
    // correction increases mass needed if polymer unpure? For check, user weighed raw mass, so we should not correct? Actually if they added massRaw raw, the active mass is less. Should we correct? For check, we compute theoretical N from raw mass corrected down? Simplify: for check, mass effective = massRaw / correction? Wait if HCl salt factor 1.36, 1µg of salt contains less active polymer. So active mass = massRaw / correction? But earlier we said correctedMass = mass * correction. That was for plan (need more). For check, we should compute active mass = massRaw * (1/correction?) Let's think: stock is made from solid weighed with salt/moisture. Stock conc nominal µg/mL is total weighed mass per volume, includes salt. Active N is less per µg weighed. So molesN = (massRaw / correction / avgMw)*nFactor? Or (massRaw * purity). We'll treat correction as divisor for active.
    // Simplify: activeMass = massRaw / poly.correction
    // For plan, required weighed mass = theoreticalMass * correction
    // Apply symmetric.
    const activeMass = massRaw / poly.correction;
    massUg = activeMass; // for N calc, use active
    molesN = (activeMass*1e-6 / poly.avgMw)*poly.nFactor;
    const molesNTotal = molesN; // effective vs theoretical?
    // effective N
    const molesNEff = molesN * poly.effFactor;
    const ratio = molesN / molesP;
    const ratioEff = molesNEff / molesP;
    // w/w
    const ww = dnaMassUg>0 ? massRaw / dnaMassUg : NaN;

    // UI
    $("valRatio") && ( $("valRatio").textContent = Number.isFinite(ratio) ? ratio.toFixed(2) : "—");
    const effEl=$("valEffectiveRatio");
    if(effEl){
      if($("enableEffective")?.checked) effEl.textContent = ` (eff ${ratioEff.toFixed(2)})`;
      else effEl.textContent="";
    }
    $("resWW") && ( $("resWW").textContent = Number.isFinite(ww) ? ww.toFixed(2) : "—");
    $("resRatioDetail") && ( $("resRatioDetail").textContent = `${ratio.toFixed(2)}${$("enableEffective")?.checked? ` (eff ${ratioEff.toFixed(2)})`:""}`);
    $("resRatioBlock")?.classList.remove("hidden");
    $("resVolBlock")?.classList.add("hidden");

    // warnings
    if(inputMethod==="stock" && amountInput <0.5) warnings.push("Polymer volume <0.5µL — consider serial dilution for accuracy.");
    if(ratio>100) warnings.push("Very high N/P — check for toxicity / aggregation.");

    if(s2){
      s2.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="2. Polymer → N";
      const l1=document.createElement("div"); l1.className="calc-line"; l1.textContent = inputMethod==="stock"?`Vol ${amountInput}µL × ${stockConcUgPerUl.toFixed(3)}µg/µL = ${massRaw.toFixed(2)}µg raw` : `Mass ${massRaw.toFixed(2)}µg raw`;
      const l2=document.createElement("div"); l2.className="calc-line"; l2.textContent = poly.correction!==1 ? `Active mass = ${massRaw.toFixed(2)} / ${poly.correction.toFixed(2)} = ${activeMass.toFixed(2)}µg` : `Active mass = ${activeMass.toFixed(2)}µg`;
      const l3=document.createElement("div"); l3.className="calc-line"; const f=document.createElement("span"); f.className="formula"; f.textContent="N = (mass/MW)×N_per"; l3.appendChild(f);
      const l4=document.createElement("div"); l4.className="calc-line"; l4.appendChild(document.createTextNode(`= (${activeMass.toFixed(2)}e-6 / ${poly.avgMw.toFixed(2)})×${poly.nFactor} = `)); const hl=document.createElement("span"); hl.className="val-highlight"; hl.textContent=`${molesN.toExponential(2)} mol`; l4.appendChild(hl);
      if($("enableEffective")?.checked){ const l5=document.createElement("div"); l5.className="calc-line"; l5.textContent=`Effective N = ${molesN.toExponential(2)} × ${(poly.effFactor*100).toFixed(1)}% = ${molesNEff.toExponential(2)} mol`; s2.append(t,l1,l2,l3,l4,l5); }
      else s2.append(t,l1,l2,l3,l4);
    }
    if(s3){
      s3.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="3. Ratio";
      const l=document.createElement("div"); l.className="calc-line"; l.appendChild(document.createTextNode(`${molesN.toExponential(2)} / ${molesP.toExponential(2)} = `)); const hl=document.createElement("span"); hl.className="val-highlight"; hl.style.fontSize="1.05em"; hl.textContent=ratio.toFixed(2); l.appendChild(hl);
      if($("enableEffective")?.checked){ const sp=document.createElement("span"); sp.textContent=`  (eff ${ratioEff.toFixed(2)})`; sp.style.fontWeight="600"; sp.style.color="var(--text-muted)"; l.appendChild(sp); }
      if(Number.isFinite(ww)) { const l2=document.createElement("div"); l2.className="calc-line"; l2.textContent=`w/w = ${massRaw.toFixed(2)}µg / ${dnaMassUg.toFixed(2)}µg = ${ww.toFixed(2)}`; s3.append(t,l,l2); } else s3.append(t,l);
    }
    if(s4) s4.style.display="none";

    $("resP").textContent=molesP.toExponential(2)+" mol";
    $("resN").textContent=molesN.toExponential(2)+" mol" + ($("enableEffective")?.checked? ` (eff ${molesNEff.toExponential(2)})`:"");
    $("resultBox")?.classList.remove("hidden");
    $("batchResultBox")?.classList.add("hidden");
    lastCalc={mode:"findRatio", molesP, molesN, ratio, ratioEff, ww, dnaMassUg, massRaw, activeMass, naRes, poly, inputMethod, stockConcUgPerUl, amountInput, warnings};

  } else {
    // PLAN mode (single + batch)
    const overagePct = parseFloat($("overage")?.value)||0;
    const overageFactor=1+overagePct/100;
    const finalVolPerTube = parseFloat($("finalVol")?.value)||50;
    const replicates = parseInt($("replicates")?.value)||1;
    const roundPref=$("roundPref")?.value||"none";
    const unitPref=$("unitPref")?.value||"auto";
    const enableBatch=$("enableBatch")?.checked;

    // Single target
    let singleMassUg=null, singleVol=null, singleWW=null, singleEff=null;
    if(!Number.isNaN(target) && target>0){
      molesN = molesP * target;
      const massG = (molesN * poly.avgMw) / poly.nFactor;
      const theoreticalMassUg = massG*1e6;
      const weighedMassUg = theoreticalMassUg * poly.correction;
      singleMassUg=weighedMassUg;
      singleWW = dnaMassUg>0 ? weighedMassUg / dnaMassUg : NaN;
      if(inputMethod==="stock"){
        singleVol = stockConcUgPerUl>0 ? weighedMassUg / stockConcUgPerUl : NaN;
        // rounding
        if(roundPref==="1") singleVol=Math.round(singleVol);
        else if(roundPref==="5") singleVol=Math.round(singleVol/5)*5;
      }
      singleEff = target * poly.effFactor;
      // logic for single
      if(s2){
        s2.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="2. Target mass";
        const l1=document.createElement("div"); l1.className="calc-line"; l1.textContent=`Req N = P × ${target} = ${molesN.toExponential(2)} mol`;
        const l2=document.createElement("div"); l2.className="calc-line"; const f=document.createElement("span"); f.className="formula"; f.textContent="Mass = (N×MW)/N_per"; l2.appendChild(f);
        const l3=document.createElement("div"); l3.className="calc-line"; l3.appendChild(document.createTextNode(`= (${molesN.toExponential(2)}×${poly.avgMw.toFixed(2)})/${poly.nFactor} = ${theoreticalMassUg.toFixed(2)}µg`));
        const l4=document.createElement("div"); l4.className="calc-line"; if(poly.correction!==1){ l4.textContent=`Weighed mass = ${theoreticalMassUg.toFixed(2)} × ${poly.correction.toFixed(2)} = ${weighedMassUg.toFixed(2)}µg`; } else l4.textContent=`Required mass = ${weighedMassUg.toFixed(2)}µg`;
        s2.append(t,l1,l2,l3,l4);
      }
      if(s3){
        s3.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="3. Required amount";
        if(inputMethod==="stock"){
          const buf = finalVolPerTube - dnaVolPerTube - singleVol;
          const l=document.createElement("div"); l.className="calc-line"; l.appendChild(document.createTextNode(`Pipette = ${weighedMassUg.toFixed(2)}µg / ${stockConcUgPerUl.toFixed(3)}µg/µL = `)); const hl=document.createElement("span"); hl.className="val-highlight"; hl.textContent=`${singleVol.toFixed(2)} µL`; l.appendChild(hl);
          const l2=document.createElement("div"); l2.className="calc-line"; l2.textContent=`Buffer to final ${finalVolPerTube}µL = ${finalVolPerTube} − ${dnaVolPerTube} (DNA) − ${singleVol.toFixed(2)} = ${buf.toFixed(2)}µL`;
          if(buf<0) { const w=document.createElement("span"); w.textContent=" ⚠ Negative buffer — reduce DNA vol or increase final vol or concentrate stock."; w.style.color="var(--danger)"; w.style.fontWeight="700"; l2.appendChild(w); warnings.push("Required polymer + DNA exceeds final volume — negative buffer."); }
          const l3=document.createElement("div"); l3.className="calc-line"; l3.textContent=`w/w = ${weighedMassUg.toFixed(2)}/${dnaMassUg.toFixed(2)} = ${singleWW.toFixed(2)}`;
          if($("enableEffective")?.checked){ const l4=document.createElement("div"); l4.className="calc-line"; l4.textContent=`Eff N/P = ${target} × ${(poly.effFactor*100).toFixed(1)}% = ${singleEff.toFixed(2)}`; s3.append(t,l,l2,l3,l4); } else s3.append(t,l,l2,l3);
          if(singleVol<0.5) warnings.push("Single N/P polymer <0.5µL — serial dilute stock 1:10 for accuracy.");
          if(singleVol>1000) warnings.push("Single volume >1mL — check units or concentrate DNA.");
        } else {
          const l=document.createElement("div"); l.className="calc-line"; l.appendChild(document.createTextNode("Required weighed mass = ")); const hl=document.createElement("span"); hl.className="val-highlight"; hl.textContent=`${weighedMassUg.toFixed(2)} µg`; l.appendChild(hl);
          const l2=document.createElement("div"); l2.className="calc-line"; l2.textContent=`w/w = ${singleWW.toFixed(2)}`;
          s3.append(t,l,l2);
        }
      }
      // UI single
      $("lblResultReq").textContent = inputMethod==="stock"?"Pipette":"Weigh";
      $("unitResultReq").textContent = inputMethod==="stock"?"µL":"µg";
      $("valResultReq").textContent = inputMethod==="stock"? (Number.isFinite(singleVol)? singleVol.toFixed(2):"—") : weighedMassUg.toFixed(2);
      $("resHelperText").textContent = inputMethod==="stock"?`Theoretical ${ (weighedMassUg/poly.correction).toFixed(2)}µg active, w/w ${singleWW.toFixed(2)}${$("enableEffective")?.checked?`, eff N/P ${singleEff.toFixed(2)}`:""}` : `w/w ${singleWW.toFixed(2)}`;
      $("valEffectiveHelper") && ( $("valEffectiveHelper").textContent = $("enableEffective")?.checked? `(eff ${singleEff.toFixed(2)})`:"");
      $("resRatioDetail") && ( $("resRatioDetail").textContent = `${target.toFixed(2)} (eff ${singleEff.toFixed(2)}) w/w ${singleWW.toFixed(2)}`);
      $("resWW") && ( $("resWW").textContent = singleWW.toFixed(2));
      $("resP").textContent=molesP.toExponential(2)+" mol"; $("resN").textContent=molesN.toExponential(2)+" mol";
      $("resRatioBlock")?.classList.add("hidden"); $("resVolBlock")?.classList.remove("hidden"); $("resultBox")?.classList.remove("hidden");
      lastCalc={mode:"findVol", molesP, molesN, target, singleMassUg, singleVol, singleWW, singleEff, dnaMassUg, naRes, poly, stockConcUgPerUl, finalVolPerTube, dnaVolPerTube, overageFactor, warnings, batchEnabled:enableBatch};
    } else {
      $("resultBox")?.classList.add("hidden");
      lastCalc={mode:"findVol", molesP, dnaMassUg, naRes, poly, stockConcUgPerUl, finalVolPerTube, dnaVolPerTube, overageFactor, warnings, batchEnabled:enableBatch, target};
      // still set logic minimal
      if(s2){ s2.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="2. Prepared P"; const l=document.createElement("div"); l.className="calc-line"; l.textContent=`P = ${molesP.toExponential(2)} mol`; s2.append(t,l); }
      if(s3){ s3.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="3. Batch only"; const l=document.createElement("div"); l.className="calc-line"; l.textContent="Select single target or use batch table below."; s3.append(t,l); }
    }

    // Batch table
    if(enableBatch){
      const batchNPsSorted=[...batchNPs].sort((a,b)=>a-b);
      const totalTubes = batchNPsSorted.length * replicates;
      const overageTubesTotal = `${totalTubes} tubes (${batchNPsSorted.length} N/P × ${replicates} reps) + ${overagePct}% overage`;
      $("batchSummary") && ( $("batchSummary").textContent = overageTubesTotal + ` | ${molesP.toExponential(2)} mol P/tube, ${dnaMassUg.toFixed(2)}µg DNA/tube` );
      const tbody=$("batchTbody");
      if(tbody){
        tbody.innerHTML="";
        let overallPolymer=0, overallDNA=0, overallBuffer=0, batchWarnings=[];
        batchNPsSorted.forEach(np=>{
          const molesN_b = molesP * np;
          const theoMass = (molesN_b * poly.avgMw / poly.nFactor)*1e6;
          const weighed = theoMass * poly.correction;
          const volRaw = inputMethod==="stock" ? (stockConcUgPerUl>0? weighed/stockConcUgPerUl: NaN) : NaN;
          let vol = volRaw;
          if(roundPref==="1") vol=Math.round(vol);
          else if(roundPref==="5") vol=Math.round(vol/5)*5;
          const dnaVol = dnaVolPerTube;
          const buffer = finalVolPerTube - dnaVol - vol;
          const finalDNAConc = finalVolPerTube>0 ? dnaMassUg / finalVolPerTube : NaN; // ug per uL
          const ww = dnaMassUg>0 ? weighed / dnaMassUg : NaN;
          // per NP totals with overage
          const totalVolForNP = vol * replicates * overageFactor;
          const totalDNAForNP = dnaVol * replicates * overageFactor;
          const totalBufferForNP = buffer * replicates * overageFactor;
          overallPolymer += totalVolForNP;
          overallDNA += totalDNAForNP;
          overallBuffer += totalBufferForNP;
          const tr=document.createElement("tr");
          if(vol<0.5) tr.classList.add("highlight");
          const warn = [];
          if(Number.isNaN(vol) || !Number.isFinite(vol)) warn.push("calc err");
          else if(vol<0.5) warn.push("<0.5µL");
          if(buffer<0) warn.push("neg buf");
          if(vol>1000) warn.push(">1mL");
          if(warn.length) batchWarnings.push(`N/P ${np}: ${warn.join(", ")}`);
          const cells=[
            np.toFixed(1).replace(/\.0$/,""),
            weighed.toFixed(2),
            Number.isFinite(vol)? vol.toFixed(2):"—",
            dnaVol.toFixed(2),
            Number.isFinite(buffer)? buffer.toFixed(2):"—",
            Number.isFinite(finalDNAConc)? finalDNAConc.toFixed(4):"—",
            Number.isFinite(ww)? ww.toFixed(2):"—",
            warn.join(", ")
          ];
          cells.forEach((txt,i)=>{
            const td=document.createElement("td");
            td.textContent=txt;
            if(i===0) td.style.textAlign="center";
            if(i===7 && warn.length) td.classList.add("warn");
            tr.appendChild(td);
          });
          tbody.appendChild(tr);
        });
        // Master mix box
        const masterBox=$("masterMixBox");
        if(masterBox){
          masterBox.innerHTML="";
          const totalFinalVol = finalVolPerTube * totalTubes * overageFactor;
          const h=document.createElement("div"); h.innerHTML=`<strong>Totals with ${overagePct}% overage:</strong> ${totalTubes} tubes × ${finalVolPerTube}µL = ${totalFinalVol.toFixed(1)}µL final`;
          const p1=document.createElement("div"); p1.textContent=`Polymer total (sum of all N/P, ${replicates} reps each): ${overallPolymer.toFixed(2)}µL`;
          const p2=document.createElement("div"); p2.textContent=`DNA total: ${overallDNA.toFixed(2)}µL (${ (dnaMassUg*totalTubes*overageFactor).toFixed(2)}µg)`;
          const p3=document.createElement("div"); p3.textContent=`Buffer total: ${overallBuffer.toFixed(2)}µL`;
          masterBox.append(h,p1,p2,p3);
          if(batchWarnings.length){
            const w=document.createElement("div"); w.style.color="var(--danger)"; w.style.fontWeight="700"; w.style.marginTop="6px"; w.textContent="Batch warnings: "+batchWarnings.join(" | ");
            masterBox.appendChild(w);
          }
        }
        // batch warnings box
        const bWarnBox=$("batchWarnBox"), bWarnText=$("batchWarnText");
        if(batchWarnings.length){
          bWarnBox?.classList.remove("hidden");
          if(bWarnText) { bWarnText.textContent=""; batchWarnings.forEach((w,i)=>{ if(i>0) bWarnText.appendChild(document.createElement("br")); bWarnText.appendChild(document.createTextNode(w)); }); }
          warnings.push(...batchWarnings);
        } else { bWarnBox?.classList.add("hidden"); }
      }
      $("batchResultBox")?.classList.remove("hidden");
      // also show logic step4 for batch
      if(s4){
        s4.style.display=""; s4.innerHTML=""; const t=document.createElement("div"); t.className="step-title"; t.textContent="4. Batch";
        const l=document.createElement("div"); l.className="calc-line"; l.textContent=`Batch ${batchNPsSorted.join(", ")} × ${replicates} reps, overage ${overagePct}%, final ${finalVolPerTube}µL/tube. Rounding ${roundPref}, display ${unitPref}.`;
        s4.append(t,l);
      }
    } else {
      $("batchResultBox")?.classList.add("hidden");
      if(s4) s4.style.display="none";
    }

    // Shared warnings box for single
    const warnBox=$("warnBox"), warnText=$("warnText");
    if(warnings.length){
      warnBox?.classList.remove("hidden");
      if(warnText){ warnText.textContent=""; warnings.forEach((w,i)=>{ if(i>0) warnText.appendChild(document.createElement("br")); warnText.appendChild(document.createTextNode(w)); }); }
    } else warnBox?.classList.add("hidden");

    if($("resultBox")?.classList.contains("hidden") && !$("batchResultBox")?.classList.contains("hidden")){
      // ensure at least batch visible scroll
    }

  }

  // ensure visibility
  if(!$("resultBox")?.classList.contains("hidden") || !$("batchResultBox")?.classList.contains("hidden")){
    $("reportBox")?.classList.remove("hidden");
  }

  // live region
  const live=$("liveRegion");
  if(live){
    const ratioText = currentMode==="findRatio"? `Ratio ${$("valRatio")?.textContent??""}`: `Target ${target??batchNPs.join(",")}`;
    live.textContent=`Calculated. P ${molesP.toExponential(2)}. ${ratioText}`;
  }
  showToast("Calculated","success");
  (currentMode==="findRatio"? $("resultBox") : ($("batchResultBox")?.classList.contains("hidden")? $("resultBox"): $("batchResultBox")))?.scrollIntoView({behavior:"smooth", block:"nearest"});
  saveState();
}

function resetAll(){
  const ids=["dnaConc","dnaVol","plasmidSize","naConcMolar","naVolMolar","naLength","polyStock","ddPercent","mwUnit","nPerUnit","polyAmountAdded","targetNP","customBatchNP","metaTitle","metaExpId","metaOperator","metaNaId","metaPolymerLot","metaBuffer","metaNotes","metaNotesLong"];
  ids.forEach(id=>{ const el=$(id); if(el) el.value=""; });
  $("plasmidSizeUnit")&&( $("plasmidSizeUnit").value="kb"); $("naMolarUnit")&&( $("naMolarUnit").value="uM"); $("naLengthUnit")&&( $("naLengthUnit").value="bp_sirna");
  $("polyStockUnit")&&( $("polyStockUnit").value="ug"); $("polymerType")&&( $("polymerType").value="custom");
  $("enableEffective")&&( $("enableEffective").checked=false); $("phValue")&&( $("phValue").value="7.4"); $("peiProtonation")&&( $("peiProtonation").value="20"); $("chitosanPka")&&( $("chitosanPka").value="6.5"); $("hclFactor")&&( $("hclFactor").value="1.0"); $("moisturePct")&&( $("moisturePct").value="0");
  $("replicates")&&( $("replicates").value="3"); $("finalVol")&&( $("finalVol").value="50"); $("overage")&&( $("overage").value="10"); $("roundPref")&&( $("roundPref").value="none"); $("unitPref")&&( $("unitPref").value="auto");
  $("naType")&&( $("naType").value="dna_ds"); setNaInputMethod("mass",false);
  batchNPs=[...DEFAULT_BATCH]; renderBatchChips();
  togglePolymerType(false); toggleAdvanced(false,false);
  setInputMethod("stock",false); setMode("findRatio",false);
  $("resultBox")?.classList.add("hidden"); $("batchResultBox")?.classList.add("hidden"); $("reportBox")?.classList.add("hidden");
  $("logicCard")?.classList.add("hidden"); const lt=$("logicToggle"); if(lt){ lt.textContent="Show calculation steps"; lt.setAttribute("aria-expanded","false"); }
  clearFieldErrors();
  try{ localStorage.removeItem(STORAGE_KEY); }catch{}
  history.replaceState(null,"",location.pathname);
  showToast("Reset complete","success");
  const live=$("liveRegion"); if(live) live.textContent="Form reset";
}

// --- Report ---
function buildReportContent(){
  const d=lastCalc;
  const getVal=(id,fb="—")=>{ const v=$(id)?.value.trim(); return v? escapeHtml(v):fb; };
  const title=getVal("metaTitle","Untitled"), expId=getVal("metaExpId"), op=getVal("metaOperator"), date=getVal("metaDate", new Date().toISOString().slice(0,10)), naId=getVal("metaNaId"), polyLot=getVal("metaPolymerLot"), buf=getVal("metaBuffer"), notesShort=getVal("metaNotes"), notesLong=$("metaNotesLong")?.value.trim()??"";
  const hdr=$("repHeaderMeta");
  if(hdr){
    hdr.textContent="";
    const fields=[["Experiment",title],["ID",expId],["Operator",op],["Date",date],["Nucleic acid",naId],["Polymer lot",polyLot],["Buffer/pH",buf],["Notes",notesShort]];
    fields.forEach(([k,v])=>{
      const span=document.createElement("span"); const strong=document.createElement("strong"); strong.textContent=k+": "; span.appendChild(strong); span.appendChild(document.createTextNode( (function(){ const ta=document.createElement("textarea"); ta.innerHTML=v; return ta.value; })() )); hdr.appendChild(span);
    });
  }
  // NA table
  const naTable=$("repNaTable");
  if(naTable){
    naTable.textContent=""; const h=naTable.insertRow(); h.innerHTML='<th>Parameter</th><th style="text-align:right">Value</th>';
    const naType=$("naType")?.value??"dna_ds";
    const rows=[
      ["Type", naType],
      ["Method", naInputMethod],
      ["Moles P/tube", d.molesP? d.molesP.toExponential(2)+" mol":"—"],
      ["DNA mass/tube", d.dnaMassUg? d.dnaMassUg.toFixed(2)+" µg":"—"],
      ["Details", d.naRes? d.naRes.details:"—"],
    ];
    if(naInputMethod==="mass"){
      rows.push(["Conc", $("dnaConc")?.value+" ng/µL"]);
      rows.push(["Vol/tube", $("dnaVol")?.value+" µL"]);
    } else {
      rows.push(["Conc molar", $("naConcMolar")?.value + $("naMolarUnit")?.value]);
      rows.push(["Length", $("naLength")?.value + $("naLengthUnit")?.value]);
    }
    rows.forEach(([k,v])=>{ const tr=naTable.insertRow(); const td1=tr.insertCell(); td1.textContent=k; const td2=tr.insertCell(); td2.className="value"; td2.textContent=v; });
  }
  // Poly table
  const polyTable=$("repPolyTable");
  if(polyTable){
    polyTable.textContent=""; const h=polyTable.insertRow(); h.innerHTML='<th>Parameter</th><th style="text-align:right">Value</th>';
    const rows=[
      ["Polymer type", $("polymerType")?.value],
      ["Method", inputMethod],
      ["Stock", $("polyStock")?.value + " "+$("polyStockUnit")?.value],
      ["MW / N", `${d.poly?d.poly.avgMw.toFixed(2):"—"} / ${d.poly?d.poly.nFactor:"—"}`],
      ["Correction", d.poly? `HCl ${d.poly.hclFactor} × moist ${d.poly.moisture}% → ×${d.poly.correction.toFixed(2)}`:"—"],
      ["Effective factor", d.poly? (d.poly.effFactor*100).toFixed(1)+"%":"—"],
    ];
    if($("polymerType")?.value==="chitosan") rows.push(["DD%", $("ddPercent")?.value+"%"]);
    else rows.push(["MW / N per", `${$("mwUnit")?.value} / ${$("nPerUnit")?.value}`]);
    rows.forEach(([k,v])=>{ const tr=polyTable.insertRow(); const td1=tr.insertCell(); td1.textContent=k; const td2=tr.insertCell(); td2.className="value"; td2.textContent=v; });
  }
  // Batch table report
  const repBatch=$("repBatchTable");
  if(repBatch){
    repBatch.textContent=""; const hdrRow=repBatch.insertRow(); hdrRow.innerHTML='<th>N/P</th><th>Mass µg</th><th>Vol</th><th>DNA µL</th><th>Buffer µL</th><th>w/w</th>';
    const batchTbody=document.querySelectorAll("#batchTable tbody tr");
    if(batchTbody.length>0){
      batchTbody.forEach(tr=>{
        const tds=[...tr.querySelectorAll("td")];
        const ntr=repBatch.insertRow();
        // map: 0 NP,1 mass,2 vol,3 dna,4 buffer,6 w/w
        const idx=[0,1,2,3,4,6];
        idx.forEach(i=>{
          const td=ntr.insertCell(); td.textContent=tds[i]?.textContent??"—";
          if(i===0 || i===1 || i===2) td.className="value";
        });
      });
    } else if(d.mode==="findVol" && d.singleVol!=null){
      const tr=repBatch.insertRow(); tr.className="highlight";
      const vals=[d.target?.toFixed(2)??"—", d.singleMassUg?.toFixed(2)??"—", inputMethod==="stock"? (d.singleVol?.toFixed(2)+" µL"):"—", d.dnaVolPerTube?.toFixed(2)??"—", d.singleVol!=null? (d.finalVolPerTube - d.dnaVolPerTube - d.singleVol).toFixed(2):"—", d.singleWW?.toFixed(2)??"—"];
      vals.forEach(v=>{ const td=tr.insertCell(); td.className="value"; const s=document.createElement("strong"); s.textContent=v; td.appendChild(s); });
    } else if(d.mode==="findRatio"){
      const tr=repBatch.insertRow(); tr.className="highlight";
      const vals=[d.ratio?.toFixed(2)??"—", d.massRaw?.toFixed(2)??"—", d.inputMethod==="stock"? d.amountInput+" µL":"—", "—", "—", d.ww?.toFixed(2)??"—"];
      vals.forEach(v=>{ const td=tr.insertCell(); td.className="value"; td.textContent=v; });
    }
    if(d.warnings && d.warnings.length){
      const tr=repBatch.insertRow(); const td=tr.insertCell(); td.colSpan=6; td.style.color="#e53e3e"; td.style.fontWeight="600"; td.textContent="⚠ "+d.warnings.join(" | ");
    }
  }
  // Master mix
  const repMaster=$("repMasterTable"), repMasterSec=$("repMasterSection");
  const batchVisible= !$("batchResultBox")?.classList.contains("hidden");
  if(repMaster && repMasterSec){
    if(batchVisible){
      repMasterSec.style.display="";
      repMaster.textContent=""; const h=repMaster.insertRow(); h.innerHTML='<th>Item</th><th style="text-align:right">Total with overage</th>';
      const masterBoxText=$("masterMixBox")?.innerText??"";
      masterBoxText.split("\n").forEach(line=>{
        if(!line.trim()) return;
        const tr=repMaster.insertRow(); const td1=tr.insertCell(); td1.textContent=line.split(":")[0]||line; const td2=tr.insertCell(); td2.className="value"; td2.textContent=line.split(":").slice(1).join(":")||"";
      });
    } else repMasterSec.style.display="none";
  }
  // Steps
  const repSteps=$("repStepsBox"), repStepsSec=$("repStepsSection");
  if(repSteps && repStepsSec){
    const logicCard=$("logicCard");
    if(logicCard && !logicCard.classList.contains("hidden")){
      repStepsSec.style.display=""; repSteps.innerHTML="";
      ["logicStep1","logicStep2","logicStep3","logicStep4"].forEach(id=>{
        const src=$(id); if(!src||src.style.display==="none"||src.classList.contains("hidden")) return;
        const clone=src.cloneNode(true); // contains already escaped
        const title=clone.querySelector(".step-title")?.textContent??"";
        const div=document.createElement("div"); div.style.marginBottom="6px";
        if(title){ const h=document.createElement("strong"); h.textContent=title+": "; div.appendChild(h); }
        // flatten calc lines
        const lines=[...clone.querySelectorAll(".calc-line")].map(el=>el.textContent).join(" | ");
        div.appendChild(document.createTextNode(lines));
        repSteps.appendChild(div);
      });
    } else repStepsSec.style.display="none";
  }
  // Notes
  const notes=$("metaNotesLong")?.value.trim()??""; const notesSec=$("repNotesSection"), notesBox=$("repNotesBox");
  if(notes){
    notesSec.style.display=""; notesBox.textContent=notes + (notesShort!=="—"? "\n"+notesShort:"");
  } else if(notesShort!=="—"){
    notesSec.style.display=""; notesBox.textContent=notesShort;
  } else notesSec.style.display="none";
  $("repTimestamp").textContent=new Date().toLocaleString();
  $("repUrl").textContent=location.href;
}

function printReport(){
  if(!lastCalc.molesP){ showToast("Calculate first before printing."); return; }
  buildReportContent();
  document.body.classList.add("print-mode");
  const cleanup=()=>{ document.body.classList.remove("print-mode"); window.removeEventListener("afterprint",cleanup); };
  window.addEventListener("afterprint",cleanup);
  setTimeout(()=>window.print(),100);
  setTimeout(cleanup,5000);
}

// --- Init ---
document.addEventListener("DOMContentLoaded",()=>{
  loadTheme();
  loadState();
  updatePresetDropdown();
  togglePolymerType(false);
  updateNaHint();
  renderBatchChips();

  // Buttons
  $("themeToggle")?.addEventListener("click",toggleTheme);
  $("shareBtn")?.addEventListener("click",copyShare);
  $("btnRatio")?.addEventListener("click",()=>setMode("findRatio"));
  $("btnVol")?.addEventListener("click",()=>setMode("findVol"));
  $("btnMethodStock")?.addEventListener("click",()=>setInputMethod("stock"));
  $("btnMethodMass")?.addEventListener("click",()=>setInputMethod("mass"));
  $("btnNaMass")?.addEventListener("click",()=>setNaInputMethod("mass"));
  $("btnNaMolar")?.addEventListener("click",()=>setNaInputMethod("molar"));
  $("polymerType")?.addEventListener("change",()=>togglePolymerType());
  $("naType")?.addEventListener("change",()=>{ updateNaHint(); saveState(); });
  $("polyStockUnit")?.addEventListener("change",saveState);
  $("savePresetBtn")?.addEventListener("click",saveCurrentAsPreset);
  $("clearPresetsBtn")?.addEventListener("click",clearPresets);
  $("savedPolymers")?.addEventListener("change",loadPreset);
  $("calcBtn")?.addEventListener("click",calculate);
  $("resetBtn")?.addEventListener("click",resetAll);
  $("logicToggle")?.addEventListener("click",toggleLogic);
  $("advancedToggle")?.addEventListener("click",()=>toggleAdvanced());
  $("enableEffective")?.addEventListener("change",(e)=>{ toggleAdvanced(e.target.checked?true:undefined, false); saveState(); });
  $("copyBtn")?.addEventListener("click",copyResult);
  $("copyBatchBtn")?.addEventListener("click",copyBatch);
  $("exportCsvBtn")?.addEventListener("click",exportCsv);
  $("printBtn")?.addEventListener("click",printReport);
  $("addBatchBtn")?.addEventListener("click",addBatchNP);
  $("resetBatchBtn")?.addEventListener("click",()=>{ batchNPs=[...DEFAULT_BATCH]; renderBatchChips(); saveState(); showToast("Batch reset","success"); });
  $("enableBatch")?.addEventListener("change",saveState);

  document.querySelectorAll("[data-target][data-value]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const t=btn.getAttribute("data-target"), v=btn.getAttribute("data-value");
      const el=t?$(t):null; if(el&&v!=null){ el.value=v; saveState(); el.focus(); }
    });
  });
  // autosave
  document.querySelectorAll("input, select, textarea").forEach(el=>{
    el.addEventListener("change",saveState);
    el.addEventListener("input",()=>{
      if(el.id) setFieldError(el.id,"");
      saveState();
    });
  });
  // Enter to calculate
  document.addEventListener("keydown",(e)=>{
    if(e.key==="Enter" && e.target.tagName!=="TEXTAREA" && e.target.tagName!=="BUTTON"){
      if(e.target.closest(".card")){ e.preventDefault(); calculate(); }
    }
  });
  // allow Enter on custom batch input
  $("customBatchNP")?.addEventListener("keydown",(e)=>{ if(e.key==="Enter"){ e.preventDefault(); addBatchNP(); } });
  $("toastContainer")?.addEventListener("click",(e)=>{ if(e.target.classList.contains("toast")) e.target.remove(); });
});

window.calculate=calculate; window.resetAll=resetAll;
