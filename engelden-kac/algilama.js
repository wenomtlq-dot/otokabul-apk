// Engelden Kaç — kameradaki kişileri bulma (kişi maskesi + vücut noktaları).
// Bu dosya hem arka işçide (isci.js) hem de gerekirse sayfanın kendisinde çalışır (aynı kod, aynı sonuç).
// Yaptığı iş: bir kare alır, kişi maskesini ve/veya vücut noktalarını çıkarır, maskeyi çizime hazır hale getirir
// (zamanla sabitleme, alfa eğrisi, ince yumuşak kenar, gölge) ve sonucu tek parça halinde geri verir.
import { ImageSegmenter, PoseLandmarker } from './vision_bundle.mjs';
import { MODELLER, indir } from './dosyalar.js';

const ISCIDE = typeof document === 'undefined';
// Alfa eğrisi (1.3): 0,28-0,58 arası yumuşak geçiş (1.2'de 0,40-0,70 idi; kollar/bacaklar silinmesin diye gevşetildi)
const ALFA_A = 0.28, ALFA_B = 0.58;
// Zamanla sabitleme (1.3, tek yönlü değil): güven artarken hızlı izle (beliren kol hemen görünsün),
// küçük düşüşlerde yavaş (titreme gitsin), büyük düşüşlerde yine hızlı (iz kalmasın).
const ART = 0.85, KUCUK_DUSUS = 0.5, BUYUK_DUSUS = 0.85, DUSUS_SINIR = 0.35;
const BUYUTME = 3;                 // maske bu kat büyütülerek yumuşatılır
const KENAR_BULANIK = 1.5;         // büyük tuvalde px (= 0,5 maske pikseli); büyütmenin kendi yumuşaklığıyla toplam ≈1 maske pikseli
const GOLGE_BULANIK = 3;

function tuval(w = 1, h = 1) {
  if (ISCIDE) return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

async function olustur(Sinif, fs, ayar, tampon) {
  for (const delegate of ['GPU', 'CPU']) {
    try {
      const g = await Sinif.createFromOptions(fs, { ...ayar, baseOptions: { modelAssetBuffer: new Uint8Array(tampon.slice(0)), delegate } });
      return { gorev: g, gpu: delegate === 'GPU' };
    } catch (e) {
      if (delegate === 'CPU') throw e;
    }
  }
  return null;
}

/** Tuval yumuşatma (ctx.filter) bu cihazda var mı ve hızlı mı? Açılışta bir kez kısa ölçülür. */
function filtreOlc(izin) {
  const sonuc = { var: false, hizli: false, msFiltre: 0, msDuz: 0 };
  if (!izin) return sonuc;
  try {
    const k = tuval(256, 144), kc = k.getContext('2d');
    kc.fillStyle = '#fff'; kc.beginPath(); kc.arc(128, 72, 50, 0, 6.3); kc.fill();
    const b = tuval(768, 432), bc = b.getContext('2d');
    if (!('filter' in bc)) return sonuc;
    bc.filter = 'blur(2px)';
    if (bc.filter !== 'blur(2px)') return sonuc;
    sonuc.var = true;
    const olc = (f) => {
      bc.filter = f;
      bc.drawImage(k, 0, 0, 768, 432);   // ısınma
      const t = performance.now();
      for (let i = 0; i < 4; i++) bc.drawImage(k, 0, 0, 768, 432);
      bc.getImageData(0, 0, 1, 1);        // işin gerçekten bitmesini bekle
      return (performance.now() - t) / 4;
    };
    sonuc.msDuz = olc('none'); sonuc.msFiltre = olc(`blur(${KENAR_BULANIK}px)`); bc.filter = 'none';
    // yumuşatma düz çizimden en çok ~3 ms fazla sürüyorsa kullanılır; yoksa ucuz yol (iki adımlı büyütme)
    sonuc.hizli = sonuc.msFiltre - sonuc.msDuz < 3;
  } catch (e) { /* yok sayılır */ }
  return sonuc;
}

export class Cekirdek {
  constructor() {
    this.seg = null; this.poz = null; this.gpu = { seg: false, poz: false };
    this.segT = 0; this.pozT = 0; this.model = 'kaliteli'; this.segBuf = {};
    this.segTuval = tuval(); this.segC = this.segTuval.getContext('2d');
    this.pozTuval = tuval(); this.pozC = this.pozTuval.getContext('2d');
    this.maskeT = tuval(); this.mc = this.maskeT.getContext('2d');
    this.buyukT = tuval(); this.bc = this.buyukT.getContext('2d');
    this.araT = tuval(); this.ac = this.araT.getContext('2d');
    this.golgeT = tuval(); this.gc = this.golgeT.getContext('2d');
    this.kararli = null; this.kRoi = null; this.kw = 0; this.kh = 0; this.resim = null;
    this.filtre = { var: false, hizli: false };
    this.hataSay = 0; this.kisi = 3;
  }

  /** a: { wasmUrl, loaderUrl, segBuf, pozBuf, model, kisi, filtre } */
  async kur(a) {
    const fs = { wasmLoaderPath: a.loaderUrl, wasmBinaryPath: a.wasmUrl };
    this._fs = fs; this._pozBuf = a.pozBuf; this.kok = a.kok || '';
    const model = MODELLER[a.model] ? a.model : 'kaliteli';
    this.segBuf[model] = a.segBuf;
    const s = await olustur(ImageSegmenter, fs, this._segAyar(), a.segBuf);
    this.seg = s.gorev; this.gpu.seg = s.gpu; this.model = model;
    this.kisi = a.kisi || 3;
    const p = await olustur(PoseLandmarker, fs, this._pozAyar(this.kisi), a.pozBuf);
    this.poz = p.gorev; this.gpu.poz = p.gpu;
    // fotoğraf için ayrı vücut noktası görevi: tek kare (izleme yok) + her kişi için ayrı siluet. Arka planda kurulur;
    // hazır olana kadar fotoğraf da normal görevle (siluetsiz) yapılır.
    this.pozFoto = null;
    this._fotoPozKur = olustur(PoseLandmarker, fs, { ...this._pozAyar(this.kisi), runningMode: 'IMAGE', outputSegmentationMasks: true }, a.pozBuf)
      .then((g) => { this.pozFoto = g.gorev; }).catch(() => { this.pozFoto = null; });
    this.filtre = filtreOlc(a.filtre !== false);
    return this.bilgi();
  }

  bilgi() { return { model: this.model, gpu: { ...this.gpu }, filtre: this.filtre.var && this.filtre.hizli, filtreMs: [this.filtre.msDuz, this.filtre.msFiltre] }; }

  _segAyar() { return { runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false }; }
  _pozAyar(n) {
    return { runningMode: 'VIDEO', numPoses: n, minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45, minTrackingConfidence: 0.45, outputSegmentationMasks: false };
  }

  /** Ekran kartı yolu çalışırken bozulursa (bazı telefonlarda olur) işlemciyle yeniden kurar. */
  _hata(tur) {
    this.hataSay++;
    if (this.hataSay < 4 || this._geciliyor) return;
    const gpu = tur === 'seg' ? this.gpu.seg : this.gpu.poz;
    if (!gpu) return;
    this._geciliyor = true;
    (async () => {
      try {
        if (tur === 'seg') {
          const g = await ImageSegmenter.createFromOptions(this._fs, { ...this._segAyar(), baseOptions: { modelAssetBuffer: new Uint8Array(this.segBuf[this.model].slice(0)), delegate: 'CPU' } });
          try { this.seg.close(); } catch (e) { /* zaten kapalı */ }
          this.seg = g; this.gpu.seg = false;
        } else {
          const g = await PoseLandmarker.createFromOptions(this._fs, { ...this._pozAyar(this.kisi), baseOptions: { modelAssetBuffer: new Uint8Array(this._pozBuf.slice(0)), delegate: 'CPU' } });
          try { this.poz.close(); } catch (e) { /* zaten kapalı */ }
          this.poz = g; this.gpu.poz = false;
        }
      } catch (e) { /* olmadı, eskisiyle devam */ }
      this.hataSay = 0; this._geciliyor = false;
    })();
  }

  /** Kişi maskesi modelini değiştirir (gerekirse dosyayı o an indirir). Eskisi yenisi hazır olunca kapanır. */
  async modelDegistir(model) {
    if (!MODELLER[model] || model === this.model || this._modelGeciyor) return false;
    this._modelGeciyor = true;
    try {
      const buf = this.segBuf[model] || (this.segBuf[model] = await indir(this.kok + MODELLER[model].yol));
      const s = await olustur(ImageSegmenter, this._fs, this._segAyar(), buf);
      const eski = this.seg;
      this.seg = s.gorev; this.gpu.seg = s.gpu; this.model = model;
      this.segT = 0; this.kararli = null;
      try { eski.close(); } catch (e) { /* zaten kapalı */ }
      return true;
    } finally { this._modelGeciyor = false; }
  }

  async kisiSayisi(n) {
    this.kisi = Math.max(1, Math.min(5, n));
    try { await this.poz.setOptions({ numPoses: this.kisi }); } catch (e) { /* eski ayar kalır */ }
    try { if (this.pozFoto) await this.pozFoto.setOptions({ numPoses: this.kisi }); } catch (e) { /* eski ayar kalır */ }
  }

  sifirla() { this.kararli = null; this.kRoi = null; }

  _ts(alan) { const t = Math.max(performance.now(), this[alan] + 1); this[alan] = t; return t; }

  /** Karenin (ya da ROI kırpıntısının) ham kişi maskesi: Float32Array (0..1), boyut {veri, w, h}. */
  _maske(kare, roi) {
    const kw = kare.width, kh = kare.height;
    const sx = roi ? roi[0] * kw : 0, sy = roi ? roi[1] * kh : 0;
    const sw = roi ? (roi[2] - roi[0]) * kw : kw, sh = roi ? (roi[3] - roi[1]) * kh : kh;
    const mw = 256, mh = Math.max(16, Math.round(256 * sh / sw));
    if (this.segTuval.width !== mw || this.segTuval.height !== mh) { this.segTuval.width = mw; this.segTuval.height = mh; }
    this.segC.drawImage(kare, sx, sy, sw, sh, 0, 0, mw, mh);
    let r;
    try { r = this.seg.segmentForVideo(this.segTuval, this._ts('segT')); } catch (e) { this._hata('seg'); throw e; }
    const maskeler = r.confidenceMasks || [];
    let veri = null, w = mw, h = mh;
    if (maskeler.length) {
      const m = maskeler[0], a = m.getAsFloat32Array();
      w = m.width || mw; h = m.height || mh;
      veri = new Float32Array(a.length);
      if (maskeler.length > 1) for (let i = 0; i < a.length; i++) veri[i] = 1 - a[i];   // çok sınıflı: kişi = 1 - arka plan
      else veri.set(a);
    }
    if (r.close) r.close();
    return veri ? { veri, w, h } : null;
  }

  /** ROI değişince eski sabitlenmiş maskeyi yeni kırpıntının koordinatlarına taşır (iz bırakmadan). */
  _tasi(w, h, roi) {
    const eski = this.kararli, er = this.kRoi || [0, 0, 1, 1], yr = roi || [0, 0, 1, 1];
    const ew = this.kw, eh = this.kh, yeni = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const ny = yr[1] + (y + 0.5) / h * (yr[3] - yr[1]);
      const oy = (ny - er[1]) / (er[3] - er[1]);
      if (oy < 0 || oy >= 1) continue;
      const sat = ((oy * eh) | 0) * ew;
      for (let x = 0; x < w; x++) {
        const nx = yr[0] + (x + 0.5) / w * (yr[2] - yr[0]);
        const ox = (nx - er[0]) / (er[2] - er[0]);
        if (ox < 0 || ox >= 1) continue;
        yeni[y * w + x] = eski[sat + ((ox * ew) | 0)];
      }
    }
    return yeni;
  }

  /** Ham maskeden çizime hazır alfa (büyütülmüş, ince yumuşak kenar) ve gölge üretir. */
  _alfa(m, roi, zamanli) {
    const { w, h } = m, n = w * h;
    let veri = m.veri;
    if (zamanli) {
      const ayniRoi = (a, b) => (!a && !b) || (a && b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3]);
      if (!this.kararli) this.kararli = Float32Array.from(veri);
      else if (this.kw !== w || this.kh !== h || !ayniRoi(this.kRoi, roi)) this.kararli = this._tasi(w, h, roi);
      this.kw = w; this.kh = h; this.kRoi = roi ? roi.slice() : null;
      const k = this.kararli;
      for (let i = 0; i < n; i++) {
        const f = veri[i] - k[i];
        k[i] += f * (f >= 0 ? ART : f > -DUSUS_SINIR ? KUCUK_DUSUS : BUYUK_DUSUS);
      }
      veri = k;
    }
    if (this.maskeT.width !== w || this.maskeT.height !== h) { this.maskeT.width = w; this.maskeT.height = h; }
    if (!this.resim || this.resim.width !== w || this.resim.height !== h) {
      this.resim = this.mc.createImageData(w, h);
      const d = this.resim.data;
      for (let i = 0; i < d.length; i += 4) { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; }
    }
    const d = this.resim.data, olc = 1 / (ALFA_B - ALFA_A);
    for (let i = 0; i < n; i++) {
      let a = (veri[i] - ALFA_A) * olc;
      a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
      d[i * 4 + 3] = (a * 255 + 0.5) | 0;
    }
    this.mc.putImageData(this.resim, 0, 0);
    // büyütme + ince kenar
    const bw = w * BUYUTME, bh = h * BUYUTME, bc = this.bc;
    if (this.buyukT.width !== bw || this.buyukT.height !== bh) { this.buyukT.width = bw; this.buyukT.height = bh; }
    bc.globalCompositeOperation = 'copy'; bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = 'high';
    if (this.filtre.var && this.filtre.hizli) {
      bc.filter = `blur(${KENAR_BULANIK}px)`; bc.drawImage(this.maskeT, 0, 0, bw, bh); bc.filter = 'none';
    } else {
      const aw = Math.round(w * 1.5), ah = Math.round(h * 1.5);
      if (this.araT.width !== aw || this.araT.height !== ah) { this.araT.width = aw; this.araT.height = ah; }
      this.ac.globalCompositeOperation = 'copy'; this.ac.imageSmoothingEnabled = true; this.ac.imageSmoothingQuality = 'high';
      this.ac.drawImage(this.maskeT, 0, 0, aw, ah);
      bc.drawImage(this.araT, 0, 0, bw, bh);
    }
    bc.globalCompositeOperation = 'source-over';
    // gölge: maske boyutunda, bulanık, siyah
    const gc = this.gc;
    if (this.golgeT.width !== w || this.golgeT.height !== h) { this.golgeT.width = w; this.golgeT.height = h; }
    gc.globalCompositeOperation = 'copy';
    if (this.filtre.var && this.filtre.hizli) gc.filter = `blur(${GOLGE_BULANIK}px)`;
    gc.drawImage(this.maskeT, 0, 0);
    gc.filter = 'none';
    gc.globalCompositeOperation = 'source-in'; gc.fillStyle = '#000'; gc.fillRect(0, 0, w, h);
    gc.globalCompositeOperation = 'source-over';
    return { alfa: this.buyukT, golge: this.golgeT };
  }

  /** Kaynaktaki kişilerin vücut noktaları: [[{x,y,v}*33], ...] (0..1 arası, tüm kareye göre).
   *  foto: tek kare görevi + her kişinin ayrı silueti (varsa). imza: her kişinin giysi rengi ve boyu (kimlik için).
   *  ek: { beklenen, serit } — bulunan kişi beklenenden azsa ikinci bakış: kare üç örtüşen dikey şeride bölünür, her şerit
   *  büyütülerek yeniden aranır (uzaktaki küçük çocuk, loş/ters ışıklı oda). Fotoğrafta üç şerit birden, canlıda sırayla biri. */
  _noktalar(kare, foto, imza, resim, ek) {
    const pw = Math.min(480, kare.width), ph = Math.max(16, Math.round(pw * kare.height / kare.width));
    if (this.pozTuval.width !== pw || this.pozTuval.height !== ph) { this.pozTuval.width = pw; this.pozTuval.height = ph; }
    this.pozC.drawImage(kare, 0, 0, pw, ph);
    let r, siluetler = null;
    const fotoGorev = foto && this.pozFoto;
    try { r = fotoGorev ? this.pozFoto.detect(this.pozTuval) : this.poz.detectForVideo(this.pozTuval, this._ts('pozT')); } catch (e) { this._hata('poz'); throw e; }
    const sonuc = (r.landmarks || []).map((l) => l.map((p) => ({ x: p.x, y: p.y, v: p.visibility == null ? 1 : p.visibility })));
    if (fotoGorev && r.segmentationMasks && r.segmentationMasks.length === sonuc.length) {
      siluetler = r.segmentationMasks.map((m) => kucult(m.getAsFloat32Array(), m.width, m.height, 192));
    }
    if (r.close) r.close();
    const kaynak = sonuc.map(() => 'tam');
    // ikinci bakış
    const beklenen = ek && ek.beklenen ? ek.beklenen : 0;
    this.ikinci = 0; this.bakilan = [];
    if (this.pozFoto && beklenen && sonuc.length < beklenen) {
      // Fotoğrafta: kayıp oyuncunun son görüldüğü yere dar pencere HER ZAMAN (süre bütçesi 0 olsa da), sonra üç şerit
      // süre kaldıkça (iş başından ek.sure ms'ye kadar). Canlıda sırayla bir şerit.
      // Hangi bölgelere bakıldığı geri verilir: sayfa "kare gerçekten arandı mı"yı buna göre bilir (aranmadıysa ceza yok).
      // dar pencere: her oyuncunun son görüldüğü yer; ilk bakışta orada zaten biri bulunduysa gerek yok
      const bulunanX = sonuc.map((l) => { const k = kutuL(l); return (k[0] + k[2]) / 2; });
      const dar = foto ? (ek.oncelik || []).filter((x) => !bulunanX.some((c) => Math.abs(c - x) < 0.07)).slice(0, 3)
        .map((x) => { const a = Math.max(0, Math.min(0.72, x - 0.14)); return [a, a + 0.28, 1]; }) : [];
      const liste = foto ? dar.concat(SERITLER.map((s) => [s[0], s[1], 0])) : [SERITLER[((ek.serit | 0) % 3 + 3) % 3].concat([0])];
      const bas = ek.bas || performance.now(), sure = ek.sure || 0;
      const yeni = [];
      let sonMs = 0;
      for (const [a, b, zorunlu] of liste) {
        if (foto && !zorunlu && sure && performance.now() - bas + sonMs * 1.1 > sure) break;   // süre bitti
        const t0 = performance.now();
        try { for (const y of this._serit(kare, a, b, foto)) yeni.push(y); this.bakilan.push([a, b]); } catch (e) { /* şerit olmadı */ }
        sonMs = performance.now() - t0;
      }
      this.ikinci = this.bakilan.length;
      // aynı kişi iki şeritte ya da ilk bakışta da bulunduysa bir kez sayılır
      yeni.sort((a, b) => b.puan - a.puan);
      const kutular = sonuc.map(kutuL);
      for (const y of yeni) {
        const k = kutuL(y.l);
        if (kutular.some((q) => ortusme(k, q) > 0.45)) continue;
        if (!gecerli(y.l)) continue;
        kutular.push(k); sonuc.push(y.l); kaynak.push('serit');
        if (siluetler) siluetler.push(y.sil);
        else if (foto && y.sil) siluetler = sonuc.map((_, i) => (i === sonuc.length - 1 ? y.sil : null));
      }
    }
    let imzalar = null;
    if (imza && sonuc.length) {
      try { const d = this.pozC.getImageData(0, 0, pw, ph).data; imzalar = sonuc.map((l) => imzaCikar(d, pw, ph, l, kare.width / kare.height)); } catch (e) { imzalar = null; }
    }
    // kayıt için küçük resim: aynı kareden baş + gövde (sayfaya geç gelen sonuçla canlı görüntü kaymasın)
    let resimler = null;
    if (resim && sonuc.length) resimler = sonuc.map((l) => this._kirp(l, pw, ph));
    return { noktalar: sonuc, siluetler, imzalar, resimler, kaynak };
  }

  /** Karenin bir dikey şeridini büyütüp vücut noktası arar; noktalar ve siluet tüm kareye çevrilir. */
  _serit(kare, x0, x1, siluet) {
    const kw = kare.width, kh = kare.height, sw = (x1 - x0) * kw;
    const cw = 480, ch = Math.max(16, Math.min(960, Math.round(cw * kh / sw)));
    if (!this.seritT) { this.seritT = tuval(); this.seritC = this.seritT.getContext('2d'); }
    if (this.seritT.width !== cw || this.seritT.height !== ch) { this.seritT.width = cw; this.seritT.height = ch; }
    this.seritC.drawImage(kare, x0 * kw, 0, sw, kh, 0, 0, cw, ch);
    const r = this.pozFoto.detect(this.seritT);
    const cik = [];
    (r.landmarks || []).forEach((l, j) => {
      const n = l.map((p) => ({ x: x0 + p.x * (x1 - x0), y: p.y, v: p.visibility == null ? 1 : p.visibility }));
      let sil = null;
      const m = siluet && r.segmentationMasks && r.segmentationMasks[j];
      if (m) {
        const a = m.getAsFloat32Array(), mw = m.width, mh = m.height;
        const gw = 192, gh = Math.max(1, Math.round(gw * kh / kw)), o = new Float32Array(gw * gh);
        const ga = Math.floor(x0 * gw), gb = Math.min(gw, Math.ceil(x1 * gw));
        for (let gy = 0; gy < gh; gy++) {
          const sy = Math.min(mh - 1, (((gy + 0.5) / gh) * mh) | 0);
          for (let gx = ga; gx < gb; gx++) {
            const u = ((gx + 0.5) / gw - x0) / (x1 - x0);
            if (u < 0 || u >= 1) continue;
            o[gy * gw + gx] = a[sy * mw + ((u * mw) | 0)];
          }
        }
        sil = { veri: o, w: gw, h: gh };
      }
      // kenara değen (şeritte yarım kalmış) kişi daha az güvenilir: puanı düşük, öbür şeritteki tam hali seçilir
      const k = kutuL(n), kenar = (k[0] - x0 < 0.01 && x0 > 0) || (x1 - k[2] < 0.01 && x1 < 1);
      let v = 0; for (const p of l) v += p.visibility == null ? 1 : p.visibility;
      cik.push({ l: n, sil, puan: v / l.length - (kenar ? 0.5 : 0) });
    });
    if (r.close) r.close();
    return cik;
  }

  _kirp(l, pw, ph) {
    try {
      const yuz = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => l[i].y), ust = Math.min(...yuz);
      const omuzX = (l[11].x + l[12].x) / 2, alt = Math.max(l[23].v > 0.4 ? l[23].y : 0, l[24].v > 0.4 ? l[24].y : 0) || Math.max(l[11].y, l[12].y) + 0.3;
      const hy = Math.max(0.12, (alt - ust) * 1.08) * ph, wx = hy * 0.8, cx = omuzX * pw, y0 = (ust - 0.05) * ph;
      if (!this.kirpT) { this.kirpT = new OffscreenCanvas(96, 120); this.kirpC = this.kirpT.getContext('2d'); }
      this.kirpC.fillStyle = '#0B1020'; this.kirpC.fillRect(0, 0, 96, 120);
      this.kirpC.drawImage(this.pozTuval, cx - wx / 2, y0, wx, hy, 0, 0, 96, 120);
      return this.kirpT.transferToImageBitmap ? this.kirpT.transferToImageBitmap() : null;
    } catch (e) { return null; }
  }

  /**
   * Bir iş: is = { kare, seg, poz, foto, roi }
   *  seg: kişi maskesi (canlı: ROI + zamanla sabitleme; foto: tüm kare, ham, sabitlemesiz)
   *  poz: vücut noktaları (her zaman tüm kare)
   * Dönen: { seg: { alfa, golge, ham, w, h, roi } | null, poz: [...] | null, segMs, pozMs, hata }
   */
  isle(is) {
    if (!is.bas) is.bas = performance.now();
    const s = { seg: null, poz: null, segMs: 0, pozMs: 0, hata: '' };
    const roi = is.foto ? null : is.roi || null;
    if (is.seg && this.seg) {
      const b = performance.now();
      try {
        const m = this._maske(is.kare, roi);
        s.segMs = performance.now() - b;
        if (m) {
          const a = this._alfa(m, roi, !is.foto);
          s.seg = { alfa: a.alfa, golge: a.golge, ham: m.veri, w: m.w, h: m.h, roi };
        }
      } catch (e) { s.hata = 'maske: ' + ((e && e.message) || e); }
    }
    if (is.poz && this.poz) {
      const b = performance.now();
      try {
        const n = this._noktalar(is.kare, !!is.foto, !!is.imza, !!is.resim && typeof OffscreenCanvas !== 'undefined', { beklenen: is.beklenen | 0, serit: is.serit | 0, sure: is.sure | 0, bas: is.bas, oncelik: is.oncelik || [] });
        s.poz = n.noktalar; s.siluetler = n.siluetler; s.imzalar = n.imzalar; s.resimler = n.resimler; s.kaynak = n.kaynak; s.ikinci = this.ikinci; s.bakilan = this.bakilan;
      } catch (e) { s.hata += ' poz: ' + ((e && e.message) || e); }
      s.pozMs = performance.now() - b;
    }
    s.model = this.model; s.gpu = { ...this.gpu };
    return s;
  }
}

const SERITLER = [[0, 0.45], [0.275, 0.725], [0.55, 1]];
/** Görünür noktaların kutusu [x0, y0, x1, y1] (0..1). */
function kutuL(l) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, n = 0;
  for (const p of l) { if (p.v < 0.5) continue; n++; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  if (!n) for (const p of l) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return [x0, y0, x1, y1];
}
/** İki kutunun örtüşmesi: kesişim / küçük kutunun alanı. */
function ortusme(a, b) {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  const aa = Math.max(1e-6, (a[2] - a[0]) * (a[3] - a[1])), bb = Math.max(1e-6, (b[2] - b[0]) * (b[3] - b[1]));
  return (w * h) / Math.min(aa, bb);
}
/** İkinci bakışta bulunan kişi gerçek mi: yüz ve omuzlar net görünmeli (vazo, perde gölgesi gibi yanlışları eler). */
function gecerli(l) {
  const v = (i) => l[i].v;
  const yuz = (v(0) + Math.max(v(2), v(5))) / 2, omuz = (v(11) + v(12)) / 2;
  if (yuz < 0.7 || omuz < 0.6) return false;
  // yerde duran (ya da oturan) kişinin en alt görünen noktası ufkun epey altındadır; masadaki vazo, raftaki süs değil
  let alt = 0; for (const p of l) if (p.v > 0.5 && p.y > alt) alt = p.y;
  if (alt < 0.55 || Math.max(v(23), v(24)) < 0.5) return false;
  // omuz genişliği ile baş boyu makul oranda olmalı (çok yassı/uzun "kişi" değil)
  const ow = Math.abs(l[11].x - l[12].x), kh = Math.abs((l[11].y + l[12].y) / 2 - l[0].y);
  return ow > 0.004 && kh > 0.004 && kh / ow < 4 && ow / kh < 6;
}
/** Float32 maskeyi en çok gw genişliğe küçültür (en yakın komşu): fotoğraf siluetleri küçük taşınsın. */
function kucult(a, w, h, gw) {
  if (w <= gw) return { veri: Float32Array.from(a), w, h };
  const nw = gw, nh = Math.max(1, Math.round(h * gw / w)), o = new Float32Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const sy = ((y + 0.5) * h / nh) | 0;
    for (let x = 0; x < nw; x++) o[y * nw + x] = a[sy * w + (((x + 0.5) * w / nw) | 0)];
  }
  return { veri: o, w: nw, h: nh };
}
/** Kimlik imzası: gövde (omuz-kalça dörtgeni) ve bacak (kalça-diz-bilek) renk dağılımı + boy.
 *  Renk: 12 ton dilimi (doygunlukla ağırlıklı) + 4 renksiz dilim (siyah / koyu / açık / beyaz) → ışığa dayanıklı. */
function renkKutusu(d, pw, ph, noktalar) {
  const h = new Float32Array(16);
  let top = 0;
  for (const [x, y] of noktalar) {
    const px = Math.round(x * pw), py = Math.round(y * ph);
    if (px < 0 || py < 0 || px >= pw || py >= ph) continue;
    const i = (py * pw + px) * 4, r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), v = mx, sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.22 || v < 0.16) { h[12 + Math.min(3, (v * 4) | 0)] += 1; top += 1; continue; }
    let hue;
    if (mx === r) hue = ((g - b) / (mx - mn)) % 6; else if (mx === g) hue = (b - r) / (mx - mn) + 2; else hue = (r - g) / (mx - mn) + 4;
    hue = (hue < 0 ? hue + 6 : hue) / 6;
    const w = 0.5 + 0.5 * sat;
    h[Math.min(11, (hue * 12) | 0)] += w; top += w;
  }
  if (top < 6) return null;
  for (let i = 0; i < 16; i++) h[i] /= top;
  return Array.from(h);
}
function imzaCikar(d, pw, ph, l, oran = pw / ph) {
  const vis = (i) => l[i].v > 0.4;
  let govde = null, bacak = null;
  if (vis(11) && vis(12) && (vis(23) || vis(24))) {
    const a = l[11], b = l[12], c = vis(24) ? l[24] : l[23], e = vis(23) ? l[23] : l[24], nokta = [];
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) {
      const s = 0.1 + i * 0.1, t = 0.1 + j * 0.1;
      const ux = a.x + (b.x - a.x) * s, uy = a.y + (b.y - a.y) * s, dx = e.x + (c.x - e.x) * s, dy = e.y + (c.y - e.y) * s;
      nokta.push([ux + (dx - ux) * t, uy + (dy - uy) * t]);
    }
    govde = renkKutusu(d, pw, ph, nokta);
  }
  const bn = [];
  for (const [k, d2, bi] of [[23, 25, 27], [24, 26, 28]]) {
    if (!vis(k) || !vis(d2)) continue;
    const yollar = [[l[k], l[d2]]]; if (vis(bi)) yollar.push([l[d2], l[bi]]);
    for (const [p, q] of yollar) for (let i = 1; i < 8; i++) { const t = i / 8; bn.push([p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]); }
  }
  if (bn.length) bacak = renkKutusu(d, pw, ph, bn);
  // boy: baştan (yüz noktaları) ayak bileğine; bilek görünmüyorsa kalçaya kadar ve "tam" değil
  const bas = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => l[i].y));
  // ayak gerçekten görünüyor mu: bilekler net ve karenin alt kenarına yapışık değil (alttan kesik kişide model ayağı tahmin eder)
  const ayakV = [27, 28].filter((i) => l[i].v > 0.65 && l[i].y < 0.985);
  const tam = ayakV.length > 0;
  const alt = tam ? Math.max(...ayakV.map((i) => l[i].y)) : Math.max(l[23].y, l[24].y);
  const omuz = vis(11) && vis(12) ? Math.hypot((l[11].x - l[12].x) * oran, l[11].y - l[12].y) : 0;
  // gerçek boy ölçüsü (uzaklıktan bağımsız): yerde duran kişinin ekrandaki boyu, ayağının ufuk çizgisine uzaklığına oranla
  // (uzaktaki kişi hem küçük hem ufka yakın görünür). Ufuk kabaca karenin %45'inde. Baba ~1,8, 4 yaşında çocuk ~1,1 çıkar.
  const UFUK = 0.45, boyH = Math.max(0, alt - bas + 0.03);
  const zemin = alt - UFUK;
  const olcek = tam && zemin > 0.06 ? boyH / zemin : 0;
  // oturan/eğilen kişide boy kısalır ama omuz genişliği değişmez: ayakların yere değdiği yere göre omuz genişliği
  const omuzOlcek = tam && zemin > 0.06 && omuz ? omuz / zemin : 0;
  // dik duruyor mu (boy ölçüsü yalnızca o zaman güvenilir)
  let ayakta = false;
  if (tam && vis(11) && vis(12) && (vis(23) || vis(24)) && (vis(25) || vis(26))) {
    const oy = (l[11].y + l[12].y) / 2, ky = vis(23) && vis(24) ? (l[23].y + l[24].y) / 2 : vis(23) ? l[23].y : l[24].y;
    const dy = vis(25) && vis(26) ? (l[25].y + l[26].y) / 2 : vis(25) ? l[25].y : l[26].y, gv = ky - oy;
    // gövde dik mi (öne eğilen kişide omuz kalçanın önüne düşer): gövde çizgisinin dikeyle açısı küçük olmalı
    const ox = (l[11].x + l[12].x) / 2, kx = vis(23) && vis(24) ? (l[23].x + l[24].x) / 2 : vis(23) ? l[23].x : l[24].x;
    const gl = Math.hypot((kx - ox) * oran, gv);
    // dizler düz mü (çömelen, dizlerine eğilen kişide boy kısalır)
    const diz = (k, d, b) => {
      if (!vis(k) || !vis(d) || !vis(b)) return true;
      const ax = (l[k].x - l[d].x) * oran, ay = l[k].y - l[d].y, bx = (l[b].x - l[d].x) * oran, by = l[b].y - l[d].y;
      const c = (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by) || 1);
      return c < -0.9;   // açı > ~155°
    };
    ayakta = gv > 0.02 && gv / gl > 0.88 && dy - ky > 0.6 * gv && alt - dy > 0.5 * gv && diz(23, 25, 27) && diz(24, 26, 28);
  }
  // baş / omuz oranı da uzaklıktan bağımsızdır: çocuklarda baş omuza göre büyüktür
  const kulak = vis(7) && vis(8) ? Math.hypot((l[7].x - l[8].x) * oran, l[7].y - l[8].y) : 0;
  const basOran = kulak && omuz ? kulak / omuz : 0;
  return { govde, bacak, boy: boyH, tam, omuz, olcek, omuzOlcek, ayakta, basOran, alt };
}
