// Engelden Kaç — sesler (hepsi telefonda üretilir, dosya yok).

let ac = null, ana = null, ortamKazanc = null, gurultu = null;
let ortamDugumler = [], ortamZaman = [], sesAcik = true;

function hazirla() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { return false; }
  ana = ac.createGain(); ana.gain.value = 0.9; ana.connect(ac.destination);
  ortamKazanc = ac.createGain(); ortamKazanc.gain.value = 0; ortamKazanc.connect(ana);
  const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  let son = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; son = (son + 0.02 * w) / 1.02; d[i] = son * 3.5 + w * 0.15; }
  gurultu = b;
  return true;
}

function ton(f, sure, { tip = 'sine', ses = 0.3, bas = 0, f2 = null, hedef = ana } = {}) {
  if (!ac || !sesAcik) return;
  const t = ac.currentTime + bas, o = ac.createOscillator(), g = ac.createGain();
  o.type = tip; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + sure);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(ses, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  o.connect(g); g.connect(hedef); o.start(t); o.stop(t + sure + 0.05);
}

function hisirti(sure, { ses = 0.3, bas = 0, frekans = 1200, f2 = null, q = 0.8, tip = 'bandpass', hedef = ana } = {}) {
  if (!ac || !sesAcik) return;
  const t = ac.currentTime + bas, s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = gurultu; s.loop = true;
  fl.type = tip; fl.frequency.setValueAtTime(frekans, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + sure);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(ses, t + Math.min(0.05, sure * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
  s.connect(fl); fl.connect(g); g.connect(hedef);
  s.start(t, Math.random()); s.stop(t + sure + 0.05);
}

// ---------------------------------------------------------------- ortam sesleri
function surekliGurultu(frekans, q, ses, lfoHz = 0, lfoDerinlik = 0, tip = 'lowpass') {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = gurultu; s.loop = true;
  fl.type = tip; fl.frequency.value = frekans; fl.Q.value = q;
  g.gain.value = ses;
  s.connect(fl); fl.connect(g); g.connect(ortamKazanc);
  s.start();
  ortamDugumler.push(s);
  if (lfoHz) {
    const l = ac.createOscillator(), lg = ac.createGain();
    l.frequency.value = lfoHz; lg.gain.value = lfoDerinlik;
    l.connect(lg); lg.connect(g.gain); l.start();
    ortamDugumler.push(l);
  }
  return fl;
}
function surekliTon(f, tip, ses, filtre = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = tip; o.frequency.value = f; g.gain.value = ses;
  if (filtre) {
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filtre;
    o.connect(fl); fl.connect(g);
  } else o.connect(g);
  g.connect(ortamKazanc); o.start();
  ortamDugumler.push(o);
  return o;
}
function arada(minSn, maxSn, fn) {
  const kur = () => {
    const id = setTimeout(() => { if (ortamDugumler.length) { fn(); kur(); } }, (minSn + Math.random() * (maxSn - minSn)) * 1000);
    ortamZaman.push(id);
  };
  kur();
}
function kus() {
  const f = 2200 + Math.random() * 1400;
  for (let i = 0; i < 2 + (Math.random() * 3 | 0); i++) ton(f, 0.09, { f2: f * 1.35, ses: 0.05, bas: i * 0.13, hedef: ortamKazanc });
}

const ORTAM = {
  dalga() { surekliGurultu(700, 0.4, 0.22, 0.12, 0.18); },
  motor() {
    surekliTon(46, 'sawtooth', 0.06, 300);
    surekliTon(92.5, 'square', 0.015, 400);
    arada(4, 9, () => hisirti(1.6, { frekans: 300, f2: 2400, ses: 0.12, q: 1.5, hedef: ortamKazanc }));
  },
  uzay() {
    const a = surekliTon(55, 'sine', 0.08); const b = surekliTon(82.6, 'sine', 0.05); surekliTon(110.4, 'triangle', 0.02);
    a.detune.value = -6; b.detune.value = 4;
    arada(3, 7, () => ton(1500 + Math.random() * 1500, 0.8, { ses: 0.03, f2: 900, hedef: ortamKazanc }));
  },
  dinozor() {
    surekliGurultu(120, 0.7, 0.2, 0.08, 0.1);
    arada(8, 14, () => { ton(140, 1.2, { tip: 'sawtooth', f2: 60, ses: 0.06, hedef: ortamKazanc }); hisirti(1.2, { frekans: 400, f2: 150, ses: 0.08, hedef: ortamKazanc }); });
  },
  korsan() {
    surekliGurultu(500, 0.5, 0.15, 0.1, 0.12);
    arada(5, 10, () => ton(180 + Math.random() * 60, 0.35, { tip: 'square', f2: 140, ses: 0.025, hedef: ortamKazanc }));
    arada(6, 12, () => { ton(1800, 0.15, { f2: 2600, ses: 0.03, hedef: ortamKazanc }); ton(2600, 0.18, { f2: 1900, ses: 0.03, bas: 0.17, hedef: ortamKazanc }); });
  },
  orman() { surekliGurultu(1600, 0.3, 0.05, 0.15, 0.04); arada(1.5, 4, kus); },
  denizalti() {
    surekliGurultu(260, 0.6, 0.22);
    arada(0.6, 2.2, () => ton(300 + Math.random() * 300, 0.12, { f2: 900 + Math.random() * 500, ses: 0.05, hedef: ortamKazanc }));
  },
  kis() {
    const fl = surekliGurultu(900, 2.5, 0.12, 0.09, 0.08, 'bandpass');
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.07; lg.gain.value = 500; l.connect(lg); lg.connect(fl.frequency); l.start(); ortamDugumler.push(l);
    arada(4, 9, () => ton(2637, 1.2, { ses: 0.025, hedef: ortamKazanc }));
  },
  ciftlik() {
    surekliGurultu(1400, 0.3, 0.04);
    arada(2, 5, kus);
    arada(5, 11, () => { for (let i = 0; i < 3; i++) ton(520 + i * 30, 0.07, { tip: 'square', ses: 0.03, bas: i * 0.11, f2: 420, hedef: ortamKazanc }); });
  },
  santiye() {
    surekliGurultu(200, 0.5, 0.12);
    arada(1.5, 4, () => { const n = 2 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { ton(1900, 0.25, { tip: 'triangle', ses: 0.05, bas: i * 0.28 }); ton(2850, 0.18, { ses: 0.02, bas: i * 0.28 }); } });
  },
};

export const Ses = {
  hazirla,
  set acik(v) { sesAcik = v; if (ortamKazanc) ortamKazanc.gain.value = v ? ortamKazanc.gain.value : 0; },
  get acik() { return sesAcik; },
  ortamBaslat(tur) {
    if (!hazirla()) return;
    this.ortamDur();
    try { (ORTAM[tur] || ORTAM.dalga)(); } catch (e) { /* ses yoksa oyun sürer */ }
    ortamKazanc.gain.cancelScheduledValues(ac.currentTime);
    ortamKazanc.gain.setValueAtTime(0, ac.currentTime);
    ortamKazanc.gain.linearRampToValueAtTime(sesAcik ? 0.8 : 0, ac.currentTime + 1.2);
  },
  ortamDur() {
    ortamZaman.forEach(clearTimeout); ortamZaman = [];
    ortamDugumler.forEach((d) => { try { d.stop(); } catch (e) { /* zaten durdu */ } });
    ortamDugumler = [];
    if (ortamKazanc && ac) ortamKazanc.gain.setValueAtTime(0, ac.currentTime);
  },
  ortamKis(kis) {
    if (!ac || !ortamKazanc) return;
    ortamKazanc.gain.setTargetAtTime(kis ? 0.25 : (sesAcik ? 0.8 : 0), ac.currentTime, 0.2);
  },
  tik(son) { ton(son ? 1320 : 880, son ? 0.25 : 0.12, { tip: 'triangle', ses: 0.35 }); },
  geliyor() { hisirti(0.9, { frekans: 2500, f2: 300, ses: 0.18, q: 1.2 }); },
  deklansor() { hisirti(0.06, { frekans: 3000, ses: 0.5, q: 0.5, tip: 'highpass' }); hisirti(0.09, { frekans: 1800, ses: 0.35, bas: 0.07, q: 0.6 }); },
  carpma() { ton(160, 0.35, { f2: 50, ses: 0.6 }); hisirti(0.3, { frekans: 500, f2: 120, ses: 0.4, tip: 'lowpass' }); },
  kacis() { [784, 988, 1175].forEach((f, i) => ton(f, 0.22, { tip: 'triangle', ses: 0.22, bas: i * 0.07 })); },
  bitis() { [523, 659, 784, 1047, 1319].forEach((f, i) => ton(f, i === 4 ? 0.7 : 0.25, { tip: 'triangle', ses: 0.25, bas: i * 0.13 })); },
  dokun() { ton(660, 0.05, { tip: 'triangle', ses: 0.12 }); },
};
