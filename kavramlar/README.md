# Kavram Ağacı

PTQ ve Türkçe morfoloji projesindeki ([ptq_morphology](https://github.com/aliieroglu/ptq_morphology)) kavramları hiç bilmeyen birine anlatan interaktif site.

Canlı adres (GitHub Pages açıkken): https://aliieroglu.github.io/ptq_sunum/kavramlar/

## Yapı

| Dosya | İçerik |
|---|---|
| `veri/kavramlar.js` | **Tek veri kaynağı.** Bütün kavramlar, ağaçtaki yerleri, açıklamaları ve öğrenme turları |
| `index.html`, `stil.css`, `uygulama.js` | Ağaç (D3), arama, kavram kartı, turlar |
| `demolar.js` | Kartlara gömülü küçük demolar: morfem/token ayrıştırma, çekim merdiveni, bulgular grafiği |
| `gorseller/` | ptq_morphology'deki sonuç grafiklerinin kopyaları |
| `araclar/terim_kontrol.mjs` | Sözlük doğrulama ve yeni terim tarayıcı |
| `lib/d3.min.js` | D3 v7 (internetsiz de çalışsın diye depoda) |

Üst klasördeki sunum ve demolar (`../index.html`, `../quip_hadamard_e8_interaktif.html`) ilgili kartlarda gömülü açılır.

## Yeni kavram eklemek

1. `veri/kavramlar.js` içindeki `kavramlar` listesine bir nesne ekle. Alanlar dosyanın başında açıklanıyor. En önemlileri: `id`, `ad`, `ust` (ağaçta hangi kavramın altında), `ozet`, `benzetme`, `ornek`, `onkosul`, `projede`. Yeni kavrama `eklendi: "YYYY-AA-GG"` yazarsan sitede 30 gün "yeni" rozetiyle görünür.
2. Doğrula ve eksik terimleri tara:

   ```
   node kavramlar/araclar/terim_kontrol.mjs ../ptq_morphology .
   ```

   Betik sözlüğü doğrular (olmayan üst kavram, önkoşul, demo dosyası...) ve iki repodaki düzyazıda geçip sözlükte olmayan kısaltma benzeri terimleri listeler. Gerçek bir kavramsa sözlüğe ekle, değilse `yoksay` listesine yaz.
3. Yerelde bakmak için repo kökünde `python3 -m http.server` çalıştırıp `http://localhost:8000/kavramlar/` adresini aç (ya da doğrudan `kavramlar/index.html` dosyasını tarayıcıda aç).

Bu repoya her push'ta GitHub Actions aynı doğrulamayı çalıştırır.

## Önbellek

GitHub Pages dosyaları tarayıcıda 10 dakika önbellekte tutar. `stil.css`, `uygulama.js`, `demolar.js` ya da `veri/kavramlar.js` değişince `index.html` içindeki `?v=...` değerlerini yükselt (ör. tarih + harf). Yoksa ziyaretçiler yeni HTML'i eski JS/CSS ile görür ve yeni düğmeler çalışmaz. `terim_kontrol.mjs` bu değerlerin son commit'teki dosyalarla güncel olup olmadığını kontrol etmez; değişiklik yapan kişi elle yükseltir.
