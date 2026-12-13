// Engelden Kaç — kovalamaca müziği. Dosya yok: her nota telefonda o an üretilir.
// Turlar hızlandıkça tempo artar (100 → 184 vuruş/dk) ve yeni çalgılar eklenir.
import { Ses } from './ses.js';

const ILERI = 0.12;       // kaç saniye ileriye nota yazılır
const ARALIK = 25;        // zamanlayıcı (ms)
// tempo tur süresine bağlı: T=4,0 sn'de 100, T=0,8 sn'de 184 vuruş/dk (3 sn ≈ 126, 1 sn ≈ 179)
const BPM_MIN = 100, BPM_MAX = 184, T_YAVAS = 4000, T_HIZLI = 800;
const hizOrani = (T) => Math.max(0, Math.min(1, (T_YAVAS - T) / (T_YAVAS - T_HIZLI)));

// Kendi dört ölçülük döngümüz (minör): i - VI - iv - v. Sayılar kök notaya göre yarım ton.
const AKOR = [[0, 3, 7, 12], [-4, 0, 3, 8], [5, 8, 12, 17], [7, 10, 14, 19]];
// bas: 16'lık adımlar; null = sus. Değer akor köküne eklenir.
const BAS = [0, null, 0, 12, null, 0, 7, null, 0, null, 0, 12, null, 7, 0, 10];
// arpej: akor içindeki sıra (0-3)
const ARP = [0, 2, 1, 3, 2, 1, 0, 2, 3, 1, 2, 0, 1, 3, 2, 1];
// bölüme göre küçük farklar: kök nota (MIDI) ve üst çalgının dalga biçimi
const RENK = {
  sahil: [45, 'triangle'], yaris: [43, 'sawtooth'], uzay: [47, 'sine'], dinozor: [40, 'square'],
  korsan: [38, 'sawtooth'], orman: [42, 'triangle'], denizalti: [41, 'sine'], kis: [44, 'triangle'],
  ciftlik: [46, 'square'], santiye: [39, 'sawtooth'], oyuncak: [48, 'triangle'], lunapark: [44, 'square'],
};
const frek = (m) => 440 * Math.pow(2, (m - 69) / 12);

let calisiyor = false, duruk = false, mod = 'nabiz', bpm = BPM_MIN, hizO = 0;
let adim = 0, sonraki = 0, zaman = 0, kok = 45, dalga = 'triangle';
let ana = null, b = null;
const kayit = [];          // test ve hata ayıklama için: her ölçünün başında ne çalındığı
let olaySay = 0, hataSay = 0, sonHata = '';

function zarf(g, t, tepe, bitis, bas = 0.004) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(tepe, t + bas);
  g.gain.exponentialRampToValueAtTime(0.0001, t + bitis);
}
function davul(t, ses) {
  const { ac } = b, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  zarf(g, t, ses, 0.3); o.connect(g); g.connect(ana); o.start(t); o.stop(t + 0.32);
}
function gurultu(t, sure, ses, tip, f, q = 0.7) {
  const { ac } = b, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b.gurultu; fl.type = tip; fl.frequency.value = f; fl.Q.value = q;
  zarf(g, t, ses, sure, 0.002); s.connect(fl); fl.connect(g); g.connect(ana);
  s.start(t, Math.random() * 1.5); s.stop(t + sure + 0.02);
}
function trampet(t, ses) {
  gurultu(t, 0.17, ses, 'highpass', 1300);
  const { ac } = b, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  zarf(g, t, ses * 0.6, 0.09); o.connect(g); g.connect(ana); o.start(t); o.stop(t + 0.1);
}
function zil(t, ses) { gurultu(t, 0.045, ses, 'highpass', 7600); }
function bas(t, m, sure, ses) {
  const { ac } = b, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
  o.type = 'sawtooth'; o.frequency.value = frek(m);
  fl.type = 'lowpass'; fl.Q.value = 4; fl.frequency.setValueAtTime(1100, t); fl.frequency.exponentialRampToValueAtTime(260, t + sure);
  zarf(g, t, ses, sure, 0.006); o.connect(fl); fl.connect(g); g.connect(ana); o.start(t); o.stop(t + sure + 0.02);
}
function tel(t, m, ses) {
  const { ac } = b, o = ac.createOscillator(), fl = ac.createBiquadFilter(), g = ac.createGain();
  o.type = dalga; o.frequency.value = frek(m);
  fl.type = 'lowpass'; fl.frequency.setValueAtTime(3600, t); fl.frequency.exponentialRampToValueAtTime(700, t + 0.16);
  zarf(g, t, ses, 0.18, 0.003); o.connect(fl); fl.connect(g); g.connect(ana); o.start(t); o.stop(t + 0.2);
}
function yukselen(t, sure) {
  const { ac } = b, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b.gurultu; s.loop = true; fl.type = 'bandpass'; fl.Q.value = 2;
  fl.frequency.setValueAtTime(400, t); fl.frequency.exponentialRampToValueAtTime(5200, t + sure);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + sure * 0.95); g.gain.linearRampToValueAtTime(0.0001, t + sure + 0.02);
  s.connect(fl); fl.connect(g); g.connect(ana); s.start(t); s.stop(t + sure + 0.05);
}

/** Hangi çalgılar çalıyor (hız oranına göre). */
function katmanlar() {
  if (mod === 'nabiz') return ['nabiz'];
  const k = ['davul', 'bas', hizO >= 0.75 ? 'zil16' : hizO >= 0.25 ? 'zil8' : 'zil-seyrek'];
  if (hizO >= 0.25) k.push('trampet');
  if (hizO >= 0.5) k.push(hizO >= 0.75 ? 'arpej-ust' : 'arpej');
  if (hizO >= 0.75) k.push('dolgu');
  return k;
}

function adimCal(n, t) {
  const a = n % 16, olcu = Math.floor(n / 16), akor = AKOR[olcu % 4];
  const adimSure = 60 / bpm / 4;
  if (a === 0) {
    kayit.push({ olcu, zaman: +t.toFixed(3), bpm: Math.round(bpm), hiz: +hizO.toFixed(2), katman: katmanlar().join(',') });
    if (kayit.length > 300) kayit.shift();
  }
  if (!Ses.acik) return;
  if (mod === 'nabiz') {
    // geri sayımda yumuşak nabız: dörtlükte hafif davul, ölçü başında bas
    if (a % 4 === 0) { davul(t, 0.32); olaySay++; }
    if (a === 0) { bas(t, kok + akor[0], adimSure * 6, 0.12); olaySay++; }
    return;
  }
  if (a % 4 === 0) { davul(t, 0.7); olaySay++; }
  const bn = BAS[a];
  if (bn != null) { bas(t, kok + akor[0] + bn, adimSure * 1.7, 0.2); olaySay++; }
  if (hizO >= 0.75) { zil(t, a % 2 ? 0.05 : 0.09); olaySay++; }
  else if (hizO >= 0.25) { if (a % 2 === 0) { zil(t, a % 4 === 2 ? 0.1 : 0.06); olaySay++; } }
  else if (a % 4 === 2) { zil(t, 0.08); olaySay++; }
  const dolgu = hizO >= 0.75 && olcu % 4 === 3 && a >= 12;
  if (hizO >= 0.25 && (a === 4 || a === 12) && !dolgu) { trampet(t, 0.38); olaySay++; }
  if (dolgu) {
    trampet(t, 0.14 + (a - 12) * 0.07); olaySay++;
    if (a === 12) { yukselen(t, adimSure * 4); olaySay++; }
  }
  if (hizO >= 0.5) {
    const ust = hizO >= 0.75 ? 36 : 24;
    tel(t, kok + ust + akor[ARP[a]], a % 4 === 0 ? 0.09 : 0.06); olaySay++;
  }
}

function planla() {
  if (!calisiyor || duruk || !b) return;
  const { ac } = b;
  if (sonraki < ac.currentTime - 0.05) sonraki = ac.currentTime + 0.03;   // geride kaldıysa yığılmasın
  while (sonraki < ac.currentTime + ILERI) {
    try { adimCal(adim, sonraki); } catch (e) { hataSay++; sonHata = String(e && e.message); }
    sonraki += 60 / bpm / 4;   // tempo değişikliği bir sonraki adımda hemen hissedilir
    adim++;
  }
}

export const Muzik = {
  /** Geri sayımda yumuşak nabızla başlar. */
  baslat(bolumId, T = 3000) {
    this.durdur();
    if (!Ses.hazirla()) return;
    b = Ses.baglam(); if (!b) return;
    [kok, dalga] = RENK[bolumId] || RENK.sahil;
    ana = b.ac.createGain(); ana.gain.value = 0.0001; ana.connect(b.cikis);
    ana.gain.setTargetAtTime(0.5, b.ac.currentTime, 0.15);
    calisiyor = true; duruk = false; mod = 'nabiz'; adim = 0;
    hizO = hizOrani(T); bpm = BPM_MIN + (BPM_MAX - BPM_MIN) * hizO;
    sonraki = b.ac.currentTime + 0.06;
    clearInterval(zaman); zaman = setInterval(planla, ARALIK);
    Ses.muzikVar(true);
    planla();
  },
  /** Turun süresine (ms) göre tempo ve çalgılar. */
  hiz(T) {
    hizO = hizOrani(T);
    bpm = BPM_MIN + (BPM_MAX - BPM_MIN) * hizO;
    if (mod === 'nabiz' && calisiyor) { mod = 'tam'; adim = Math.ceil(adim / 16) * 16; }
  },
  duraklat(v) {
    if (!calisiyor || !b || duruk === !!v) return;
    duruk = !!v;
    const t = b.ac.currentTime;
    ana.gain.cancelScheduledValues(t);
    ana.gain.setTargetAtTime(duruk ? 0.0001 : 0.5, t, duruk ? 0.04 : 0.12);
    if (!duruk) sonraki = t + 0.05;
    Ses.muzikVar(!duruk);
  },
  /** Fotoğraf sesi duyulsun diye ~300 ms kısılır. */
  egil() {
    if (!calisiyor || duruk || !b) return;
    const t = b.ac.currentTime, g = ana.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0.3, t + 0.03); g.setValueAtTime(0.3, t + 0.3); g.linearRampToValueAtTime(0.5, t + 0.45);
  },
  durdur() {
    clearInterval(zaman); zaman = 0;
    if (calisiyor && b && ana) {
      const t = b.ac.currentTime, g = ana.gain, eski = ana;
      g.cancelScheduledValues(t); g.setTargetAtTime(0.0001, t, 0.05);
      setTimeout(() => { try { eski.disconnect(); } catch (e) { /* zaten ayrık */ } }, 600);
    }
    if (calisiyor) Ses.muzikVar(false);
    calisiyor = false; duruk = false; ana = null;
  },
  get durum() { return { calisiyor, duruk, mod, bpm: Math.round(bpm), hiz: hizO, adim, olaySay, hataSay, sonHata, katman: katmanlar().join(',') }; },
  get kayit() { return kayit; },
};
