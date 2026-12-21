/* Kavram kartlarına gömülen küçük demolar. Her demo bir kap elemanı alır ve içini doldurur. */
(function () {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function segButonlar(kap, adlar, sec) {
    const s = document.createElement("div"); s.className = "seg";
    adlar.forEach((a, i) => {
      const b = document.createElement("button"); b.textContent = a; b.setAttribute("aria-pressed", i === 0);
      b.onclick = () => { s.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b)); sec(i); };
      s.appendChild(b);
    });
    kap.appendChild(s);
    return s;
  }

  // ── Morfem ve token ayrıştırması ──
  // Morfemler Zemberek'in verdiği ayrıştırmaya göre; token bölünmesi temsili (gerçek tokenizer farklı bölebilir).
  const KELIMELER = [
    { k: "evlerimizdekilerden", m: [["ev", "kök: ev"], ["ler", "çoğul"], ["imiz", "bizim (iyelik)"], ["de", "bulunma hâli: -de"], ["ki", "aitlik: -ki"], ["ler", "çoğul"], ["den", "ayrılma hâli: -den"]], t: ["ev", "lerimiz", "deki", "lerden"] },
    { k: "kitaplarımızdan", m: [["kitap", "kök: kitap"], ["lar", "çoğul"], ["ımız", "bizim (iyelik)"], ["dan", "ayrılma hâli"]], t: ["kitap", "larımız", "dan"] },
    { k: "gözlükçülük", m: [["göz", "kök: göz"], ["lük", "yapım: araç (gözlük)"], ["çü", "yapım: meslek (gözlükçü)"], ["lük", "yapım: iş, meslek adı"]], t: ["göz", "lük", "çül", "ük"] },
    { k: "okutulamayacakmışsınız", m: [["oku", "kök: oku"], ["t", "ettirgen: okut"], ["ul", "edilgen: okutul"], ["ama", "yeterlik olumsuz: -ama"], ["yacak", "gelecek zaman"], ["mış", "duyulan geçmiş (rivayet)"], ["sınız", "siz (kişi eki)"]], t: ["ok", "ut", "ul", "am", "ayacak", "mış", "sınız"] }
  ];
  function sinirlar(parcalar) { const s = new Set(); let p = 0; parcalar.slice(0, -1).forEach(x => { p += x.length; s.add(p); }); return s; }

  function morfem(kap) {
    const govde = document.createElement("div");
    segButonlar(kap, KELIMELER.map(x => x.k), i => ciz(i));
    kap.appendChild(govde);
    function sira(parcalar, sinif, ch, isaret) {
      let p = 0;
      return `<div class="sira">${parcalar.map((x, i) => {
        p += x.length;
        const son = i === parcalar.length - 1;
        const s = isaret && !son ? (isaret.has(p) ? "sinir-ok" : "sinir-x") : "";
        return `<span class="${sinif}" style="width:${x.length * ch}px;margin-right:2px" title="${esc(x)}">${esc(x)}${s ? `<b class="${s}" style="position:absolute;right:-5px;bottom:-14px;font-size:10px">${s === "sinir-ok" ? "✓" : "✗"}</b>` : ""}</span>`;
      }).join("")}</div>`;
    }
    function ciz(i) {
      const w = KELIMELER[i];
      const ch = Math.max(12, Math.min(17, Math.floor((kap.clientWidth - 40) / w.k.length)));
      const ms = sinirlar(w.m.map(x => x[0]));
      const ts = sinirlar(w.t);
      const ortak = [...ts].filter(x => ms.has(x)).length;
      govde.innerHTML = `
        <div class="sira-etiket">Morfemler (Zemberek): <span style="color:#7fb7f5">kök</span> + <span style="color:#f3a072">ekler</span></div>
        <div class="sira">${w.m.map((x, j) => `<span class="${j === 0 ? "morfem-k" : "morfem-e"}" style="width:${x[0].length * ch}px;margin-right:2px" title="${esc(x[1])}">${esc(x[0])}</span>`).join("")}</div>
        <div class="sira-etiket" style="margin-top:12px">Token'lar (temsili): ✓ sınır bir morfem sınırına denk geliyor, ✗ gelmiyor</div>
        ${sira(w.t, "token-p", ch, ms)}
        <div class="sinir-ozet" style="margin-top:18px">Token sınırlarının <b>${ortak} / ${ts.size}</b> tanesi morfem sınırına denk geliyor. Morfem sayısı ${w.m.length}, token sayısı ${w.t.length}.</div>
        <div class="gloss">${w.m.map(x => `<b>${esc(x[0])}</b> ${esc(x[1])}`).join(" · ")}</div>
        <div class="gloss">Projede her token'ın kaybı, kapsadığı morfemlere harf payına göre bölünür. Böylece modelin kökte mi ekte mi zorlandığı ayrı ayrı ölçülür.</div>`;
    }
    requestAnimationFrame(() => ciz(0));
  }

  // ── Çekim merdiveni ──
  const MERDIVEN = [
    { ad: "İsim: ev", p: [["ev", "kök"], ["ler", "çoğul"], ["imiz", "bizim"], ["de", "bulunma hâli"], ["ki", "aitlik"], ["ler", "çoğul"], ["den", "ayrılma hâli"]] },
    { ad: "Fiil: oku", p: [["oku", "kök"], ["t", "ettirgen (okut)"], ["ul", "edilgen (okutul)"], ["ama", "yeterlik olumsuz (okutulama)"], ["yacak", "gelecek zaman"], ["mış", "rivayet"], ["sınız", "siz"]] }
  ];
  function merdiven(kap) {
    let z = 0, d = 0;
    segButonlar(kap, MERDIVEN.map(x => x.ad), i => { z = i; d = 0; aralik.value = 0; ciz(); });
    const govde = document.createElement("div"); kap.appendChild(govde);
    const aralik = document.createElement("input"); aralik.type = "range"; aralik.min = 0; aralik.max = 6; aralik.value = 0; aralik.setAttribute("aria-label", "Ek derinliği");
    aralik.oninput = () => { d = +aralik.value; ciz(); };
    kap.appendChild(aralik);
    const not = document.createElement("div"); not.className = "gloss";
    not.innerHTML = "Sürgüyü kaydırarak ek ekle. Deneyde her basamaktaki kelime üç nötr cümle içinde modele okutulur (ör. <i>Metinde geçen kelime: evlerimizde.</i>) ve sıkıştırılmış modelin bu kelimeye orijinal modelden ne kadar fazla şaşırdığı ölçülür. Basamak arttıkça bu fark büyüyorsa, model uzun ek zincirlerinde zorlanıyor demektir.";
    kap.appendChild(not);
    function ciz() {
      const z0 = MERDIVEN[z].p;
      const kelime = z0.slice(0, d + 1).map((x, i) => `<span class="${i === 0 ? "k" : "e"}${i === d && d > 0 ? " son" : ""}">${esc(x[0])}</span>`).join("");
      govde.innerHTML = `<div class="merdiven-kelime">${kelime}</div>
        <div class="soluk" style="font-size:13px">Derinlik ${d} · ${d === 0 ? "yalın kök" : `son eklenen: <b style="color:#f3a072">-${esc(z0[d][0])}</b> (${esc(z0[d][1])})`}</div>
        <div class="merdiven-basamak">${[1, 2, 3, 4, 5, 6].map(i => `<div class="${i <= d ? "dolu" : ""}"></div>`).join("")}</div>`;
    }
    ciz();
  }

  // ── Bulgular grafiği ──
  // Kaynak: ptq_morphology README, 16 Aralık 2026 koşusu (Δ = model − FP16).
  const MODELLER = [
    ["BF16", "bf16", 16, 0.03, 0.0002, 0.0001, -0.06, 0],
    ["GPTQ 8", "gptq", 8, -0.02, -0.0002, 0.0, 0.05, 0],
    ["GGUF Q8_0", "gguf", 8, 0.07, 0.0003, -0.0001, -0.01, 0],
    ["QTIP 4", "qtip", 4, 2.51, 0.0111, 0.0039, -0.48, 1],
    ["GPTQ 4", "gptq", 4, 6.15, 0.0269, 0.0139, -1.16, 3],
    ["GGUF Q4_K_M", "gguf", 4, 2.23, 0.0119, 0.0067, -0.26, 2],
    ["QTIP 3", "qtip", 3, 9.52, 0.0400, 0.0184, -0.51, 3],
    ["GPTQ 3", "gptq", 3, 32.6, 0.1307, 0.0788, -4.23, 7],
    ["GGUF Q3_K_M", "gguf", 3, 7.42, 0.0348, 0.0266, -1.34, 3],
    ["QTIP 2", "qtip", 2, 49.98, 0.195, 0.121, -4.89, 8],
    ["GPTQ 2", "gptq", 2, 23660, 2.54, 2.61, -39.89, 15],
    ["GGUF IQ2_XS", "gguf", 2, 98.44, 0.358, 0.311, -10.08, 11]
  ];
  const METRIKLER = [
    { ad: "ΔPPL %", i: 3, birim: "%", ust: 110, aciklama: "Perplexity'deki yüzde artış. Düşük iyi." },
    { ad: "ΔBPC kök", i: 4, birim: "bit/karakter", ust: 0.4, aciklama: "Köklerde karakter başına ek şaşkınlık. Düşük iyi." },
    { ad: "ΔBPC ek", i: 5, birim: "bit/karakter", ust: 0.4, aciklama: "Eklerde karakter başına ek şaşkınlık. Düşük iyi." },
    { ad: "TurBLiMP düşüşü", i: 6, birim: "puan", ust: 12, ters: true, aciklama: "Dilbilgisi testinde doğruluk kaybı (puan). Düşük iyi." },
    { ad: "Bozulan olgu (16'da)", i: 7, birim: "olgu", ust: 16, aciklama: "TurBLiMP'in 16 olgusundan kaçında anlamlı düşüş var." }
  ];
  const YONTEM = { bf16: ["BF16 (gürültü tabanı)", "#8a8782"], qtip: ["QTIP", "#338ced"], gptq: ["GPTQ", "#e76624"], gguf: ["GGUF", "#00a888"] };

  function bulgular(kap) {
    let m = 0, tablo = false;
    segButonlar(kap, METRIKLER.map(x => x.ad), i => { m = i; ciz(); });
    const lej = document.createElement("div"); lej.className = "grafik-lejant";
    lej.innerHTML = Object.values(YONTEM).map(([a, r]) => `<span><i style="background:${r}"></i>${esc(a)}</span>`).join("");
    kap.appendChild(lej);
    const aciklama = document.createElement("div"); aciklama.className = "gloss"; kap.appendChild(aciklama);
    const alan = document.createElement("div"); alan.className = "grafik"; kap.appendChild(alan);
    const tb = document.createElement("button"); tb.className = "dugme kucuk"; tb.style.marginTop = "8px"; tb.textContent = "Tablo olarak göster";
    tb.onclick = () => { tablo = !tablo; tb.textContent = tablo ? "Grafik olarak göster" : "Tablo olarak göster"; ciz(); };
    kap.appendChild(tb);
    let tip = null;
    const fmt = (v, M) => M.i === 3 ? (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("tr-TR") : v.toLocaleString("tr-TR", { maximumFractionDigits: 2 })) : M.i === 7 ? String(v) : v.toLocaleString("tr-TR", { maximumFractionDigits: 4 });

    function ciz() {
      const M = METRIKLER[m];
      aciklama.textContent = M.aciklama + " Kaynak: README, 16 Aralık 2026 koşusu.";
      if (tablo) {
        alan.innerHTML = `<table><thead><tr><th>Model</th><th>Bit</th>${METRIKLER.map(x => `<th>${esc(x.ad)}</th>`).join("")}</tr></thead><tbody>${MODELLER.map(r => `<tr><td>${esc(r[0])}</td><td>${r[2]}</td>${METRIKLER.map(x => `<td>${fmt(r[x.i], x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
        return;
      }
      const W = Math.max(300, kap.clientWidth - 4), satir = 22, ust = 6, sol = 96, sag = 70;
      const H = ust + MODELLER.length * satir + 12 * 3 + 40;
      const x = d3.scaleLinear().domain([0, M.ust]).range([sol, W - sag]);
      let y = ust; const konum = [];
      MODELLER.forEach((r, i) => { if (i > 0 && MODELLER[i - 1][2] !== r[2]) y += 12; konum.push(y); y += satir; });
      const deger = r => M.ters ? -r[M.i] : r[M.i];
      let h = `<svg width="${W}" height="${H}" role="img" aria-label="${esc(M.ad)} grafiği">`;
      h += `<g class="izgara">${x.ticks(4).map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${ust}" y2="${y}"/>`).join("")}</g>`;
      h += x.ticks(4).map(t => `<text x="${x(t)}" y="${y + 14}" text-anchor="middle">${t.toLocaleString("tr-TR")}</text>`).join("");
      MODELLER.forEach((r, i) => {
        const v = deger(r), tasma = v > M.ust, vv = Math.max(0, Math.min(v, M.ust));
        const yy = konum[i], gen = Math.max(0, x(vv) - x(0));
        const renk = YONTEM[r[1]][1];
        h += `<g class="ad"><text x="${sol - 8}" y="${yy + satir / 2 + 4}" text-anchor="end">${esc(r[0])}</text></g>`;
        h += `<rect data-i="${i}" x="${x(0)}" y="${yy + 3}" width="${gen}" height="${satir - 6}" rx="4" fill="${renk}"/>`;
        if (tasma) h += `<path d="M${x(M.ust) - 10},${yy + 2} l6,${satir - 4} M${x(M.ust) - 5},${yy + 2} l6,${satir - 4}" stroke="#191919" stroke-width="2.5"/>`;
        h += tasma ? `<text class="deger" x="${x(M.ust) - 18}" y="${yy + satir / 2 + 4}" text-anchor="end" style="fill:#fff;font-weight:700">${fmt(r[M.i], M)} (ölçek dışı)</text>`
          : `<text class="deger" x="${x(vv) + 6}" y="${yy + satir / 2 + 4}">${fmt(r[M.i], M)}</text>`;
        h += `<rect data-i="${i}" x="0" y="${yy}" width="${W}" height="${satir}" fill="transparent"/>`;
      });
      h += `<text x="${(sol + W - sag) / 2}" y="${H - 2}" text-anchor="middle">${esc(M.birim)}</text></svg>`;
      alan.innerHTML = h;
      alan.querySelectorAll("rect[data-i]").forEach(el => {
        el.addEventListener("mousemove", e => {
          const r = MODELLER[+el.dataset.i];
          if (!tip) { tip = document.createElement("div"); tip.className = "grafik-tip"; document.body.appendChild(tip); }
          tip.innerHTML = `<b>${esc(r[0])}</b> · ${esc(YONTEM[r[1]][0])}, ${r[2]} bit<br>${esc(M.ad)}: <b>${fmt(r[M.i], M)}</b> ${esc(M.birim)}`;
          tip.style.left = (e.clientX + 14) + "px"; tip.style.top = (e.clientY + 10) + "px"; tip.hidden = false;
        });
        el.addEventListener("mouseleave", () => { if (tip) tip.hidden = true; });
      });
    }
    requestAnimationFrame(ciz);
  }

  window.DEMOLAR = { morfem, merdiven, bulgular };
})();
