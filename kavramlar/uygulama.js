/* Kavram ağacı: veri/kavramlar.js'i okuyup D3 ile çizer. */
(function () {
  "use strict";
  const V = window.KAVRAM_VERISI;
  const KOK = V.kavramlar.find(k => !k.ust).id;
  const byId = new Map(V.kavramlar.map(k => [k.id, k]));
  const cocuklar = new Map();
  V.kavramlar.forEach(k => {
    if (!k.ust) return;
    if (!cocuklar.has(k.ust)) cocuklar.set(k.ust, []);
    cocuklar.get(k.ust).push(k.id);
  });
  const gerektiren = new Map(); // id -> bunu önkoşul sayanlar
  V.kavramlar.forEach(k => (k.onkosul || []).forEach(o => {
    if (!gerektiren.has(o)) gerektiren.set(o, []);
    gerektiren.get(o).push(k.id);
  }));

  // dal renkleri: kökün çocukları sabit sırayla
  const dallar = cocuklar.get(KOK) || [];
  const renkVar = ["--d1", "--d2", "--d3", "--d4", "--d5", "--d6", "--d7"];
  const css = getComputedStyle(document.documentElement);
  const dalRenk = new Map(dallar.map((d, i) => [d, css.getPropertyValue(renkVar[i % renkVar.length]).trim()]));
  function dalOf(id) {
    let k = byId.get(id);
    while (k && k.ust && k.ust !== KOK) k = byId.get(k.ust);
    return k && k.ust === KOK ? k.id : null;
  }
  function renk(id) { const d = dalOf(id); return d ? dalRenk.get(d) : "#f3f0ea"; }
  function atalar(id) { const a = []; let k = byId.get(id); while (k && k.ust) { a.unshift(k.ust); k = byId.get(k.ust); } return a; }

  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const url = u => u.startsWith("repo:") ? V.repo + u.slice(5) : u;
  const normal = s => String(s || "").toLocaleLowerCase("tr").replace(/[çğıöşüâî]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i" }[c])).replace(/[^a-z0-9#δ]+/g, " ").trim();
  const yeniMi = k => k.eklendi && (Date.now() - Date.parse(k.eklendi)) < 30 * 864e5;

  // ── hiyerarşi ──
  function agacVerisi(id) { return { id, children: (cocuklar.get(id) || []).map(agacVerisi) }; }
  const kok = d3.hierarchy(agacVerisi(KOK));
  kok.x0 = 0; kok.y0 = 0;
  kok.descendants().forEach(d => { if (d.depth >= 1 && d.children) { d._children = d.children; d.children = null; } });

  const svg = d3.select("#agac");
  const g = svg.append("g");
  const gOk = g.append("g");
  const gBag = g.append("g");
  const gDug = g.append("g");
  const zoom = d3.zoom().scaleExtent([0.25, 2.5]).on("zoom", e => g.attr("transform", e.transform));
  svg.call(zoom).on("dblclick.zoom", null);
  const tree = d3.tree().nodeSize([30, 250]).separation((a, b) => a.parent === b.parent ? 1 : 1.3);
  let secili = null;
  let ilkCizim = true;

  function guncelle(kaynak) {
    tree(kok);
    const dugumler = kok.descendants();
    const sure = ilkCizim ? 0 : 380;
    const tr = svg.transition().duration(sure);

    const d = gDug.selectAll("g.dugum").data(dugumler, x => x.data.id);
    const dg = d.enter().append("g")
      .attr("class", x => "dugum" + (x.depth === 0 ? " kok" : x.depth === 1 ? " dal" : ""))
      .attr("transform", `translate(${kaynak.y0},${kaynak.x0})`)
      .attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", x => byId.get(x.data.id).ad)
      .on("click", (e, x) => tikla(x))
      .on("keydown", (e, x) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tikla(x); } });
    dg.append("circle").attr("class", "halka").attr("r", 11);
    dg.append("circle").attr("class", "ic").attr("r", 1e-6);
    dg.append("text").attr("dy", "0.32em");
    dg.append("title");

    const hepsi = dg.merge(d);
    hepsi.classed("secili", x => x.data.id === secili);
    hepsi.select("title").text(x => byId.get(x.data.id).ozet);
    hepsi.select("text")
      .attr("x", x => (x.children || x._children) && x.depth === 0 ? -14 : 14)
      .attr("text-anchor", x => (x.children || x._children) && x.depth === 0 ? "end" : "start")
      .text(x => byId.get(x.data.id).ad + (x._children ? `  (${x._children.length})` : ""));
    hepsi.select("circle.ic")
      .attr("stroke", x => renk(x.data.id))
      .attr("fill", x => x._children ? renk(x.data.id) : "#111");
    hepsi.transition(tr).attr("transform", x => `translate(${x.y},${x.x})`)
      .select("circle.ic").attr("r", x => x.depth === 0 ? 9 : x.depth === 1 ? 7.5 : 6);
    d.exit().transition(tr).attr("transform", `translate(${kaynak.y},${kaynak.x})`).remove()
      .select("circle.ic").attr("r", 1e-6);

    const yolCiz = d3.linkHorizontal().x(p => p.y).y(p => p.x);
    const b = gBag.selectAll("path.baglanti").data(kok.links(), l => l.target.data.id);
    b.enter().insert("path").attr("class", "baglanti")
      .attr("d", () => { const o = { x: kaynak.x0, y: kaynak.y0 }; return yolCiz({ source: o, target: o }); })
      .merge(b).transition(tr).attr("d", yolCiz);
    b.exit().transition(tr).attr("d", () => { const o = { x: kaynak.x, y: kaynak.y }; return yolCiz({ source: o, target: o }); }).remove();

    dugumler.forEach(x => { x.x0 = x.x; x.y0 = x.y; });
    oklariCiz(sure);
    ilkCizim = false;
  }

  function oklariCiz(sure) {
    const konum = new Map(kok.descendants().map(x => [x.data.id, x]));
    const hedef = secili && konum.get(secili);
    const veri = hedef ? (byId.get(secili).onkosul || []).filter(o => konum.has(o)).map(o => ({ o, a: konum.get(o), b: hedef })) : [];
    const p = gOk.selectAll("path.onkosul-ok").data(veri, v => v.o + ">" + secili);
    p.enter().append("path").attr("class", "onkosul-ok").attr("opacity", 0)
      .merge(p).transition().delay(sure).duration(250).attr("opacity", 1)
      .attr("d", v => {
        const x1 = v.a.y, y1 = v.a.x, x2 = v.b.y, y2 = v.b.x;
        const bukum = Math.max(40, Math.abs(y2 - y1) * 0.35 + Math.abs(x2 - x1) * 0.1);
        return `M${x1},${y1} C${x1 - bukum},${(y1 + y2) / 2} ${x2 - bukum},${(y1 + y2) / 2} ${x2},${y2}`;
      });
    p.exit().remove();
  }

  function tikla(x) {
    const id = x.data.id;
    if (x.children) { if (secili === id) { x._children = x.children; x.children = null; } }
    else if (x._children) { x.children = x._children; x._children = null; }
    sec(id, { merkez: !!x.children });
  }

  function yoluAc(id) {
    const hedefYol = new Set([...atalar(id), id]);
    kok.descendants().forEach(x => {
      if (hedefYol.has(x.data.id) && x.data.id !== id && x._children) { x.children = x._children; x._children = null; }
    });
    // atalar kapalıysa descendants onları görmez: tekrar dene
    let degisti = true;
    while (degisti) {
      degisti = false;
      kok.descendants().forEach(x => {
        if (hedefYol.has(x.data.id) && x.data.id !== id && x._children) { x.children = x._children; x._children = null; degisti = true; }
      });
    }
  }

  function dugumBul(id) { return kok.descendants().find(x => x.data.id === id); }

  function ortala(id) {
    const x = dugumBul(id); if (!x) return;
    const el = svg.node(); const w = el.clientWidth, h = el.clientHeight;
    const dar = w < 600;
    const k = dar ? 0.8 : Math.max(0.6, Math.min(1.1, d3.zoomTransform(el).k));
    const hedefX = dar ? (x.children ? w * 0.08 : w * 0.3) : (x.children ? w * 0.28 : w * 0.45);
    svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity.translate(hedefX - x.y * k, h / 2 - x.x * k).scale(k));
  }

  function sigdir() {
    const el = svg.node(); const w = el.clientWidth, h = el.clientHeight;
    const bb = g.node().getBBox(); if (!bb.width) return;
    const k = Math.min(1.2, 0.9 * Math.min(w / (bb.width + 40), h / (bb.height + 40)));
    svg.transition().duration(500).call(zoom.transform,
      d3.zoomIdentity.translate(w / 2 - (bb.x + bb.width / 2) * k, h / 2 - (bb.y + bb.height / 2) * k).scale(k));
  }

  // ── seçim ve panel ──
  let tur = null; // {t, i}
  function sec(id, ops = {}) {
    if (!byId.has(id)) return;
    secili = id;
    yoluAc(id);
    const x = dugumBul(id);
    guncelle(x && x.parent ? x.parent : kok);
    if (ops.merkez !== false) ortala(id);
    if (tur && tur.t.adimlar[tur.i] !== id) {
      const j = tur.t.adimlar.indexOf(id);
      if (j >= 0) tur.i = j; else tur = null;
    }
    panelCiz(id);
    if (!btnAc.hidden) btnAc.textContent = "‹ Açıklama: " + byId.get(id).ad;
    if (location.hash !== "#/" + id) history.replaceState(null, "", "#/" + id);
    document.getElementById("ipucu").hidden = true;
  }

  const panelIc = document.getElementById("panel-ic");
  function cip(id) {
    const k = byId.get(id);
    return `<button class="cip" data-git="${esc(id)}"><i style="background:${renk(id)}"></i>${esc(k.ad)}</button>`;
  }

  function panelCiz(id) {
    const k = byId.get(id);
    const yol = atalar(id).map(a => `<button data-git="${esc(a)}">${esc(byId.get(a).ad)}</button>`).join(" › ");
    const dal = dalOf(id);
    let h = "";
    if (tur) {
      const n = tur.t.adimlar.length;
      h += `<div class="tur-bar"><b>${esc(tur.t.ad)}</b><span>${tur.i + 1} / ${n}</span><span class="bos"></span>
        <button class="dugme kucuk" data-tur="-1" ${tur.i === 0 ? "disabled" : ""}>‹ Önceki</button>
        ${tur.i < n - 1 ? `<button class="dugme kucuk vurgu" data-tur="1">Sonraki ›</button>` : `<button class="dugme kucuk vurgu" data-tur="bitir">Bitir ✓</button>`}</div>`;
    }
    if (yol) h += `<div class="yol">${yol}</div>`;
    h += `<h2>${esc(k.ad)}${yeniMi(k) ? '<span class="yeni-rozet">yeni</span>' : ""}</h2>`;
    if (k.en) h += `<p class="en">${esc(k.en)}</p>`;
    if (dal && dal !== id) h += `<button class="cip" data-git="${esc(dal)}"><i style="background:${renk(id)}"></i>${esc(byId.get(dal).ad)}</button>`;
    h += `<p class="ozet">${esc(k.ozet)}</p>`;
    if (k.benzetme) h += `<div class="kutu benzetme"><h3>💡 Gündelik benzetme</h3><p>${esc(k.benzetme)}</p></div>`;
    if (k.ornek) h += `<div class="kutu ornek"><h3>🔎 Örnek</h3><p>${esc(k.ornek)}</p></div>`;
    if (k.detay) h += `<details class="derin"><summary>Biraz daha derin</summary><p>${esc(k.detay)}</p></details>`;
    if (k.demo) {
      if (k.demo.tur === "iframe") {
        h += `<div class="demo-kutu"><div class="demo-ust"><span>🎮 İnteraktif demo</span>
          <span><button class="dugme kucuk" data-iframe="${esc(k.demo.src)}" data-yuk="${k.demo.yukseklik || 560}">Demoyu aç</button>
          <a class="dugme kucuk" href="${esc(k.demo.src)}" target="_blank" rel="noopener">Tam ekran ↗</a></span></div><div class="demo-govde-if"></div></div>`;
      } else {
        h += `<div class="demo-kutu"><div class="demo-ust"><span>🎮 İnteraktif demo</span></div><div class="demo-govde" data-demo="${esc(k.demo.ad)}"></div></div>`;
      }
    }
    if (k.gorsel) h += `<figure class="gorsel"><img src="${esc(k.gorsel.src)}" alt="${esc(k.gorsel.aciklama)}" loading="lazy"><figcaption>${esc(k.gorsel.aciklama)}</figcaption></figure>`;
    if (k.projede || (k.linkler && k.linkler.length)) {
      h += `<div class="kutu projede"><h3>📁 Projede nerede?</h3>${k.projede ? `<p>${esc(k.projede)}</p>` : ""}`;
      if (k.linkler && k.linkler.length) h += `<div class="linkler">${k.linkler.map(l => `<a href="${esc(url(l.url))}" target="_blank" rel="noopener">${esc(l.ad)} ↗</a>`).join("")}</div>`;
      h += `</div>`;
    }
    const onk = (k.onkosul || []).filter(o => byId.has(o));
    if (onk.length) h += `<div class="bolum-baslik">Önce bunları bil</div><div class="cipler">${onk.map(cip).join("")}</div>`;
    const alt = cocuklar.get(id) || [];
    if (alt.length) h += `<div class="bolum-baslik">Alt kavramlar</div><div class="cipler">${alt.map(cip).join("")}</div>`;
    const sonra = (gerektiren.get(id) || []).filter(x => !alt.includes(x));
    if (sonra.length) h += `<div class="bolum-baslik">Bunu bilince anlayabileceklerin</div><div class="cipler">${sonra.map(cip).join("")}</div>`;
    panelIc.innerHTML = h;
    document.getElementById("panel").scrollTop = 0;
    panelIc.querySelectorAll("[data-demo]").forEach(el => {
      const f = window.DEMOLAR && window.DEMOLAR[el.dataset.demo];
      if (f) f(el); else el.textContent = "Demo bulunamadı.";
    });
  }

  function karsilama() {
    const n = V.kavramlar.length;
    panelIc.innerHTML = `<div class="karsilama">
      <h2>Hoş geldin 👋</h2>
      <p>Bu site, <b>büyük dil modellerini sıkıştırmanın (kuantizasyon) Türkçeye etkisini</b> ölçen projemizdeki ${n} kavramı hiç bilmeyen birinin anlayacağı dille anlatıyor.</p>
      <p>Soldaki ağaçta her dal bir konu. Bir kavrama tıkla: ne demek olduğunu, gündelik bir benzetmesini, bir örneğini ve projede nerede geçtiğini burada görürsün. Bazı kavramlarda oynayabileceğin demolar var.</p>
      <p class="soluk">Nereden başlayacağını bilmiyorsan bir tur seç:</p>
      ${V.turlar.map((t, i) => `<button class="tur-kart" data-tur-bas="${i}"><b>${esc(t.ad)}</b><span>${esc(t.aciklama)} (${t.adimlar.length} adım)</span></button>`).join("")}
      <p class="soluk" style="margin-top:18px">İpucu: üstteki arama kutusuna <i>GPTQ</i>, <i>ek</i> ya da <i>perplexity</i> yazmayı dene.</p></div>`;
  }

  panelIc.addEventListener("click", e => {
    const git = e.target.closest("[data-git]");
    if (git) { sec(git.dataset.git); return; }
    const t = e.target.closest("[data-tur]");
    if (t) {
      if (t.dataset.tur === "bitir") { tur = null; panelCiz(secili); return; }
      tur.i += +t.dataset.tur; sec(tur.t.adimlar[tur.i]); return;
    }
    const tb = e.target.closest("[data-tur-bas]");
    if (tb) { turBaslat(+tb.dataset.turBas); return; }
    const ifr = e.target.closest("[data-iframe]");
    if (ifr) {
      const kutu = ifr.closest(".demo-kutu").querySelector(".demo-govde-if");
      kutu.innerHTML = `<iframe src="${esc(ifr.dataset.iframe)}" style="height:${+ifr.dataset.yuk}px" loading="lazy" title="Demo"></iframe>`;
      ifr.remove();
      return;
    }
    const img = e.target.closest(".gorsel img");
    if (img) {
      const b = document.createElement("div"); b.className = "buyut";
      b.innerHTML = `<img src="${img.src}" alt="${esc(img.alt)}">`;
      b.onclick = () => b.remove(); document.body.appendChild(b);
    }
  });

  // ── turlar ──
  const modal = document.getElementById("tur-modal");
  document.getElementById("tur-liste").innerHTML = V.turlar.map((t, i) =>
    `<button class="tur-kart" data-tur-bas="${i}"><b>${esc(t.ad)}</b><span>${esc(t.aciklama)} (${t.adimlar.length} adım)</span></button>`).join("");
  document.getElementById("btn-tur").onclick = () => { modal.hidden = false; };
  document.getElementById("tur-kapat").onclick = () => { modal.hidden = true; };
  modal.addEventListener("click", e => {
    if (e.target === modal) modal.hidden = true;
    const tb = e.target.closest("[data-tur-bas]");
    if (tb) { modal.hidden = true; turBaslat(+tb.dataset.turBas); }
  });
  function turBaslat(i) { tur = { t: V.turlar[i], i: 0 }; sec(tur.t.adimlar[0]); }

  // ── arama ──
  const ara = document.getElementById("arama");
  const sonuc = document.getElementById("arama-sonuc");
  const indeks = V.kavramlar.map(k => ({ k, ad: normal(k.ad), en: normal(k.en), es: (k.esanlam || []).map(normal), oz: normal(k.ozet + " " + (k.benzetme || "") + " " + (k.ornek || "")) }));
  let aktif = 0, liste = [];
  function aramaYap() {
    const q = normal(ara.value);
    if (!q) { sonuc.hidden = true; return; }
    liste = indeks.map(x => {
      let p = 0;
      if (x.ad.startsWith(q)) p = 100; else if (x.ad.includes(q)) p = 80;
      else if (x.es.some(e => e.startsWith(q))) p = 70; else if (x.es.some(e => e.includes(q))) p = 60;
      else if (x.en.includes(q)) p = 50; else if (x.oz.includes(q)) p = 20;
      return { k: x.k, p };
    }).filter(x => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 12).map(x => x.k);
    aktif = 0;
    sonuc.innerHTML = liste.length ? liste.map((k, i) => `<li role="option" data-i="${i}" aria-selected="${i === 0}"><div class="as-ad"><span style="color:${renk(k.id)}">●</span> ${esc(k.ad)}</div><div class="as-oz">${esc(k.ozet)}</div></li>`).join("")
      : `<li class="soluk">Bulunamadı. Bu kavramı sözlüğe eklemek ister misin?</li>`;
    sonuc.hidden = false;
  }
  function aramaSec(i) { const k = liste[i]; if (!k) return; sonuc.hidden = true; ara.value = ""; ara.blur(); sec(k.id); }
  ara.addEventListener("input", aramaYap);
  ara.addEventListener("keydown", e => {
    if (sonuc.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); aktif = Math.max(0, Math.min(liste.length - 1, aktif + (e.key === "ArrowDown" ? 1 : -1)));
      sonuc.querySelectorAll("li").forEach((li, i) => li.setAttribute("aria-selected", i === aktif));
    } else if (e.key === "Enter") { e.preventDefault(); aramaSec(aktif); }
    else if (e.key === "Escape") sonuc.hidden = true;
  });
  sonuc.addEventListener("mousedown", e => { const li = e.target.closest("li[data-i]"); if (li) { e.preventDefault(); aramaSec(+li.dataset.i); } });
  ara.addEventListener("blur", () => setTimeout(() => { sonuc.hidden = true; }, 100));
  document.addEventListener("keydown", e => {
    if (e.key === "/" && document.activeElement !== ara) { e.preventDefault(); ara.focus(); }
    if (e.key === "Escape") { modal.hidden = true; ayarKutu.hidden = true; }
  });

  // ── düğmeler ──
  let acik = false;
  const btnHepsi = document.getElementById("btn-hepsi");
  btnHepsi.onclick = () => {
    acik = !acik;
    kok.descendants().forEach(function ac(x) {
      if (acik && x._children) { x.children = x._children; x._children = null; }
      (x.children || []).forEach(ac);
    });
    if (!acik) kok.children.forEach(x => { if (x.children) { x._children = x.children; x.children = null; } });
    btnHepsi.textContent = acik ? "Dalları kapat" : "Hepsini aç";
    guncelle(kok);
    setTimeout(sigdir, 420);
  };
  document.getElementById("btn-ortala").onclick = sigdir;

  // ── lejant ──
  document.getElementById("lejant").innerHTML = dallar.map(d =>
    `<button data-dal="${esc(d)}"><i style="background:${dalRenk.get(d)}"></i>${esc(byId.get(d).ad)}</button>`).join("");
  document.getElementById("lejant").addEventListener("click", e => {
    const b = e.target.closest("[data-dal]"); if (!b) return;
    const x = dugumBul(b.dataset.dal);
    if (x && x._children) { x.children = x._children; x._children = null; }
    sec(b.dataset.dal, { merkez: true });
  });

  document.getElementById("alt-bilgi").textContent = `${V.kavramlar.length} kavram · son güncelleme ${V.guncelleme}`;

  // ── panel genişliği: sürükle, genişlet, gizle ──
  const ana = document.querySelector(".ana");
  const panelEl = document.getElementById("panel");
  const ayirici = document.getElementById("ayirici");
  const btnGenis = document.getElementById("btn-genis");
  const btnAc = document.getElementById("btn-panel-ac");
  const VARSAYILAN = 460, EN_AZ = 300;
  const enCok = () => Math.max(EN_AZ, window.innerWidth - 260);
  const genisEsik = () => Math.round(window.innerWidth * 0.62);
  let panelGen = +localStorage.getItem("kavram.panelGen") || VARSAYILAN;
  function genislikAyarla(px, kaydet = true) {
    panelGen = Math.round(Math.max(EN_AZ, Math.min(enCok(), px)));
    panelEl.style.width = panelGen + "px";
    ayirici.setAttribute("aria-valuenow", panelGen);
    const genis = panelGen >= genisEsik() - 10;
    btnGenis.textContent = genis ? "Daralt ⇥" : "⇤ Genişlet";
    btnGenis.title = genis ? "Paneli varsayılan genişliğe döndür" : "Paneli genişlet";
    if (kaydet) localStorage.setItem("kavram.panelGen", panelGen);
    panelIc.querySelectorAll("[data-demo='bulgular'], [data-demo='morfem']").forEach(el => {
      const f = window.DEMOLAR[el.dataset.demo]; el.innerHTML = ""; f(el);
    });
  }
  function panelKapali(k) {
    ana.classList.toggle("kapali", k);
    btnAc.hidden = !k;
    localStorage.setItem("kavram.panelKapali", k ? "1" : "");
    btnAc.textContent = "‹ Açıklama" + (secili ? ": " + byId.get(secili).ad : "");
    setTimeout(() => { if (secili) ortala(secili); }, 30);
  }
  let sur = null;
  ayirici.addEventListener("pointerdown", e => {
    sur = { x: e.clientX, w: panelGen }; ayirici.setPointerCapture(e.pointerId); ana.classList.add("suruklen");
  });
  ayirici.addEventListener("pointermove", e => { if (sur) genislikAyarla(sur.w + (sur.x - e.clientX), false); });
  const birak = () => { if (!sur) return; sur = null; ana.classList.remove("suruklen"); genislikAyarla(panelGen); if (secili) ortala(secili); };
  ayirici.addEventListener("pointerup", birak);
  ayirici.addEventListener("pointercancel", birak);
  ayirici.addEventListener("dblclick", () => genislikAyarla(VARSAYILAN));
  ayirici.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") { e.preventDefault(); genislikAyarla(panelGen + 40); }
    if (e.key === "ArrowRight") { e.preventDefault(); genislikAyarla(panelGen - 40); }
  });
  btnGenis.onclick = () => { genislikAyarla(panelGen >= genisEsik() - 10 ? VARSAYILAN : genisEsik()); if (secili) ortala(secili); };
  document.getElementById("btn-daralt").onclick = () => panelKapali(true);
  btnAc.onclick = () => panelKapali(false);
  window.addEventListener("resize", () => genislikAyarla(panelGen, false));
  genislikAyarla(panelGen, false);
  if (localStorage.getItem("kavram.panelKapali")) panelKapali(true);

  // ── yazı ayarları (yalnız açıklama paneli) ──
  const btnAyar = document.getElementById("btn-ayar");
  const ayarKutu = document.getElementById("ayar-kutu");
  const ayarFont = document.getElementById("ayar-font");
  const ayarBoyut = document.getElementById("ayar-boyut");
  const ayarDeger = document.getElementById("ayar-boyut-deger");
  function yaziUygula(font, boyut, kaydet = true) {
    boyut = Math.max(80, Math.min(160, +boyut || 100));
    if (![...ayarFont.options].some(o => o.value === font)) font = "";
    ayarFont.value = font; ayarBoyut.value = boyut; ayarDeger.textContent = "%" + boyut;
    if (font) panelIc.style.setProperty("--panel-font", font); else panelIc.style.removeProperty("--panel-font");
    panelIc.style.setProperty("--panel-olcek", boyut / 100);
    if (kaydet) localStorage.setItem("kavram.yazi", JSON.stringify({ font, boyut }));
  }
  btnAyar.onclick = e => {
    e.stopPropagation();
    ayarKutu.hidden = !ayarKutu.hidden;
    btnAyar.setAttribute("aria-expanded", !ayarKutu.hidden);
  };
  document.addEventListener("click", e => {
    if (!ayarKutu.hidden && !ayarKutu.contains(e.target) && e.target !== btnAyar) { ayarKutu.hidden = true; btnAyar.setAttribute("aria-expanded", false); }
  });
  ayarFont.onchange = () => yaziUygula(ayarFont.value, ayarBoyut.value);
  ayarBoyut.oninput = () => yaziUygula(ayarFont.value, ayarBoyut.value);
  document.getElementById("ayar-kucult").onclick = () => yaziUygula(ayarFont.value, +ayarBoyut.value - 10);
  document.getElementById("ayar-buyut").onclick = () => yaziUygula(ayarFont.value, +ayarBoyut.value + 10);
  document.getElementById("ayar-sifirla").onclick = () => yaziUygula("", 100);
  try { const y = JSON.parse(localStorage.getItem("kavram.yazi") || "{}"); yaziUygula(y.font || "", y.boyut || 100, false); }
  catch { yaziUygula("", 100, false); }

  // ── başlangıç ──
  guncelle(kok);
  const hashId = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  if (byId.has(hashId)) sec(hashId);
  else { karsilama(); requestAnimationFrame(sigdir); }
  window.addEventListener("hashchange", () => {
    const id = decodeURIComponent(location.hash.replace(/^#\/?/, ""));
    if (byId.has(id) && id !== secili) sec(id);
  });
  window.addEventListener("resize", () => { if (secili) ortala(secili); });
})();
