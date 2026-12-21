#!/usr/bin/env node
// Kavram sözlüğünü doğrular ve verilen klasörlerde sözlükte olmayan terim adaylarını listeler.
//
//   node kavramlar/araclar/terim_kontrol.mjs                    # yalnız doğrulama
//   node kavramlar/araclar/terim_kontrol.mjs ../ptq_morphology  # + yeni terim adayları
//   node kavramlar/araclar/terim_kontrol.mjs ../ptq_morphology --en-az 3
//
// Doğrulama hatası varsa çıkış kodu 1 olur. Terim adayları yalnız bilgi amaçlıdır.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const KOK_DIZIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const VERI = path.join(KOK_DIZIN, "veri", "kavramlar.js");

function veriYukle() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(VERI, "utf8"), ctx, { filename: VERI });
  return ctx.window.KAVRAM_VERISI;
}

function dogrula(V) {
  const hatalar = [];
  const ids = new Map();
  for (const k of V.kavramlar) {
    if (!k.id || !/^[a-z0-9-]+$/.test(k.id)) hatalar.push(`Geçersiz id: ${JSON.stringify(k.id)}`);
    if (ids.has(k.id)) hatalar.push(`Tekrarlanan id: ${k.id}`);
    ids.set(k.id, k);
    for (const alan of ["ad", "ozet"]) if (!k[alan]) hatalar.push(`${k.id}: '${alan}' boş`);
  }
  const kokler = V.kavramlar.filter(k => !k.ust);
  if (kokler.length !== 1) hatalar.push(`Tam olarak bir kök (ust: null) olmalı, ${kokler.length} var`);
  for (const k of V.kavramlar) {
    if (k.ust && !ids.has(k.ust)) hatalar.push(`${k.id}: üst kavram '${k.ust}' yok`);
    for (const o of k.onkosul || []) if (!ids.has(o)) hatalar.push(`${k.id}: önkoşul '${o}' yok`);
    // döngü kontrolü
    const gorulen = new Set([k.id]); let u = k.ust;
    while (u) { if (gorulen.has(u)) { hatalar.push(`${k.id}: üst kavram zincirinde döngü`); break; } gorulen.add(u); u = ids.get(u)?.ust; }
    if (k.demo?.tur === "iframe") {
      const dosya = path.resolve(KOK_DIZIN, k.demo.src.split("#")[0]);
      if (!fs.existsSync(dosya)) hatalar.push(`${k.id}: demo dosyası yok (${k.demo.src})`);
    }
    if (k.gorsel && !fs.existsSync(path.resolve(KOK_DIZIN, k.gorsel.src))) hatalar.push(`${k.id}: görsel yok (${k.gorsel.src})`);
    if (k.eklendi && !/^\d{4}-\d{2}-\d{2}$/.test(k.eklendi)) hatalar.push(`${k.id}: 'eklendi' YYYY-AA-GG olmalı`);
  }
  for (const t of V.turlar || []) for (const a of t.adimlar) if (!ids.has(a)) hatalar.push(`Tur '${t.ad}': '${a}' yok`);
  return hatalar;
}

// Yalnız düzyazı: kod tanımlayıcıları gürültü yapar.
const UZANTI = new Set([".md", ".ipynb", ".html"]);
function* dosyalar(yol) {
  const st = fs.statSync(yol);
  if (st.isFile()) { if (UZANTI.has(path.extname(yol))) yield yol; return; }
  for (const ad of fs.readdirSync(yol)) {
    if (ad.startsWith(".") || ad === "node_modules" || ad === "lib" || ad === "kavramlar") continue;
    yield* dosyalar(path.join(yol, ad));
  }
}
function metinAl(dosya) {
  let s = fs.readFileSync(dosya, "utf8");
  if (dosya.endsWith(".ipynb")) {
    try { s = JSON.parse(s).cells.filter(c => c.cell_type === "markdown").map(c => [].concat(c.source).join("")).join("\n"); } catch { s = ""; }
  }
  s = s.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ");
  if (dosya.endsWith(".html")) s = s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
  return s;
}
const norm = s => String(s).toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}#]+/gu, "");

function adaylar(V, yollar, enAz) {
  const bilinen = new Set();
  for (const k of V.kavramlar) {
    for (const t of [k.ad, k.en, ...(k.esanlam || [])]) {
      if (!t) continue;
      bilinen.add(norm(t));
      for (const p of String(t).split(/[\s/(),]+/)) bilinen.add(norm(p));
    }
  }
  for (const y of V.yoksay || []) bilinen.add(norm(y));
  // En az iki büyük harf içeren kısaltma benzeri kelimeler: GPTQ, QuIP#, TurBLiMP, Q4_K_M, ΔBPC ...
  const desen = /(?<![\p{L}\p{N}_])Δ?[\p{Lu}][\p{L}\p{N}#_\-]*[\p{Lu}\p{N}#][\p{L}\p{N}#_]*/gu;
  const sayac = new Map();
  for (const y of yollar) for (const d of dosyalar(y)) {
    for (const m of metinAl(d).matchAll(desen)) {
      const t = m[0].replace(/[-_]+$/, "");
      if ((t.match(/\p{Lu}/gu) || []).length < 2 || t.length > 24 || t.includes("_") || /Error$/.test(t)) continue;
      if (bilinen.has(norm(t)) || bilinen.has(norm(t.replace(/^Δ/, "")))) continue;
      const e = sayac.get(t) || { n: 0, dosyalar: new Set() };
      e.n++; e.dosyalar.add(path.relative(process.cwd(), d)); sayac.set(t, e);
    }
  }
  return [...sayac.entries()].filter(([, e]) => e.n >= enAz).sort((a, b) => b[1].n - a[1].n);
}

const argv = process.argv.slice(2);
let enAz = 2; const yollar = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--en-az") enAz = +argv[++i];
  else yollar.push(argv[i]);
}
const V = veriYukle();
const hatalar = dogrula(V);
console.log(`Sözlük: ${V.kavramlar.length} kavram, ${(V.turlar || []).length} tur.`);
if (hatalar.length) { console.log(`\n${hatalar.length} doğrulama hatası:`); hatalar.forEach(h => console.log("  ✗ " + h)); }
else console.log("Doğrulama: sorun yok ✓");
if (yollar.length) {
  const a = adaylar(V, yollar, enAz);
  if (!a.length) console.log("\nSözlükte olmayan terim adayı bulunamadı ✓");
  else {
    console.log(`\nSözlükte olmayan ${a.length} terim adayı (en az ${enAz} geçiş). Gerçek bir kavramsa sözlüğe ekle, değilse 'yoksay' listesine yaz:`);
    for (const [t, e] of a.slice(0, 60)) console.log(`  ${String(e.n).padStart(4)}×  ${t.padEnd(24)} ${[...e.dosyalar].slice(0, 3).join(", ")}`);
  }
}
process.exit(hatalar.length ? 1 : 0);
