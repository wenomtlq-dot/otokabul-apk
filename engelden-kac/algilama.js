// Engelden Kaç — kameradaki kişileri bulma (kişi maskesi + vücut noktaları).
import { ImageSegmenter, PoseLandmarker } from './vision_bundle.mjs';

const PARCALAR = [
  { ad: 'wasm', yol: 'wasm/vision_wasm_internal.wasm', boy: 14754812 },
  { ad: 'poz', yol: 'models/pose_landmarker_lite.task', boy: 5777746 },
];
// Kişi maskesi için iki model: "kaliteli" (çok sınıflı, kenarlar daha temiz) ve "hizli" (yatay, hafif).
// kaliteli modelde 0. maske arka plandır: kişi = 1 - arka plan.
export const MODELLER = {
  kaliteli: { yol: 'models/selfie_multiclass_256x256.tflite', boy: 16371837, arkaIndeks: 0 },
  hizli: { yol: 'models/selfie_segmenter_landscape.tflite', boy: 250177, kisiIndeks: 0 },
};

async function indir(yol, ilerle) {
  const r = await fetch(yol);
  if (!r.ok) throw new Error(`${yol} indirilemedi (${r.status})`);
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); ilerle(b.byteLength); return b; }
  const okuyucu = r.body.getReader(), parcalar = [];
  let n = 0;
  for (;;) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    parcalar.push(value); n += value.byteLength; ilerle(n);
  }
  const tum = new Uint8Array(n);
  let o = 0;
  for (const p of parcalar) { tum.set(p, o); o += p.byteLength; }
  return tum.buffer;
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

export class Algilayici {
  constructor() {
    this.seg = null; this.poz = null; this.gpu = { seg: false, poz: false };
    this.segT = 0; this.pozT = 0; this.kisiIndeks = 0;
    this.segTuval = document.createElement('canvas');
    this.segC = this.segTuval.getContext('2d', { willReadFrequently: false });
    this.pozTuval = document.createElement('canvas');
    this.pozC = this.pozTuval.getContext('2d');
    this.maskeTampon = null; this.mw = 0; this.mh = 0;
    this.pozSure = 30; this.segSure = 10; this.sonSegSure = 0;
    this.model = 'kaliteli'; this.segBuf = {};
  }

  /** ilerle(oran 0..1, adim) */
  async yukle(ilerle, model = 'kaliteli') {
    if (!MODELLER[model]) model = 'kaliteli';
    const liste = [...PARCALAR, { ad: 'seg', yol: MODELLER[model].yol, boy: MODELLER[model].boy }];
    const toplam = liste.reduce((a, p) => a + p.boy, 0);
    const inen = {};
    const bildir = () => ilerle(0.85 * Object.values(inen).reduce((a, b) => a + b, 0) / toplam, 'indir');
    const [wasm, poz, seg] = await Promise.all(liste.map((p) => indir(p.yol, (n) => { inen[p.ad] = Math.min(n, p.boy); bildir(); })));
    ilerle(0.86, 'kur');
    const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    const fs = { wasmLoaderPath: new URL('wasm/vision_wasm_internal.js', location.href).href, wasmBinaryPath: wasmUrl };
    this._fs = fs; this._segBuf = seg; this._pozBuf = poz; this.segBuf[model] = seg;
    const s = await olustur(ImageSegmenter, fs, this._segAyar(), seg);
    this.seg = s.gorev; this.gpu.seg = s.gpu; this.model = model;
    ilerle(0.93, 'kur');
    const p = await olustur(PoseLandmarker, fs, this._pozAyar(3), poz);
    this.poz = p.gorev; this.gpu.poz = p.gpu;
    ilerle(1, 'kur');
  }

  _segAyar() { return { runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false }; }
  _pozAyar(n) {
    return { runningMode: 'VIDEO', numPoses: n, minPoseDetectionConfidence: 0.45, minPosePresenceConfidence: 0.45, minTrackingConfidence: 0.45, outputSegmentationMasks: false };
  }

  /** Ekran kartı yolu çalışırken bozulursa (bazı telefonlarda olur) işlemciyle yeniden kurar. */
  _hata(tur) {
    this.hataSay = (this.hataSay || 0) + 1;
    if (this.hataSay < 4 || this._geciliyor) return;
    const gpu = tur === 'seg' ? this.gpu.seg : this.gpu.poz;
    if (!gpu) return;
    this._geciliyor = true;
    (async () => {
      try {
        if (tur === 'seg') {
          const g = await ImageSegmenter.createFromOptions(this._fs, { ...this._segAyar(), baseOptions: { modelAssetBuffer: new Uint8Array(this._segBuf.slice(0)), delegate: 'CPU' } });
          try { this.seg.close(); } catch (e) { /* zaten kapalı */ }
          this.seg = g; this.gpu.seg = false;
        } else {
          const g = await PoseLandmarker.createFromOptions(this._fs, { ...this._pozAyar(this.kisi || 3), baseOptions: { modelAssetBuffer: new Uint8Array(this._pozBuf.slice(0)), delegate: 'CPU' } });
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
      const buf = this.segBuf[model] || (this.segBuf[model] = await indir(MODELLER[model].yol, () => {}));
      const s = await olustur(ImageSegmenter, this._fs, this._segAyar(), buf);
      const eski = this.seg;
      this.seg = s.gorev; this.gpu.seg = s.gpu; this.model = model; this._segBuf = buf;
      this.segT = 0; this.segSure = 10;
      try { eski.close(); } catch (e) { /* zaten kapalı */ }
      return true;
    } finally { this._modelGeciyor = false; }
  }

  async kisiSayisi(n) {
    this.kisi = Math.max(1, Math.min(3, n));
    try { await this.poz.setOptions({ numPoses: Math.max(1, Math.min(3, n)) }); } catch (e) { /* eski ayar kalır */ }
  }

  _ts(alan) { const t = Math.max(performance.now(), this[alan] + 1); this[alan] = t; return t; }

  /** Kaynağın kişi maskesi: Float32Array (0..1), boyut this.mw x this.mh. */
  maske(kaynak, vw, vh) {
    if (!this.seg) return null;
    const mw = 256, mh = Math.max(16, Math.round(256 * vh / vw));
    if (this.segTuval.width !== mw || this.segTuval.height !== mh) { this.segTuval.width = mw; this.segTuval.height = mh; }
    this.segC.drawImage(kaynak, 0, 0, mw, mh);
    const b = performance.now();
    let r;
    try { r = this.seg.segmentForVideo(this.segTuval, this._ts('segT')); } catch (e) { this._hata('seg'); throw e; }
    const maskeler = r.confidenceMasks || [];
    let veri = null;
    if (maskeler.length > 1) {
      // çok sınıflı: kişi = 1 - arka plan
      const m = maskeler[0], a = m.getAsFloat32Array();
      if (!this.maskeTampon || this.maskeTampon.length !== a.length) this.maskeTampon = new Float32Array(a.length);
      const t = this.maskeTampon;
      for (let i = 0; i < a.length; i++) t[i] = 1 - a[i];
      veri = t; this.mw = m.width || mw; this.mh = m.height || mh;
    } else if (maskeler.length === 1) {
      const m = maskeler[0], a = m.getAsFloat32Array();
      if (!this.maskeTampon || this.maskeTampon.length !== a.length) this.maskeTampon = new Float32Array(a.length);
      this.maskeTampon.set(a);
      veri = this.maskeTampon; this.mw = m.width || mw; this.mh = m.height || mh;
    }
    if (r.close) r.close();
    this.sonSegSure = performance.now() - b;
    this.segSure = this.segSure * 0.8 + this.sonSegSure * 0.2;
    return veri;
  }

  /** Kaynaktaki kişilerin vücut noktaları: [[{x,y,v}*33], ...] (0..1 arası). */
  noktalar(kaynak, vw, vh) {
    if (!this.poz) return [];
    const pw = 480, ph = Math.max(16, Math.round(480 * vh / vw));
    if (this.pozTuval.width !== pw || this.pozTuval.height !== ph) { this.pozTuval.width = pw; this.pozTuval.height = ph; }
    this.pozC.drawImage(kaynak, 0, 0, pw, ph);
    const b = performance.now();
    let r;
    try { r = this.poz.detectForVideo(this.pozTuval, this._ts('pozT')); } catch (e) { this._hata('poz'); throw e; }
    const sonuc = (r.landmarks || []).map((l) => l.map((p) => ({ x: p.x, y: p.y, v: p.visibility == null ? 1 : p.visibility })));
    if (r.close) r.close();
    this.pozSure = this.pozSure * 0.8 + (performance.now() - b) * 0.2;
    return sonuc;
  }
}
