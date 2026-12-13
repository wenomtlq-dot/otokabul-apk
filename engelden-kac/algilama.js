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
    this.kisi = Math.max(1, Math.min(3, n));
    try { await this.poz.setOptions({ numPoses: this.kisi }); } catch (e) { /* eski ayar kalır */ }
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

  /** Kaynaktaki kişilerin vücut noktaları: [[{x,y,v}*33], ...] (0..1 arası, tüm kareye göre). */
  _noktalar(kare) {
    const pw = Math.min(480, kare.width), ph = Math.max(16, Math.round(pw * kare.height / kare.width));
    if (this.pozTuval.width !== pw || this.pozTuval.height !== ph) { this.pozTuval.width = pw; this.pozTuval.height = ph; }
    this.pozC.drawImage(kare, 0, 0, pw, ph);
    let r;
    try { r = this.poz.detectForVideo(this.pozTuval, this._ts('pozT')); } catch (e) { this._hata('poz'); throw e; }
    const sonuc = (r.landmarks || []).map((l) => l.map((p) => ({ x: p.x, y: p.y, v: p.visibility == null ? 1 : p.visibility })));
    if (r.close) r.close();
    return sonuc;
  }

  /**
   * Bir iş: is = { kare, seg, poz, foto, roi }
   *  seg: kişi maskesi (canlı: ROI + zamanla sabitleme; foto: tüm kare, ham, sabitlemesiz)
   *  poz: vücut noktaları (her zaman tüm kare)
   * Dönen: { seg: { alfa, golge, ham, w, h, roi } | null, poz: [...] | null, segMs, pozMs, hata }
   */
  isle(is) {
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
      try { s.poz = this._noktalar(is.kare); } catch (e) { s.hata += ' poz: ' + ((e && e.message) || e); }
      s.pozMs = performance.now() - b;
    }
    s.model = this.model; s.gpu = { ...this.gpu };
    return s;
  }
}
