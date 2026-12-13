// Engelden Kaç — ana oyun.
import { BOLUMLER, arkaPlanTuvali, engelCiz } from './bolumler.js';
import { Ses } from './ses.js';
import { Muzik } from './muzik.js';
import { Algilayici } from './algilama.js';

if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    r = Math.min(typeof r === 'number' ? r : 0, Math.abs(w) / 2, Math.abs(h) / 2);
    this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
  };
}

const $ = (id) => document.getElementById(id);
const TAM = Math.PI * 2;
const RENK = ['#22D3EE', '#FACC15', '#F472B6'];
const Tel = window.Tel || null;
const P = new URLSearchParams(location.search);
const TEST_SN = Number(P.get('sure')) || 0;
const HATA_GOSTER = P.has('hata');
const SURUM = '1.2';
// Zorluk tablosu (menüden 1-5). Değerleri buradan ayarlamak yeterli.
//  T0: ilk tur süresi (ms), adim: her turda kısalma (ms), Tmin: en kısa tur
//  olcek: engel boyu çarpanı, buyume/tavan: her turda boy artışı ve üst sınırı (ekran yüksekliğinin oranı)
//  adet(N, n): N oyuncu, n. turda engel sayısı
const ZORLUK = {
  1: { ad: 'Çok kolay', renk: '#2DD4BF', T0: 4000, adim: 50, Tmin: 3000, olcek: 0.85, buyume: 0, tavan: 0, adet: (N, n) => (n >= 9 ? N + 1 : N),
    yazi: 'Küçük çocuklar için. Tur 4 saniye, neredeyse hiç hızlanmaz.' },
  2: { ad: 'Kolay', renk: '#4ADE80', T0: 3500, adim: 100, Tmin: 2200, olcek: 0.92, buyume: 0.0003, tavan: 0.010, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 10), N + 2),
    yazi: 'Tur 3,5 saniyeden başlar, yavaş hızlanır.' },
  3: { ad: 'Orta', renk: '#FACC15', T0: 3000, adim: 150, Tmin: 1600, olcek: 1, buyume: 0.0006, tavan: 0.018, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 6), N + 3, 6),
    yazi: 'Tur 3 saniyeden başlar, 1,6 saniyeye kadar hızlanır.' },
  4: { ad: 'Zor', renk: '#FB923C', T0: 3000, adim: 200, Tmin: 1000, olcek: 1, buyume: 0.0006, tavan: 0.018, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 6), N + 3, 6),
    yazi: 'Her turda hızlanır, 1 saniyeye kadar iner.' },
  5: { ad: 'Çok zor', renk: '#F87171', T0: 2500, adim: 250, Tmin: 800, olcek: 1.08, buyume: 0.0008, tavan: 0.022, adet: (N, n) => Math.min(N + 2 + Math.floor((n - 1) / 5), N + 3, 6),
    yazi: '2,5 saniyeden başlar, 0,8 saniyeye iner. Engeller büyük.' },
};
let Z = ZORLUK[3];
// Tur süresi T(n) = T0 - adim x (n-1), en az Tmin. Sayaç her turda 3-2-1 sayar (her sayı T/3).
// Fotoğraf (sonuç) süresi R = 1 sn + (T - 1 sn) x 0,7, 0,9 ile 2,6 sn arasında.
const turSuresi = (n) => Math.max(Z.Tmin, Z.T0 - Z.adim * (n - 1));
const sonucSuresi = (T) => Math.max(900, Math.min(2600, 1000 + (T - 1000) * 0.7));
const BASLA_MS = 5000;                     // BAŞLAT'tan sonra yerine geçme süresi
const FOTO_ILK = 12, FOTO_EN_FAZLA = 40;   // ilk 12 tur hep, sonra her 3 turda bir; en çok 40 fotoğraf
let TUR_MS = 3000, SONUC_MS = 2400;
const ISKELET = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [0, 11], [0, 12], [15, 19], [16, 20]];
const OYUN_DURUMLARI = ['kurulum', 'basliyor', 'tur', 'sonuc'];

// Kişi maskesi modeli: "kaliteli" varsayılan; telefon yavaşsa bir kez ölçülür, "hizli"ya geçilir ve hatırlanır.
// Deneme için: ?model=hizli|kaliteli (zorla), ?esik=N (ölçüm eşiği ms), ?filtre=yok (eski tarayıcı yolu).
const MODEL_ANAHTAR = `engeldenKac.model.${SURUM}`;
const MODEL_ZORLA = ['hizli', 'kaliteli'].includes(P.get('model')) ? P.get('model') : null;
const MODEL_ESIK = Number(P.get('esik')) || 55;
let modelKayitli = null;
try { modelKayitli = localStorage.getItem(MODEL_ANAHTAR); } catch (e) { /* yok */ }
const ILK_MODEL = MODEL_ZORLA || (modelKayitli === 'hizli' ? 'hizli' : 'kaliteli');
const olcum = { bitti: !!MODEL_ZORLA || modelKayitli === 'hizli' || modelKayitli === 'kaliteli', atla: 12, sayi: 0, toplam: 0, ort: 0, sonuc: modelKayitli || '' };

// ------------------------------------------------------------ ayarlar
const AYAR = 'engeldenKac.ayar';
const ayar = { sure: 3, oyuncu: 2, bolum: 'sahil', kamera: 'user', ses: true, zorluk: 3 };
try { Object.assign(ayar, JSON.parse(localStorage.getItem(AYAR) || '{}')); } catch (e) { /* ilk açılış */ }
if (!ZORLUK[ayar.zorluk]) ayar.zorluk = 3;
if (!BOLUMLER.some((b) => b.id === ayar.bolum)) ayar.bolum = 'sahil';
function ayarKaydet() { try { localStorage.setItem(AYAR, JSON.stringify(ayar)); } catch (e) { /* yer yok */ } }

// ------------------------------------------------------------ tuvaller
const sahne = $('sahne'), sc = sahne.getContext('2d', { alpha: false });
const yeniTuval = () => { const t = document.createElement('canvas'); return [t, t.getContext('2d')]; };
const [kisiT, kc] = yeniTuval();      // kişiler (arka planı silinmiş), canlı
const [golgeT, gc] = yeniTuval();     // kişilerin arkaya düşen gölgesi, canlı (maske boyutunda)
const [fKisiT, fkc] = yeniTuval();    // fotoğraf anındaki kişiler
const [fGolgeT, fgc] = yeniTuval();   // fotoğraf anındaki gölge
const [fotoT, fc] = yeniTuval();      // fotoğraf anı (sabit sahne)
const [kaynakT, kyc] = yeniTuval();   // fotoğraf anındaki ham kamera karesi
const [canliT, clc] = yeniTuval();    // canlı karenin kopyası (maske ve görüntü aynı kareden olsun)
const [maskeT, mc] = yeniTuval();     // canlı maske (alfa)
const [fMaskeT, fmc] = yeniTuval();   // fotoğraf anının maskesi
const [buyukT, bc] = yeniTuval();     // maskenin yumuşak kenarlı büyütülmüş hali (≈3 kat)
const [araT, ac2] = yeniTuval();      // filtre olmayan tarayıcılarda ara adım
const [kayitT, krc] = yeniTuval();    // kaydedilecek fotoğraf
let W = 1280, H = 720, arkaT = null, kisiHazir = false, kararli = null, golgeK = null;
const FILTRE_VAR = P.get('filtre') !== 'yok' && (() => {
  try { const c = document.createElement('canvas').getContext('2d'); if (!('filter' in c)) return false; c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; } catch (e) { return false; }
})();

const video = document.createElement('video');
video.playsInline = true; video.muted = true; video.autoplay = true;
video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
document.body.appendChild(video);
let akis = null;

const alg = new Algilayici();
let bolum = BOLUMLER.find((b) => b.id === ayar.bolum) || BOLUMLER[0];

// ------------------------------------------------------------ oyun durumu
let durum = 'yukleme';            // yukleme | menu | kurulum | basliyor | tur | sonuc | bitti
let duraklatildi = false, donmaBasi = 0;
let oyuncular = [], engeller = [], fotolar = [], fotoSay = 0, turKayit = [];
let turNo = 0, turBasi = 0, sonucBasi = 0, basliyorBasi = 0, sonTurMu = false;
let gecen = 0, toplam = 180000, sonTik = -1, sonSayac = -1;
let sonOzetler = [], sonPozZaman = 0, sonVideoZaman = -1, sonZaman = 0, turSonucu = null, sarsinti = 0;
let fpsSay = 0, fpsZaman = 0, fps = 0;

function oyunculariKur(n) {
  oyuncular = Array.from({ length: n }, (_, i) => ({
    no: i + 1, renk: RENK[i], puan: 0, gosterPuan: 0, kacis: 0, carpma: 0, enIyi: -Infinity,
    merkez: null, bas: null, nokta: null, gorulme: -1e9, gBas: null,
  }));
}

// ------------------------------------------------------------ ekranlar
const EKRANLAR = ['yukleme', 'menu', 'hud', 'kurulum', 'sonuc', 'fotoBuyuk'];
function goster(...adlar) { for (const e of EKRANLAR) $(e).classList.toggle('acik', adlar.includes(e)); yanCevirBak(); }
/** Telefonu yan çevir uyarısı yalnızca oyun sırasında ve ekran dikken (menüyü hiç kapatmaz). */
function yanCevirBak() {
  const dik = innerHeight > innerWidth * 1.05;
  $('yanCevir').classList.toggle('acik', dik && OYUN_DURUMLARI.includes(durum));
}
let bildirimZaman = 0;
function bildir(yazi, ms = 2600) {
  const b = $('bildirim'); b.textContent = yazi; b.classList.remove('gizli'); b.style.opacity = '1';
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => { b.style.opacity = '0'; setTimeout(() => b.classList.add('gizli'), 300); }, ms);
}

// ------------------------------------------------------------ boyut ve görüntü dönüşümü
function boyutla() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  const enFazla = 1100;
  if (w > enFazla) { h = Math.round(h * enFazla / w); w = enFazla; }
  else if (h > enFazla) { w = Math.round(w * enFazla / h); h = enFazla; }
  yanCevirBak();
  if (w === W && h === H && arkaT) return;
  W = Math.max(2, w); H = Math.max(2, h);
  for (const t of [sahne, kisiT, fotoT]) { t.width = W; t.height = H; }
  kisiHazir = false;
  arkaYenile();
}
function arkaYenile() { arkaT = arkaPlanTuvali(bolum, W, H); }

// Videonun boyutu her karede yeniden okunur (ekran dönünce kamera görüntüsü de dönebilir).
function kapsa() {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const s = Math.max(W / vw, H / vh);
  return { vw, vh, s, ox: (W - vw * s) / 2, oy: (H - vh * s) / 2, ayna: ayar.kamera === 'user' };
}
function kapsaCiz(c, kaynak, k) {
  c.save();
  if (k.ayna) { c.translate(W, 0); c.scale(-1, 1); }
  c.drawImage(kaynak, k.ox, k.oy, k.vw * k.s, k.vh * k.s);
  c.restore();
}
function normdenEkrana(k, x, y) { let X = k.ox + x * k.vw * k.s; if (k.ayna) X = W - X; return [X, k.oy + y * k.vh * k.s]; }
function ekrandanNorma(k, X, Y) { if (k.ayna) X = W - X; return [(X - k.ox) / (k.vw * k.s), (Y - k.oy) / (k.vh * k.s)]; }

// ------------------------------------------------------------ kişi katmanı (arka plan silme)
// 1) Zamanla sabitleme: küçük değişimler yavaş (titreme gider), büyük değişimler hızlı izlenir (iz kalmaz).
// 2) Alfa eğrisi: 0,40-0,70 arası yumuşak geçiş (kenar biraz içeri alınır, odanın rengi kenarda görünmez).
// 3) Büyütürken yumuşak kenar: maske ≈3 kat ara tuvale bulanıklaştırılarak çizilir, sonra kişiye uygulanır.
// Puanlama bu maskeyi değil, o karenin ham maskesini (0,5 eşik) kullanır.
const resimler = new Map();
function maskeyiYaz(veri, mw, mh, tuval, ctx, zamanli) {
  if (tuval.width !== mw || tuval.height !== mh) { tuval.width = mw; tuval.height = mh; }
  let img = resimler.get(tuval);
  if (!img || img.width !== mw || img.height !== mh) {
    img = ctx.createImageData(mw, mh);
    for (let i = 0; i < img.data.length; i += 4) { img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; }
    resimler.set(tuval, img);
  }
  const d = img.data, n = mw * mh;
  if (zamanli) {
    if (!kararli || kararli.length !== n) kararli = new Float32Array(veri);
    const k = kararli;
    for (let i = 0; i < n; i++) { const f = veri[i] - k[i]; k[i] += f * (f < 0.35 && f > -0.35 ? 0.35 : 0.85); }
    veri = k;
  }
  for (let i = 0; i < n; i++) {
    let a = (veri[i] - 0.4) * 3.3333;
    a = a <= 0 ? 0 : a >= 1 ? 1 : a * a * (3 - 2 * a);
    d[i * 4 + 3] = (a * 255 + 0.5) | 0;
  }
  ctx.putImageData(img, 0, 0);
}
function maskeBuyut(m) {
  const bw = m.width * 3, bh = m.height * 3;
  if (buyukT.width !== bw || buyukT.height !== bh) { buyukT.width = bw; buyukT.height = bh; }
  bc.globalCompositeOperation = 'copy';
  bc.imageSmoothingEnabled = true; bc.imageSmoothingQuality = 'high';
  if (FILTRE_VAR) {
    bc.filter = 'blur(2.4px)'; bc.drawImage(m, 0, 0, bw, bh); bc.filter = 'none';
  } else {
    // filtre yoksa: iki adımda büyüt (her adım yumuşatır)
    const aw = Math.round(m.width * 1.5), ah = Math.round(m.height * 1.5);
    if (araT.width !== aw || araT.height !== ah) { araT.width = aw; araT.height = ah; }
    ac2.globalCompositeOperation = 'copy'; ac2.imageSmoothingEnabled = true; ac2.imageSmoothingQuality = 'high';
    ac2.drawImage(m, 0, 0, aw, ah);
    bc.drawImage(araT, 0, 0, bw, bh);
  }
  bc.globalCompositeOperation = 'source-over';
  return buyukT;
}
/** Kişi katmanını ve gölgesini hazırlar. */
function kisiOlustur(kaynak, maskeTuval, k, hedef, hc, golge, gcx) {
  const m = maskeBuyut(maskeTuval);
  if (hedef.width !== W || hedef.height !== H) { hedef.width = W; hedef.height = H; }
  hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = 'high';
  hc.globalCompositeOperation = 'copy';
  kapsaCiz(hc, kaynak, k);
  hc.globalCompositeOperation = 'destination-in';
  kapsaCiz(hc, m, k);
  hc.globalCompositeOperation = 'source-over';
  const gw = maskeTuval.width, gh = maskeTuval.height;
  if (golge.width !== gw || golge.height !== gh) { golge.width = gw; golge.height = gh; }
  gcx.globalCompositeOperation = 'copy';
  if (FILTRE_VAR) gcx.filter = 'blur(3px)';
  gcx.drawImage(maskeTuval, 0, 0);
  gcx.filter = 'none';
  gcx.globalCompositeOperation = 'source-in'; gcx.fillStyle = '#000'; gcx.fillRect(0, 0, gw, gh);
  gcx.globalCompositeOperation = 'source-over';
}
/** Oyuncuların arkadaki resme düşen yumuşak gölgesi (sağ-aşağı kaymış). */
function golgeCiz(c, golge, k) {
  if (!k || !golge.width) return;
  c.save();
  c.globalAlpha = 0.28; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(W * 0.012, H * 0.02);
  kapsaCiz(c, golge, k);
  c.restore();
}
function kisiTemizle() {
  kc.clearRect(0, 0, kisiT.width, kisiT.height);
  gc.clearRect(0, 0, golgeT.width, golgeT.height);
  kisiHazir = false; kararli = null; sonVideoZaman = -1; golgeK = null;
}

// ------------------------------------------------------------ kamera
// Telefon uygulamayı arkaya atınca kamera kesilir; geri gelince akış donmuş kalabilir.
// Bu yüzden: açma işi sıraya alınır, arkaya gidince kamera kapatılır, öne gelince yeniden açılır,
// akış biterse / sessiz kalırsa / kare gelmezse kendiliğinden yeniden açılır.
let kameraIs = null, kameraSira = null, kameraSonAcma = -1e9, kameraHata = '', kameraYenidenSay = 0;
let uygulamaArkada = false, sessizZaman = 0;
let kareSay = 0, izVt = -1, izZaman = 0, kareBekleniyor = false, donguSay = 0, sonKareDongu = 0;
const RVFC = 'requestVideoFrameCallback' in HTMLVideoElement.prototype;
let rvfcCalisiyor = false, rvfcJeton = 0;
function rvfcKur() {
  if (!RVFC) return;
  const j = ++rvfcJeton;
  const cb = () => { if (j !== rvfcJeton) return; rvfcCalisiyor = true; kareGeldi(performance.now()); video.requestVideoFrameCallback(cb); };
  video.requestVideoFrameCallback(cb);
}
function kareGeldi(now) { kareSay++; izZaman = now; sonKareDongu = donguSay; kareBekleniyor = false; }
// Kare gelmedi sayılması için hem süre geçmeli hem de döngü birkaç kez dönmüş olmalı
// (telefon bir an çok yavaşladıysa kamera bozuldu sanılmasın).
const kareYok = (now, ms, dongu) => now - izZaman > ms && donguSay - sonKareDongu >= dongu;
/** rVFC olmayan tarayıcıda (ya da rVFC ilk kareyi bildirene kadar) video saatinden kare takibi. */
function kareTakip(now) {
  if (RVFC && rvfcCalisiyor) return;
  if (video.readyState < 2) return;
  const vt = video.currentTime;
  if (vt !== izVt) { izVt = vt; if (vt > 0) kareGeldi(now); }
}
function kameraKapat() {
  clearTimeout(sessizZaman);
  if (akis) akis.getTracks().forEach((t) => { try { t.stop(); } catch (e) { /* zaten durdu */ } });
  akis = null;
  try { video.srcObject = null; } catch (e) { /* yok */ }
  kisiTemizle();
}
async function kameraAcIc() {
  kameraKapat();
  kameraSonAcma = performance.now(); kareBekleniyor = true; rvfcCalisiyor = false;
  const dene = async (kisit) => navigator.mediaDevices.getUserMedia({ audio: false, video: kisit });
  let yeni;
  try {
    yeni = await dene({ facingMode: ayar.kamera, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } });
  } catch (e) {
    if (e && e.name === 'NotAllowedError') { kameraHata = e.name; throw e; }
    try { yeni = await dene({ facingMode: ayar.kamera }); } catch (e2) { kameraHata = (e2 && e2.name) || 'hata'; throw e2; }
  }
  if (uygulamaArkada) { yeni.getTracks().forEach((t) => t.stop()); return; }   // bu arada arkaya gittiyse
  akis = yeni; kameraHata = '';
  const iz = akis.getVideoTracks()[0];
  if (iz) {
    const bu = () => akis && akis.getVideoTracks()[0] === iz;
    iz.addEventListener('ended', () => { if (bu()) kameraKurtar('bitti'); });
    iz.addEventListener('mute', () => {
      if (!bu()) return;
      clearTimeout(sessizZaman);
      sessizZaman = setTimeout(() => { if (bu() && iz.muted) kameraKurtar('sessiz'); }, 1500);
    });
    iz.addEventListener('unmute', () => { if (bu()) clearTimeout(sessizZaman); });
  }
  video.srcObject = akis;
  await video.play().catch(() => {});
  await new Promise((ok) => { if (video.videoWidth) ok(); else video.onloadedmetadata = () => ok(); setTimeout(ok, 3000); });
  kisiTemizle(); izVt = video.currentTime; izZaman = performance.now();
  rvfcKur();
}
/** Aynı anda birden fazla açma isteği gelirse sıraya koyar (yarış olmaz). */
function kameraAc() {
  if (kameraSira) return kameraSira;
  const calistir = () => { kameraIs = kameraAcIc().finally(() => { kameraIs = null; }); return kameraIs; };
  if (!kameraIs) return calistir();
  kameraSira = kameraIs.catch(() => {}).then(() => { kameraSira = null; return calistir(); });
  return kameraSira;
}
function kameraKurtar(sebep) {
  const now = performance.now();
  if (uygulamaArkada || document.hidden || !modelHazir || durum === 'yukleme') return;
  if (kameraIs || kameraSira || now - kameraSonAcma < 3000) return;
  kameraYenidenSay++;
  hataYaz(`kamera yeniden: ${sebep}`);
  kameraAc().catch((e) => hataYaz('kamera: ' + ((e && e.name) || e)));
}
const kameraGerekli = () => OYUN_DURUMLARI.includes(durum);
/** Oyun sırasında kamera bekçisi: akış bittiyse hemen, 2 sn kare gelmediyse yeniden açar. */
function kameraBekci(now) {
  if (uygulamaArkada || document.hidden || !modelHazir || kameraIs || kameraSira) return;
  const iz = akis && akis.getVideoTracks()[0];
  if (!iz || iz.readyState === 'ended') kameraKurtar('akış yok');
  else if (kareYok(now, 2000, 6)) kameraKurtar('kare gelmiyor');
}
function kameraSorunlu(now) { return !!kameraIs || !!kameraSira || kareBekleniyor || !akis || kareYok(now, 800, 4); }
let uyariAcik = false;
function kameraUyari(ac) {
  if (ac === uyariAcik) return;
  uyariAcik = ac;
  const u = $('kameraUyari');
  if (ac) {
    $('kameraUyariAlt').textContent = kameraHata === 'NotAllowedError' ? 'Kamera izni gerekiyor. Tekrar deneniyor…' : 'Oyun bekliyor, kendiliğinden devam edecek.';
    const i = $('kameraUyariCubuk'); i.style.animation = 'none'; void i.offsetWidth; i.style.animation = '';
  }
  u.classList.toggle('acik', ac);
}

// ------------------------------------------------------------ kişi takibi
function ort(a) { let s = 0; for (const v of a) s += v; return a.length ? s / a.length : 0; }
function referans(n) {
  const gov = [11, 12, 23, 24].filter((i) => n[i].v > 0.35).map((i) => n[i]);
  const tum = n.filter((p) => p.v > 0.35);
  return gov.length >= 2 ? gov : tum.length ? tum : n;
}
function basBul(n) {
  const basN = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => n[i].v > 0.35).map((i) => n[i]);
  if (basN.length) return { x: ort(basN.map((p) => p.x)), y: Math.min(...basN.map((p) => p.y)) };
  const ref = referans(n);
  return { x: ort(ref.map((p) => p.x)), y: Math.min(...ref.map((p) => p.y)) };
}
function pozOzet(lm, k) {
  const n = lm.map((p) => { const [x, y] = normdenEkrana(k, p.x, p.y); return { x, y, v: p.v }; });
  const ref = referans(n);
  return { n, merkez: { x: ort(ref.map((p) => p.x)), y: ort(ref.map((p) => p.y)) }, bas: basBul(n) };
}
function eslestir(ozetler, now) {
  const N = oyuncular.length, D = ozetler.length, CEZA = W * 0.45;
  let enIyi = new Array(N).fill(-1), enIyiM = Infinity;
  const kul = new Array(D).fill(false), at = new Array(N).fill(-1);
  const maliyet = (i, d) => {
    const o = oyuncular[i];
    if (!o.merkez) return W * 0.25;
    const m = Math.hypot(o.merkez.x - ozetler[d].merkez.x, o.merkez.y - ozetler[d].merkez.y);
    return now - o.gorulme > 2500 ? m * 0.3 : m;
  };
  const ara = (i, top) => {
    if (top >= enIyiM) return;
    if (i === N) {
      let bos = 0; for (const k of kul) if (!k) bos++;
      const m = top + bos * CEZA;
      if (m < enIyiM) { enIyiM = m; enIyi = at.slice(); }
      return;
    }
    at[i] = -1; ara(i + 1, top);
    for (let d = 0; d < D; d++) if (!kul[d]) { kul[d] = true; at[i] = d; ara(i + 1, top + maliyet(i, d)); kul[d] = false; at[i] = -1; }
  };
  ara(0, 0);
  return enIyi;
}
function takip(ozetler, now) {
  sonOzetler = ozetler;
  if (durum === 'kurulum' || durum === 'basliyor') return;   // numaralar geri sayımın sonunda verilir
  const a = eslestir(ozetler, now);
  a.forEach((d, i) => {
    if (d < 0) return;
    const o = oyuncular[i], z = ozetler[d];
    o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now;
  });
}
/** Geri sayımın SONUNDA görünen kişilere soldan sağa numara verir. */
function oyunculariAta(now) {
  const oz = sonOzetler.slice().sort((a, b) => a.merkez.x - b.merkez.x);
  oyuncular.forEach((o, i) => {
    const z = oz[i];
    if (z) { o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; }
    else { o.merkez = null; o.bas = null; o.nokta = null; o.gorulme = -1e9; }
    o.gBas = null;
  });
}

function kareIsle(now) {
  if (video.readyState < 2 || !video.videoWidth || !akis) return;
  const k = kapsa();
  const imza = RVFC && rvfcCalisiyor ? kareSay : video.currentTime;
  const yeniKare = imza !== sonVideoZaman;
  if (yeniKare && durum !== 'sonuc') {
    sonVideoZaman = imza;
    try {
      // kareyi bir kez kopyala: maske de görüntü de aynı kareden (yoksa kenarda eski karenin izi kalır)
      const fw = Math.min(k.vw, 960), fh = Math.round(fw * k.vh / k.vw);
      if (canliT.width !== fw || canliT.height !== fh) { canliT.width = fw; canliT.height = fh; }
      clc.drawImage(video, 0, 0, fw, fh);
      const m = alg.maske(canliT, k.vw, k.vh);
      if (m) {
        maskeyiYaz(m, alg.mw, alg.mh, maskeT, mc, true);
        kisiOlustur(canliT, maskeT, k, kisiT, kc, golgeT, gc);
        golgeK = k; kisiHazir = true;
        modelOlc();
      }
    } catch (e) { hataYaz('maske: ' + e.message); }
  }
  const aralik = Math.max(90, alg.pozSure * 2.5);
  if (yeniKare && now - sonPozZaman > aralik) {
    sonPozZaman = now;
    try { takip(alg.noktalar(canliT.width ? canliT : video, k.vw, k.vh).map((l) => pozOzet(l, k)), now); } catch (e) { hataYaz('poz: ' + e.message); }
  }
}
/** Kaliteli model bu telefonda yavaşsa (ortalama > 55 ms) hızlı modele geçer; sonuç bu sürüm için hatırlanır. */
function modelOlc() {
  if (olcum.bitti || alg.model !== 'kaliteli' || !['kurulum', 'basliyor', 'tur'].includes(durum)) return;
  if (olcum.atla > 0) { olcum.atla--; return; }   // ilk kareler ısınma, sayılmaz
  olcum.sayi++; olcum.toplam += alg.sonSegSure;
  // ~60 kare ölçülür; çok yavaşsa (eşiğin 3 katı) 10 karede karar verilir
  const erken = olcum.sayi >= 10 && olcum.toplam / olcum.sayi > MODEL_ESIK * 3;
  if (olcum.sayi < 60 && !erken) return;
  olcum.bitti = true; olcum.ort = olcum.toplam / olcum.sayi;
  const kaydetModel = (m) => { olcum.sonuc = m; if (!MODEL_ZORLA) { try { localStorage.setItem(MODEL_ANAHTAR, m); } catch (e) { /* yer yok */ } } };
  if (olcum.ort > MODEL_ESIK) {
    hataYaz(`maske yavaş (${olcum.ort.toFixed(0)} ms), hızlı modele geçiliyor`);
    alg.modelDegistir('hizli').then((ok) => { if (ok) { kararli = null; kaydetModel('hizli'); } }).catch((e) => hataYaz('model: ' + e.message));
  } else kaydetModel('kaliteli');
}

// ------------------------------------------------------------ engeller
const rnd = (a, b) => a + Math.random() * (b - a);
const sinir = (v, a, b) => Math.max(a, Math.min(b, v));
// Engel boyu, büyümesi ve sayısı zorluk tablosundan gelir.
function engelleriKur() {
  const N = oyuncular.length;
  const adet = Z.adet(N, turNo);
  const buyume = H * Math.min(Z.buyume * (turNo - 1), Z.tavan);
  const rMin = H * 0.11 * Z.olcek + buyume, rMax = H * 0.165 * Z.olcek + buyume;
  const bosluk = W * 0.02;
  const liste = [];
  const turler = bolum.tumEngeller;
  let sonTur = null;
  const turSec = () => {
    let t;
    for (let i = 0; i < 6; i++) {
      t = Math.random() < 0.16 ? turler[turler.length - 1] : turler[(Math.random() * (turler.length - 1)) | 0];
      if (t !== sonTur) break;
    }
    sonTur = t; return t;
  };
  const ekle = (x, y, r) => liste.push({ x, y, r, tur: turSec(), yon: x < W / 2 ? -1 : 1, faz: Math.random() * 10 });
  const bosMu = (x, y, r) => liste.every((e) => Math.hypot(e.x - x, e.y - y) > e.r + r + bosluk);
  const ustSinir = H * 0.2;
  // her görünen oyuncuya bir engel (birbirinin üstüne binmeden)
  for (const o of oyuncular) {
    if (!o.merkez || !o.bas) continue;
    let tamam = false;
    for (let d = 0; d < 24 && !tamam; d++) {
      const yay = 0.05 + d * 0.012;   // yer bulamadıkça biraz daha geniş ara
      const r = rnd(rMin, rMax) * (d > 12 ? 0.85 : 1);
      const y = sinir(rnd(o.bas.y + r * 0.4, o.merkez.y + H * 0.1), ustSinir + r * 0.4, H - r * 0.55);
      const x = sinir(o.merkez.x + rnd(-yay, yay) * W, r, W - r);
      if (bosMu(x, y, r)) { ekle(x, y, r); tamam = true; }
    }
    // yine de yer yoksa oyuncu zaten başka bir engelin içinde demektir (yan yana duranlar)
  }
  for (let d = 0; liste.length < adet && d < 160; d++) {
    const r = rnd(rMin, rMax), x = rnd(r, W - r), y = rnd(ustSinir + r * 0.3, H - r * 0.55);
    if (bosMu(x, y, r)) ekle(x, y, r);
  }
  engeller = liste;
}
const kolay = { girdi: (u) => u * u, cikti: (u) => 1 - (1 - u) * (1 - u), ikisi: (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) };
function girisKonumu(e, u) {
  switch (e.tur.giris) {
    case 'dus': { const k = kolay.girdi(u); return [e.x, e.y - (1 - k) * (e.y + e.r * 1.4), 1, Math.min(1, u * 4)]; }
    case 'yuvarlan': { const k = 1 - Math.pow(1 - u, 2.4); const b = e.yon < 0 ? -e.r * 1.3 : W + e.r * 1.3; return [b + (e.x - b) * k, e.y, 1, 1]; }
    case 'uc': { const k = kolay.ikisi(u); const bx = e.yon < 0 ? -e.r * 1.2 : W + e.r * 1.2, by = -e.r * 1.2; return [bx + (e.x - bx) * k, by + (e.y - by) * k, 0.7 + 0.3 * k, 1]; }
    default: {
      const k = Math.min(1, u / 0.7);
      const s = k < 1 ? 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2) : 1;
      return [e.x, e.y, Math.max(0.05, s), Math.min(1, u * 5)];
    }
  }
}
function bolgeCiz(c, e, u, ts, renkli = true) {
  const son = u > 0.66;
  const nabiz = 0.5 + 0.5 * Math.sin(ts * (son ? 18 : 6));
  c.save();
  const g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r);
  g.addColorStop(0, `rgba(239,68,68,${0.26 + 0.16 * u})`);
  g.addColorStop(0.5, `rgba(249,115,22,${0.17 + 0.1 * u})`);
  g.addColorStop(1, `rgba(249,115,22,${0.1 + 0.08 * u})`);
  c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y, e.r, 0, TAM); c.fill();
  // açık renkli arka planlarda da (kar, gökyüzü) görünsün diye altına koyu bir halka
  c.lineWidth = Math.max(5, e.r * 0.09); c.strokeStyle = 'rgba(11,16,32,0.35)'; c.stroke();
  c.setLineDash([e.r * 0.2, e.r * 0.13]); c.lineDashOffset = -ts * e.r * 0.7;
  c.lineWidth = Math.max(3, e.r * 0.05);
  c.strokeStyle = renkli && son ? `rgba(248,113,113,${0.55 + 0.45 * nabiz})` : 'rgba(251,146,60,0.95)';
  c.stroke(); c.setLineDash([]);
  c.beginPath(); c.arc(e.x, e.y, e.r * 0.5, 0, TAM);
  c.lineWidth = Math.max(2, e.r * 0.025); c.strokeStyle = 'rgba(248,113,113,0.5)'; c.stroke();
  c.restore();
}
function engelleriCiz(c, t, ts) {
  const u = Math.min(1, t / TUR_MS);   // giriş hareketleri turun süresine göre ölçeklenir
  for (const e of engeller) bolgeCiz(c, e, u, ts);
  for (const e of engeller) {
    const [x, y, s, a] = girisKonumu(e, u);
    c.globalAlpha = a;
    engelCiz(c, e.tur, x, y, e.r * 0.92 * s, ts + e.faz);
    c.globalAlpha = 1;
  }
}
// Kurulum ekranında seçilen bölümden 3 örnek engel (sol, sağ, üst orta): oyuncular mesafeyi görsün.
const ORNEK_YER = [[0.14, 0.6], [0.86, 0.6], [0.5, 0.3]];
function ornekEngeller(c, ts) {
  const r = H * 0.12;
  ORNEK_YER.forEach(([nx, ny], i) => {
    const e = { x: W * nx, y: H * ny, r };
    bolgeCiz(c, e, 0.45, ts);
    engelCiz(c, bolum.engeller[i % bolum.engeller.length], e.x, e.y, r * 0.92, ts + i * 1.7);
    const fs = Math.max(11, Math.round(H * 0.03));
    c.save();
    c.font = `600 ${fs}px Inter, sans-serif`;
    const yazi = 'örnek engel', w = c.measureText(yazi).width + fs * 1.2, h = fs * 1.7;
    const ty = e.y + r + h * 0.75;
    c.beginPath(); c.roundRect(e.x - w / 2, ty - h / 2, w, h, h / 2);
    c.fillStyle = 'rgba(11,16,32,0.82)'; c.fill();
    c.lineWidth = Math.max(1.5, H * 0.003); c.strokeStyle = 'rgba(251,146,60,0.8)'; c.stroke();
    c.fillStyle = '#FED7AA'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(yazi, e.x, ty + fs * 0.05);
    c.restore();
  });
}

// ------------------------------------------------------------ puanlama
function iskeletMesafe(n, X, Y) {
  let en = Infinity;
  for (const [a, b] of ISKELET) {
    const p = n[a], q = n[b];
    if (p.v < 0.3 || q.v < 0.3) continue;
    const dx = q.x - p.x, dy = q.y - p.y, L = dx * dx + dy * dy;
    let t = L ? ((X - p.x) * dx + (Y - p.y) * dy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = p.x + dx * t - X, ey = p.y + dy * t - Y, d = ex * ex + ey * ey;
    if (d < en) en = d;
  }
  if (en === Infinity) for (const p of n) if (p.v >= 0.3) { const d = (p.x - X) ** 2 + (p.y - Y) ** 2; if (d < en) en = d; }
  return Math.sqrt(en);
}
function puanla(maske, mw, mh, k, iskeletler) {
  const GX = 160, GY = Math.max(40, Math.round(160 * H / W)), cw = W / GX, ch = H / GY;
  const hucreler = oyuncular.map(() => []);
  const varIsk = iskeletler.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  for (let gy = 0; gy < GY; gy++) {
    const Y = (gy + 0.5) * ch;
    for (let gx = 0; gx < GX; gx++) {
      const X = (gx + 0.5) * cw;
      const [u, v] = ekrandanNorma(k, X, Y);
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      if (maske[((v * mh) | 0) * mw + ((u * mw) | 0)] < 0.5) continue;
      let en = -1, ed = Infinity;
      for (const i of varIsk) { const d = iskeletMesafe(iskeletler[i], X, Y); if (d < ed) { ed = d; en = i; } }
      if (en >= 0 && ed < H * 0.2) hucreler[en].push(X, Y);
    }
  }
  const enAzHucre = 24, temasHucre = 5;
  return oyuncular.map((o, i) => {
    const h = hucreler[i], say = h.length / 2;
    const n = iskeletler[i];
    let etiket = n ? basBul(n) : null;
    if (say < enAzHucre) return { durum: 'yok', puan: 0, carpismalar: [], etiket: etiket || o.bas };
    if (!etiket) { let ey = Infinity, ex = 0; for (let j = 0; j < h.length; j += 2) if (h[j + 1] < ey) { ey = h[j + 1]; ex = h[j]; } etiket = { x: ex, y: ey }; }
    const carpismalar = [];
    for (const e of engeller) {
      let s = 0, derin = 0, sx = 0, sy = 0;
      for (let j = 0; j < h.length; j += 2) {
        const d = Math.hypot(h[j] - e.x, h[j + 1] - e.y);
        if (d < e.r) { s++; sx += h[j]; sy += h[j + 1]; const dd = 1 - d / e.r; if (dd > derin) derin = dd; }
      }
      if (s >= temasHucre) carpismalar.push({ e, derin, x: sx / s, y: sy / s, ceza: Math.round(10 + 40 * derin) });
    }
    if (carpismalar.length) {
      const puan = -carpismalar.reduce((a, c) => a + c.ceza, 0);
      const derinMax = Math.max(...carpismalar.map((c) => c.derin));
      return { durum: derinMax > 0.35 ? 'carpti' : 'ucuna', puan, carpismalar, etiket };
    }
    let enD = Infinity, bx = 0, by = 0, ee = null;
    for (const e of engeller) for (let j = 0; j < h.length; j += 2) {
      const d = Math.hypot(h[j] - e.x, h[j + 1] - e.y) - e.r;
      if (d < enD) { enD = d; bx = h[j]; by = h[j + 1]; ee = e; }
    }
    if (!ee) return { durum: 'uzak', puan: 80, carpismalar: [], etiket };
    const oran = sinir(enD / (H * 0.3), 0, 1);
    const puan = Math.round(5 + 75 * oran);
    const dd = Math.hypot(bx - ee.x, by - ee.y) || 1;
    const cizgi = { x1: bx, y1: by, x2: ee.x + (bx - ee.x) / dd * ee.r, y2: ee.y + (by - ee.y) / dd * ee.r };
    return { durum: puan >= 45 ? 'uzak' : 'yakin', puan, carpismalar: [], etiket, cizgi };
  });
}

// ------------------------------------------------------------ tur akışı
let giriliyor = false;
/** Ekran yatay olana kadar bekler (en çok ms). */
function yatayBekle(ms) {
  return new Promise((ok) => {
    if (innerWidth > innerHeight) { ok(); return; }
    let z = 0;
    const bit = () => { clearTimeout(z); removeEventListener('resize', bak); ok(); };
    const bak = () => { if (innerWidth > innerHeight) bit(); };
    z = setTimeout(bit, ms);
    addEventListener('resize', bak);
  });
}
function yonVer(yon) {
  if (Tel && Tel.yon) { try { Tel.yon(yon); } catch (e) { /* eski sürüm */ } return; }
  if (yon === 'dik') { try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* desteklenmiyor */ } }
}
async function oyunaGir() {
  if (giriliyor) return;
  giriliyor = true;
  try {
    Ses.hazirla(); Ses.acik = ayar.ses;
    tamEkran(); uyanikTut();
    if (Tel && Tel.yon) { yonVer('yatay'); await yatayBekle(1500); }
    boyutla();
    bolum = BOLUMLER.find((b) => b.id === ayar.bolum) || BOLUMLER[0];
    Z = ZORLUK[ayar.zorluk] || ZORLUK[3];
    arkaYenile();
    oyunculariKur(ayar.oyuncu);
    alg.kisiSayisi(ayar.oyuncu);
    turNo = 0; gecen = 0; toplam = (TEST_SN || ayar.sure * 60) * 1000;
    TUR_MS = turSuresi(1); SONUC_MS = sonucSuresi(TUR_MS); sonTurMu = false;
    fotolar.forEach((f) => URL.revokeObjectURL(f.url)); fotolar = []; fotoSay = 0; turKayit = [];
    engeller = []; turSonucu = null; duraklatildi = false; donmaBasi = 0; sonucBasi = 0;
    puanCipleriKur();
    $('hudBolum').textContent = bolum.ad;
    kurulumBaslat();
    Ses.ortamBaslat(bolum.ses);
  } finally { giriliyor = false; }
}
function kurulumBaslat() {
  durum = 'kurulum'; Muzik.durdur(); buyukSayac('');
  const N = oyuncular.length;
  $('kurCipler').innerHTML = oyuncular.map((o) => `<div class="cip" data-no="${o.no}"><span class="no" style="background:${o.renk}">${o.no}</span><span>bekleniyor</span></div>`).join('');
  $('kurBaslik').innerHTML = `${N === 1 ? 'Kameranın karşısına geç' : `${N} kişi kameranın karşısına geçsin`} <em style="color:${Z.renk}">· Zorluk: ${Z.ad}</em>`;
  kurKameraYazi();
  goster('kurulum');
  const iz = akis && akis.getVideoTracks()[0];
  if (!iz || iz.readyState !== 'live') kameraAc().catch((e) => hataYaz('kamera: ' + ((e && e.name) || e)));
}
function kurKameraYazi() { $('kurKamera').querySelector('span').textContent = ayar.kamera === 'user' ? 'Ön kamera' : 'Arka kamera'; }
function kurulumGuncelle() {
  const N = oyuncular.length, gorulen = Math.min(N, sonOzetler.length);
  document.querySelectorAll('#kurCipler .cip').forEach((el, i) => {
    const tamam = i < gorulen;
    if (el.classList.contains('tamam') !== tamam) { el.classList.toggle('tamam', tamam); el.lastElementChild.textContent = tamam ? 'göründü' : 'bekleniyor'; }
  });
}
/** BAŞLAT: örnek engeller ve panel kalkar, 5 saniyelik geri sayım başlar (oyuncular yerine geçer). */
function basliyor(now) {
  if (durum !== 'kurulum') return;
  durum = 'basliyor'; basliyorBasi = now; sonSayac = -1;
  goster('hud');
  $('sayac').classList.add('gizli'); $('fotoHap').classList.add('gizli');
  $('hudTur').textContent = 'Hazırlan';
  hudGuncelle();
  Muzik.baslat(bolum.id, turSuresi(1));
}
function buyukSayac(yazi, kucuk = false) {
  const b = $('buyukSayac');
  if (!yazi) { b.classList.add('gizli'); b.innerHTML = ''; return; }
  b.classList.remove('gizli'); b.classList.toggle('kucuk', kucuk);
  b.innerHTML = `<span>${yazi}</span>`;
}
function turBaslat(now) {
  if (turNo > 0 && turKayit[turNo - 1]) turKayit[turNo - 1].sonucOlculen = Math.round(now - sonucBasi);
  turNo++;
  TUR_MS = turSuresi(turNo); SONUC_MS = sonucSuresi(TUR_MS);
  sonTurMu = toplam - gecen <= TUR_MS + SONUC_MS;
  durum = 'tur'; turBasi = now; sonTik = -1; turSonucu = null;
  engelleriKur();
  $('sayac').classList.remove('gizli', 'son'); $('fotoHap').classList.add('gizli');
  $('hudTur').textContent = `Tur ${turNo}`;
  turKayit.push({ tur: turNo, T: TUR_MS, R: Math.round(SONUC_MS), engel: engeller.length, rOrt: engeller.length ? +(engeller.reduce((a, e) => a + e.r, 0) / engeller.length / H).toFixed(4) : 0, turOlculen: 0, sonucOlculen: 0 });
  Muzik.hiz(TUR_MS);
  Ses.geliyor();
}
function fotoCek(now) {
  if (turKayit[turNo - 1]) turKayit[turNo - 1].turOlculen = Math.round(now - turBasi);
  const k = kapsa();
  const fw = Math.min(k.vw, 960), fh = Math.round(fw * k.vh / k.vw);
  if (kaynakT.width !== fw || kaynakT.height !== fh) { kaynakT.width = fw; kaynakT.height = fh; }
  kyc.drawImage(video, 0, 0, fw, fh);
  let maske = null, ozetler = [];
  try { maske = alg.maske(kaynakT, k.vw, k.vh); } catch (e) { hataYaz('foto maske: ' + e.message); }
  try { ozetler = alg.noktalar(kaynakT, k.vw, k.vh).map((l) => pozOzet(l, k)); } catch (e) { hataYaz('foto poz: ' + e.message); }
  const at = eslestir(ozetler, now);
  const iskeletler = oyuncular.map((o, i) => {
    if (at[i] >= 0) { const z = ozetler[at[i]]; o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; return z.n; }
    return now - o.gorulme < 600 ? o.nokta : null;
  });
  const mw = alg.mw, mh = alg.mh;
  // puan ham maskeden (o karenin kendisi, 0,5 eşik)
  const sonuc = maske ? puanla(maske, mw, mh, k, iskeletler) : oyuncular.map((o) => ({ durum: 'yok', puan: 0, carpismalar: [], etiket: o.bas }));
  // sabit sahne: canlı görüntüyle aynı yumuşak kenar ve gölge
  fc.drawImage(arkaT, 0, 0);
  if (bolum.anim) bolum.anim(fc, W, H, now / 1000);
  if (maske) {
    maskeyiYaz(maske, mw, mh, fMaskeT, fmc, false);
    kisiOlustur(kaynakT, fMaskeT, k, fKisiT, fkc, fGolgeT, fgc);
    golgeCiz(fc, fGolgeT, k);
    fc.drawImage(fKisiT, 0, 0);
  }
  for (const e of engeller) bolgeCiz(fc, e, 1, now / 1000, false);
  for (const e of engeller) engelCiz(fc, e.tur, e.x, e.y, e.r * 0.92, now / 1000 + e.faz);
  // puanları işle
  sonuc.forEach((r, i) => {
    const o = oyuncular[i];
    o.puan += r.puan;
    if (r.puan > 0) o.kacis++;
    if (r.carpismalar.length) o.carpma++;
    if (r.durum !== 'yok') o.enIyi = Math.max(o.enIyi, r.puan);
  });
  turSonucu = sonuc;
  durum = 'sonuc'; sonucBasi = now; sarsinti = 1;
  $('sayac').classList.add('gizli'); $('fotoHap').classList.remove('gizli');
  Ses.deklansor(); Muzik.egil();
  const olc = SONUC_MS / 2400;
  setTimeout(() => {
    if (sonuc.some((r) => r.carpismalar.length)) Ses.carpma();
    if (sonuc.some((r) => r.puan > 0)) setTimeout(() => Ses.kacis(), 120 * olc);
  }, 220 * olc);
  // bellek dolmasın: ilk 12 tur hep, sonra her 3 turda bir; en çok 40 fotoğraf
  if ((turNo <= FOTO_ILK || turNo % 3 === 0) && fotoSay < FOTO_EN_FAZLA) { fotoSay++; kaydet(); }
}
function kaydet() {
  const kw = Math.min(W, 1024), kh = Math.round(kw * H / W);
  kayitT.width = kw; kayitT.height = kh;
  krc.save(); krc.scale(kw / W, kh / H);
  krc.drawImage(fotoT, 0, 0);
  sonucKatmani(krc, 9999, true);
  krc.restore();
  krc.font = `700 ${Math.round(kh * 0.032)}px "Space Grotesk", sans-serif`;
  krc.fillStyle = 'rgba(11,16,32,0.75)';
  const yazi = `Engelden Kaç · ${bolum.ad} · ${Z.ad} · Tur ${turNo}`;
  const yw = krc.measureText(yazi).width;
  krc.beginPath(); krc.roundRect(kh * 0.02, kh * 0.92, yw + kh * 0.04, kh * 0.06, kh * 0.015); krc.fill();
  krc.fillStyle = '#F1F5F9'; krc.textBaseline = 'middle'; krc.fillText(yazi, kh * 0.04, kh * 0.95);
  const tur = turNo, ozet = turSonucu.map((r) => r.puan);
  kayitT.toBlob((b) => { if (b) fotolar.push({ blob: b, url: URL.createObjectURL(b), tur, ozet }); }, 'image/jpeg', 0.84);
}
function turSonuGuncelle(now) {
  if (now - sonucBasi < SONUC_MS) return;
  if (gecen >= toplam) { if (turKayit[turNo - 1]) turKayit[turNo - 1].sonucOlculen = Math.round(now - sonucBasi); oyunBitti(); }
  else turBaslat(now);
}

// ------------------------------------------------------------ çizim
function etiketCiz(c, x, y, renk, yazi, alfa = 1) {
  const r = H * 0.032;
  c.save(); c.globalAlpha = alfa;
  c.beginPath(); c.moveTo(x - r * 0.45, y + r * 0.8); c.lineTo(x, y + r * 1.45); c.lineTo(x + r * 0.45, y + r * 0.8); c.fillStyle = renk; c.fill();
  c.beginPath(); c.arc(x, y, r, 0, TAM); c.fillStyle = renk; c.fill();
  c.lineWidth = r * 0.16; c.strokeStyle = '#0B1020'; c.stroke();
  c.fillStyle = '#0B1020'; c.font = `700 ${Math.round(r * 1.2)}px "Space Grotesk", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(yazi, x, y + r * 0.06);
  c.restore();
}
function oyuncuEtiketleri(c, now) {
  if (durum === 'kurulum' || durum === 'basliyor') {
    // geçici numaralar: soldan sağa (geri sayımın sonunda bu sırayla verilir)
    const oz = sonOzetler.slice().sort((a, b) => a.merkez.x - b.merkez.x);
    oz.forEach((z, i) => {
      const var_ = i < oyuncular.length;
      etiketCiz(c, z.bas.x, sinir(z.bas.y - H * 0.075, H * 0.05, H * 0.9), var_ ? RENK[i] : '#F1F5F9', var_ ? String(i + 1) : '?', var_ ? 0.85 : 0.6);
    });
    return;
  }
  for (const o of oyuncular) {
    if (!o.bas) continue;
    const hedef = { x: o.bas.x, y: o.bas.y - H * 0.075 };
    if (!o.gBas) o.gBas = { ...hedef };
    o.gBas.x += (hedef.x - o.gBas.x) * 0.35; o.gBas.y += (hedef.y - o.gBas.y) * 0.35;
    const kayip = now - o.gorulme > 1200;
    etiketCiz(c, o.gBas.x, sinir(o.gBas.y, H * 0.05, H * 0.9), o.renk, kayip ? '?' : String(o.no), kayip ? 0.45 : 1);
  }
}
const ETIKET = { uzak: 'uzağa kaçtı', yakin: 'son anda kaçtı', carpti: 'çarptı', ucuna: 'ucuna değdi', yok: 'görünmedi' };
function yaziKutusu(c, bas, ana, alt, renk, cerceve, olcek) {
  const fh = H * 0.065 * olcek, ah = H * 0.03 * olcek;
  c.font = `700 ${Math.round(fh)}px "Space Grotesk", sans-serif`;
  const w1 = c.measureText(ana).width;
  c.font = `600 ${Math.round(ah)}px Inter, sans-serif`;
  const w2 = c.measureText(alt).width;
  const w = Math.max(w1, w2) + H * 0.05, h = fh + ah + H * 0.035;
  const ust = H * 0.13;
  // başın üstüne koy; yer yoksa yüzü kapatmasın diye başın yanına
  let x = bas.x, y = bas.y - H * 0.05 - h / 2;
  if (y - h / 2 < ust) { y = bas.y + h * 0.35; x = bas.x + (bas.x < W / 2 ? 1 : -1) * (w / 2 + H * 0.11); }
  x = sinir(x, w / 2 + 6, W - w / 2 - 6); y = sinir(y, h / 2 + ust, H - h / 2 - H * 0.08);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = H * 0.03;
  c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, H * 0.022); c.fillStyle = 'rgba(11,16,32,0.92)'; c.fill();
  c.shadowBlur = 0; c.lineWidth = Math.max(2, H * 0.005); c.strokeStyle = cerceve; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = `700 ${Math.round(fh)}px "Space Grotesk", sans-serif`; c.fillStyle = renk;
  c.fillText(ana, x, y - h / 2 + H * 0.012 + fh * 0.88);
  c.font = `600 ${Math.round(ah)}px Inter, sans-serif`; c.fillStyle = '#CBD5E1';
  c.fillText(alt, x, y + h / 2 - H * 0.016);
  c.restore();
}
function sonucKatmani(c, t, sabit) {
  if (!turSonucu) return;
  const ts = t / 1000;
  const olc = SONUC_MS / 2400;   // sonuç süresi kısaldıkça yazılar da daha çabuk gelir
  turSonucu.forEach((r, i) => {
    const o = oyuncular[i];
    const gecikme = i * 160 * olc, a = sabit ? 1 : sinir((t - 250 * olc - gecikme) / (220 * olc), 0, 1);
    if (a <= 0) return;
    for (const h of r.carpismalar) {
      c.save(); c.globalAlpha = a;
      c.beginPath(); c.arc(h.e.x, h.e.y, h.e.r, 0, TAM);
      c.lineWidth = Math.max(4, h.e.r * (0.08 + (sabit ? 0 : 0.03 * Math.sin(ts * 14)))); c.strokeStyle = '#EF4444'; c.stroke();
      c.beginPath(); c.arc(h.x, h.y, H * 0.022, 0, TAM); c.fillStyle = '#EF4444'; c.fill();
      c.lineWidth = H * 0.006; c.strokeStyle = '#fff'; c.stroke();
      c.restore();
    }
    if (r.cizgi) {
      c.save(); c.globalAlpha = a;
      c.setLineDash([H * 0.02, H * 0.014]);
      c.lineWidth = H * 0.012; c.strokeStyle = '#0B1020'; c.beginPath(); c.moveTo(r.cizgi.x1, r.cizgi.y1); c.lineTo(r.cizgi.x2, r.cizgi.y2); c.stroke();
      c.lineWidth = H * 0.006; c.strokeStyle = o.renk; c.stroke(); c.setLineDash([]);
      for (const [x, y] of [[r.cizgi.x1, r.cizgi.y1], [r.cizgi.x2, r.cizgi.y2]]) { c.beginPath(); c.arc(x, y, H * 0.012, 0, TAM); c.fillStyle = o.renk; c.fill(); c.lineWidth = H * 0.005; c.strokeStyle = '#0B1020'; c.stroke(); }
      c.restore();
    }
    if (!r.etiket) return;   // hiç görünmeyen oyuncunun puanı yalnızca üstteki puan kutusunda
    const yer = r.etiket;
    const olcek = sabit ? 1 : (a < 1 ? 0.6 + 0.4 * a + Math.sin(a * Math.PI) * 0.15 : 1);
    const ana = r.durum === 'yok' ? '0' : r.puan > 0 ? `+${r.puan}` : `−${Math.abs(r.puan)}`;
    const renk = r.puan > 0 ? '#5EEAD4' : r.puan < 0 ? '#FDBA74' : '#CBD5E1';
    c.save(); c.globalAlpha = a;
    yaziKutusu(c, yer, ana, `${o.no}. oyuncu ${ETIKET[r.durum]}`, renk, o.renk, olcek);
    c.restore();
  });
}
function ciz(now) {
  const oz = donmaBasi || now;   // oyun durunca engeller ve yazılar da yerinde durur
  const ts = oz / 1000;
  sc.save();
  if (durum === 'sonuc') {
    if (sarsinti > 0 && !donmaBasi) { sc.translate((Math.random() - 0.5) * H * 0.02 * sarsinti, (Math.random() - 0.5) * H * 0.02 * sarsinti); sarsinti = Math.max(0, sarsinti - 0.08); }
    sc.drawImage(fotoT, 0, 0);
    const t = oz - sonucBasi, flas = 260 * SONUC_MS / 2400;
    sonucKatmani(sc, t, false);
    if (t < flas) { sc.fillStyle = `rgba(255,255,255,${0.85 * (1 - t / flas)})`; sc.fillRect(-20, -20, W + 40, H + 40); }
    sc.restore();
    return;
  }
  sc.drawImage(arkaT, 0, 0);
  if (bolum.anim) bolum.anim(sc, W, H, now / 1000);
  // kişi katmanı hazır değilse (kamera yeni açıldı) eski kare ya da odanın kendisi asla gösterilmez
  if (kisiHazir) { golgeCiz(sc, golgeT, golgeK); sc.drawImage(kisiT, 0, 0); }
  if (durum === 'kurulum') ornekEngeller(sc, now / 1000);
  if (durum === 'tur') engelleriCiz(sc, oz - turBasi, ts);
  oyuncuEtiketleri(sc, now);
  sc.restore();
}

// ------------------------------------------------------------ göstergeler
function puanCipleriKur() {
  $('puanlar').innerHTML = oyuncular.map((o) => `<div class="puan hud-kutu"><span class="no" style="background:${o.renk}">${o.no}</span><b id="puan${o.no}">0</b></div>`).join('');
}
function dk(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
let sonHud = '';
function hudGuncelle() {
  const kalan = Math.max(0, toplam - gecen);
  const sonTur = kalan <= 0 || ((durum === 'tur' || durum === 'sonuc') && sonTurMu);
  const imza = `${dk(kalan)}|${sonTur}`;
  $('sureDolu').style.width = `${(kalan / toplam) * 100}%`;
  if (imza !== sonHud) { sonHud = imza; $('sureSayi').textContent = dk(kalan); $('sureYazi').textContent = sonTur ? 'Son tur!' : 'Kalan süre'; }
  for (const o of oyuncular) {
    if (o.gosterPuan !== o.puan) {
      const fark = o.puan - o.gosterPuan;
      o.gosterPuan += Math.sign(fark) * Math.max(1, Math.round(Math.abs(fark) * 0.15));
      if (Math.sign(o.puan - o.gosterPuan) !== Math.sign(fark)) o.gosterPuan = o.puan;
      const el = $(`puan${o.no}`); if (el) el.textContent = o.gosterPuan;
    }
  }
}
/** Sayaç her turda 3-2-1 sayar; her sayı T/3 sürer (T=1 sn'de üçü bir saniyede geçer). */
function sayacGuncelle(now) {
  const t = now - turBasi, kalan = Math.max(0, TUR_MS - t);
  const sn = sinir(3 - Math.floor(t / (TUR_MS / 3)), 1, 3);
  if (sn !== sonTik) {
    sonTik = sn; $('sayacSayi').textContent = sn; $('sayac').classList.toggle('son', sn === 1);
    Ses.tik(sn === 1);
  }
  $('sayacHalka').style.strokeDashoffset = String(232.5 * (1 - kalan / TUR_MS));
  $('sayacHalka').style.stroke = sn === 1 ? '#F87171' : '#22D3EE';
}

// ------------------------------------------------------------ ana döngü
function zamaniKaydir(fark) { turBasi += fark; sonucBasi += fark; basliyorBasi += fark; }
function dongu(now) {
  requestAnimationFrame(dongu);
  donguSay++;
  const dt = Math.min(400, now - (sonZaman || now)); sonZaman = now;   // oyun saati gerçek zamanla gider (uzun takılmalar sayılmaz)
  kareTakip(now);
  if (!kameraGerekli()) { kameraUyari(false); donmaBasi = 0; return; }
  kameraBekci(now);
  const kamDur = kameraSorunlu(now);
  kameraUyari(kamDur && !acikPencere);
  // kamera kesildiyse oyun kendiliğinden bekler (pencere açmadan); kareler gelince kaldığı yerden sürer
  const durgun = duraklatildi || kamDur;
  if (durgun) { if (!donmaBasi) donmaBasi = now; }
  else if (donmaBasi) { zamaniKaydir(now - donmaBasi); donmaBasi = 0; }
  Muzik.duraklat(durgun);
  if (!durgun) {
    kareIsle(now);
    if (durum === 'kurulum') kurulumGuncelle();
    else if (durum === 'basliyor') {
      const t = now - basliyorBasi, n = 5 - Math.floor(t / 1000);
      if (n !== sonSayac) { sonSayac = n; if (n >= 1) { buyukSayac(String(n)); Ses.tik(n === 1); } else { buyukSayac('BAŞLA!', true); Ses.tik(true); } }
      if (t >= BASLA_MS + 500) { buyukSayac(''); oyunculariAta(now); turBaslat(now); }
    } else if (durum === 'tur') {
      gecen += dt; sayacGuncelle(now);
      if (now - turBasi >= TUR_MS) fotoCek(now);
    } else if (durum === 'sonuc') {
      gecen += dt; turSonuGuncelle(now);
    }
    if (durum !== 'kurulum' && durum !== 'bitti' && durum !== 'menu') hudGuncelle();
  }
  if (kameraGerekli()) ciz(now);
  if (HATA_GOSTER) {
    fpsSay++;
    if (now - fpsZaman > 1000) { fps = fpsSay; fpsSay = 0; fpsZaman = now; }
    hataYaz(null);
  }
}

// ------------------------------------------------------------ duraklatma / bitiş
function durdur() {
  if (duraklatildi || !['basliyor', 'tur', 'sonuc'].includes(durum)) return;
  duraklatildi = true; if (!donmaBasi) donmaBasi = performance.now();
  Ses.ortamKis(true); Muzik.duraklat(true);
  pencere({
    baslik: 'Oyun durdu', yazi: `${bolum.ad} · ${turNo ? `Tur ${turNo}` : 'Hazırlık'} · kalan süre ${dk(toplam - gecen)}`,
    dugmeler: [
      { yazi: 'Devam et', tur: 'ana', is: devamEt },
      { yazi: 'Oyunu bitir, sonuçları göster', tur: 'ikinci', is: () => { devamEt(); oyunBitti(); } },
      { yazi: 'Ana menüye dön', tur: 'tehlike', is: () => { devamEt(); menuyeDon(); } },
    ],
    kapaninca: devamEt,
  });
}
function devamEt() {
  if (!duraklatildi) return;
  duraklatildi = false; sonZaman = 0;   // zaman kaydırma döngüde yapılır (kamera da beklenir)
  Ses.ortamKis(false);
}
function oyunBitti() {
  durum = 'bitti'; buyukSayac(''); donmaBasi = 0; kameraUyari(false);
  Muzik.durdur(); Ses.ortamDur(); Ses.bitis();
  const sirali = oyuncular.slice().sort((a, b) => b.puan - a.puan);
  const N = oyuncular.length;
  let baslik;
  if (N === 1) baslik = `Toplam puanın: ${sirali[0].puan}`;
  else if (sirali[0].puan === sirali[1].puan) baslik = 'Berabere!';
  else baslik = `${sirali[0].no}. oyuncu kazandı!`;
  $('kazananYazi').textContent = baslik;
  $('zorlukYazi').innerHTML = `Zorluk: <b style="color:${Z.renk}">${Z.ad}</b> · ${bolum.ad}`;
  let yer = 0, onceki = null;
  $('sira').innerHTML = sirali.map((o, i) => {
    if (o.puan !== onceki) { yer = i + 1; onceki = o.puan; }
    return `<div class="sira-satir ${yer === 1 && N > 1 ? 'bir' : ''}"><span class="yer">${yer}.</span><span class="no" style="background:${o.renk}">${o.no}</span>
      <span class="ad">${o.no}. oyuncu<small>${o.kacis} kaçış · ${o.carpma} çarpma${o.enIyi > -Infinity ? ` · en iyi tur ${o.enIyi > 0 ? '+' : ''}${o.enIyi}` : ''}</small></span>
      <span class="top">${o.puan}</span></div>`;
  }).join('');
  setTimeout(fotolariGoster, 250);
  goster('sonuc');
}
function fotolariGoster() {
  const k = $('fotolar');
  if (!fotolar.length) { k.innerHTML = '<div class="bos-foto">Bu oyunda fotoğraf çekilmedi.</div>'; $('hepsiniKaydet').classList.add('gizli'); return; }
  $('hepsiniKaydet').classList.remove('gizli');
  fotolar.sort((a, b) => a.tur - b.tur);
  k.style.setProperty('--oran', (W / H).toFixed(3));
  k.innerHTML = fotolar.map((f, i) => `<button type="button" data-i="${i}"><img src="${f.url}" alt="Tur ${f.tur}" loading="lazy"><span>Tur ${f.tur}</span></button>`).join('');
}
function menuyeDon() {
  durum = 'menu'; duraklatildi = false; donmaBasi = 0; buyukSayac(''); kameraUyari(false);
  Muzik.durdur(); Ses.ortamDur();
  yonVer('dik');
  goster('menu');
  ciziminArdindan(() => guvenli(guncellemeBak));
}

// ------------------------------------------------------------ fotoğraflar
let fotoIndeks = 0;
function fotoAc(i) { fotoIndeks = sinir(i, 0, fotolar.length - 1); $('fotoBuyukImg').src = fotolar[fotoIndeks].url; $('fotoBuyuk').classList.add('acik'); }
function fotoKapat() { $('fotoBuyuk').classList.remove('acik'); }
function base64(blob) { return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.readAsDataURL(blob); }); }
function tarih() { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; }
async function fotoKaydetListe(liste) {
  if (!liste.length) return;
  const ad = (f, i) => `EngeldenKac_${tarih()}_tur${f.tur}_${i}.jpg`;
  if (Tel && Tel.fotoKaydet) {
    let tamam = 0;
    for (let i = 0; i < liste.length; i++) { const b = await base64(liste[i].blob); if (Tel.fotoKaydet(b, ad(liste[i], i)) === 'ok') tamam++; }
    bildir(tamam === liste.length ? `${tamam} fotoğraf galeriye kaydedildi` : `${tamam}/${liste.length} fotoğraf kaydedildi`);
    return;
  }
  const dosyalar = liste.map((f, i) => new File([f.blob], ad(f, i), { type: 'image/jpeg' }));
  if (navigator.canShare && navigator.canShare({ files: dosyalar })) {
    try { await navigator.share({ files: dosyalar, title: 'Engelden Kaç' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  for (const f of dosyalar) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
    await new Promise((r) => setTimeout(r, 250));
  }
  bildir('Fotoğraflar indirildi');
}

// ------------------------------------------------------------ pencereler
let acikPencere = null;
function pencere({ baslik, yazi = '', icerik = '', dugmeler = [], kapaninca = null, zorunlu = false, genis = false }) {
  pencereKapat(true);
  const kap = document.createElement('div');
  kap.className = 'orta-pencere';
  kap.innerHTML = `<div class="kart${genis ? ' genis' : ''}" role="dialog" aria-modal="true"><h2>${baslik}</h2>${yazi ? `<p>${yazi}</p>` : ''}${icerik}</div>`;
  const pd = document.createElement('div'); pd.className = 'pd';
  (kap.querySelector('.pd-yeri') || kap.querySelector('.kart')).appendChild(pd);
  for (const d of dugmeler) {
    const b = document.createElement('button'); b.type = 'button'; b.className = `dugme ${d.tur || 'ikinci'}`; b.textContent = d.yazi;
    b.onclick = () => { Ses.dokun(); pencereKapat(true); d.is && d.is(); };
    pd.appendChild(b);
  }
  $('pencereler').appendChild(kap);
  acikPencere = { kap, kapaninca, zorunlu };
  return kap;
}
function pencereKapat(sessiz = false) {
  if (!acikPencere) return false;
  const p = acikPencere; acikPencere = null; p.kap.remove();
  if (!sessiz && p.kapaninca) p.kapaninca();
  return true;
}
function yardim() {
  pencere({
    baslik: 'Nasıl oynanır?', genis: true,
    icerik: `<div class="iki-sutun"><ul class="yardim-liste">
      <li><b class="n">1</b><span>Telefonu yan çevir, bir yere dik koy. Ekran size baksın.</span></li>
      <li><b class="n">2</b><span>BAŞLAT'a basın, 5 saniyede 2-3 adım geri çekilin. Herkes boydan görünsün.</span></li>
      <li><b class="n">3</b><span>Engeller her turda başka yere düşer. Sayaç bitmeden kırmızı halkadan kaçın; turlar gittikçe hızlanır.</span></li>
      <li><b class="n">4</b><span>Süre bitince fotoğraf çekilir, puanlar o fotoğrafa göre verilir.</span></li>
      <li><b class="n">5</b><span>Zorluk menüden seçilir: 1 en yavaş (küçük çocuklar için), 5 en hızlı.</span></li>
    </ul>
    <div class="pd-yeri" style="display:flex;flex-direction:column;gap:10px"><div class="puan-tablo">
      <span>Engelden çok uzağa kaçış</span><b class="arti">+80'e kadar</b>
      <span>Son anda kaçış</span><b class="arti">+5'ten başlar</b>
      <span>Engelin ucuna değme</span><b class="eksi">−10</b>
      <span>Engelin ortasına çarpma</span><b class="eksi">−50'ye kadar</b>
      <span>Kameradan çıkma</span><b>0</b>
    </div>
    <p style="font-size:12px">Birden fazla engele çarpan, her biri için ayrı puan kaybeder.${Tel && Tel.surum ? ` · Sürüm ${Tel.surum()}` : ''}</p></div></div>`,
    dugmeler: [{ yazi: 'Anladım', tur: 'ana' }],
  });
}

// ------------------------------------------------------------ zorunlu güncelleme (telefon uygulaması)
let gPencere = null, gZaman = 0, gKurIstendi = false, gGosterilen = 0, gSonAsama = -1;
function guncellemeBak() {
  if (!Tel || !Tel.guncelDurum || gPencere || durum !== 'menu') return;
  let d; try { d = JSON.parse(Tel.guncelDurum()); } catch (e) { return; }
  if (d && d.asama > 0) { try { guncelPencereAc(); } catch (e) { hataYaz('güncelleme: ' + e.message); } }
}
function guncelPencereAc() {
  gKurIstendi = false; gGosterilen = 0; gSonAsama = -1;
  const kap = pencere({
    baslik: 'Güncelleniyor', zorunlu: true, genis: true,
    icerik: `<div class="iki-sutun">
      <div style="display:flex;flex-direction:column;gap:12px"><p id="gAlt"></p>
        <div class="yuzde" id="gYuzde" style="font-size:46px"><small>%</small>0</div>
        <div class="cubuk"><i id="gCubuk" style="transition:width .15s"></i></div>
        <p id="gNot"></p></div>
      <div style="display:flex;flex-direction:column;gap:10px"><div class="adimlar">
        <div class="adim" id="gA1"><b>1</b><span>İndiriliyor</span><span id="gA1s">sırada</span></div>
        <div class="adim" id="gA2"><b>2</b><span>Kuruluyor</span><span id="gA2s">sırada</span></div>
        <div class="adim" id="gA3"><b>3</b><span>Yeniden açılıyor</span><span id="gA3s">sırada</span></div>
      </div>
      <button type="button" class="dugme ana gizli" id="gDugme"></button></div></div>`,
  });
  gPencere = kap;
  kap.querySelector('#gDugme').onclick = () => {
    const a = gSonAsama;
    if (a === 4) Tel.guncelIzin(); else if (a === 6) { Tel.guncelTekrar(); gKurIstendi = false; } else Tel.guncelIlerlet();
  };
  try { Tel.guncelIlerlet(); } catch (e) { /* sonra tekrar */ }
  clearInterval(gZaman);
  gZaman = setInterval(guncelTazele, 200);
  guncelTazele();
}
function guncelTazele() {
  if (!gPencere) return;
  let d; try { d = JSON.parse(Tel.guncelDurum()); } catch (e) { return; }
  const q = (s) => gPencere.querySelector(s);
  if (d.asama === 0) { clearInterval(gZaman); pencereKapat(true); gPencere = null; return; }
  let hedef = gGosterilen;
  if (d.asama === 1) hedef = d.toplam > 0 ? 80 * d.inen / d.toplam : Math.min(60, hedef + 0.3);
  else if (d.asama === 2) hedef = d.kuruluyor ? 80 + 19 * Math.max(d.kurOran, Math.min(1, (hedef - 80) / 19 + 0.01)) : 80;
  else if (d.asama === 3) hedef = 90;
  else if (d.asama === 4 || d.asama === 5) hedef = 80;
  gGosterilen = hedef < gGosterilen - 25 ? hedef : Math.max(gGosterilen, Math.min(99, gGosterilen + Math.max(0.3, (hedef - gGosterilen) * 0.25)));
  const y = Math.round(Math.min(99, gGosterilen));
  q('#gYuzde').innerHTML = `<small>%</small>${y}`; q('#gCubuk').style.width = `${y}%`;
  const mb = (b) => Math.max(0, Math.round(b / 1048576));
  q('#gA1s').textContent = d.asama === 1 ? (d.toplam ? `${mb(d.inen)} / ${mb(d.toplam)} MB` : 'başlıyor') : 'tamam';
  if (d.asama === 2 && !d.kuruluyor && !gKurIstendi) { gKurIstendi = true; try { Tel.guncelIlerlet(); } catch (e) { /* tekrar */ } }
  if (d.asama === gSonAsama) return;
  gSonAsama = d.asama;
  q('#gAlt').textContent = `Engelden Kaç · sürüm ${d.eski} → ${d.yeni}`;
  const set = (id, s) => { const el = q(id); el.className = `adim ${s}`; };
  const dugme = q('#gDugme'); dugme.classList.add('gizli');
  const not = q('#gNot');
  if (d.asama === 1) { set('#gA1', 'simdi'); set('#gA2', ''); set('#gA3', ''); q('#gA2s').textContent = 'sırada'; not.textContent = 'Bir şeye dokunmana gerek yok, kendiliğinden ilerler.'; }
  else if (d.asama === 2) { set('#gA1', 'bitti'); set('#gA2', 'simdi'); set('#gA3', ''); q('#gA2s').textContent = 'kuruluyor'; not.textContent = 'Kurulunca oyun kendiliğinden yeniden açılır.'; }
  else if (d.asama === 3) {
    set('#gA1', 'bitti'); set('#gA2', 'simdi'); q('#gA2s').textContent = 'onay bekliyor';
    not.textContent = 'Telefonun açtığı pencerede "Güncelle"ye bas.'; dugme.textContent = 'Güncelle penceresini aç'; dugme.classList.remove('gizli');
  } else if (d.asama === 4) {
    set('#gA1', 'bitti'); set('#gA2', 'simdi'); q('#gA2s').textContent = 'izin gerekli';
    not.textContent = 'Telefon bir kez izin istiyor: açılan ekranda "Bu kaynaktan izin ver"i aç, sonra geri dön.'; dugme.textContent = 'İzin ver'; dugme.classList.remove('gizli');
  } else if (d.asama === 6) {
    set(d.hazir ? '#gA2' : '#gA1', 'hata');
    not.textContent = `Olmadı: ${d.hata || 'bilinmeyen sebep'}. İnternetini kontrol edip tekrar dene.`; dugme.textContent = 'Tekrar dene'; dugme.classList.remove('gizli');
  }
}
function guncellendiMi() {
  if (!Tel || !Tel.kutla) return;
  let s = '', not = '';
  try { s = Tel.kutla(); } catch (e) { return; }
  if (!s) return;
  try { not = Tel.kutlaNot ? Tel.kutlaNot() : ''; } catch (e) { not = ''; }
  pencere({
    baslik: 'Güncellendi ✓',
    icerik: `<div class="yuzde" style="color:var(--vurgu)"><small>%</small>100</div><div class="cubuk"><i style="width:100%"></i></div>
      <p>Engelden Kaç sürüm ${s} kuruldu.${not ? `<br><br>${not}` : ''}</p>`,
    dugmeler: [{ yazi: 'Tamam', tur: 'ana' }],
  });
}

// ------------------------------------------------------------ menü
function menuKur() {
  const sec = (kap, deger, fn) => {
    $(kap).querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-pressed', String(String(deger) === b.dataset.v));
      b.onclick = () => { Ses.dokun(); fn(b.dataset.v); menuKur(); };
    });
  };
  sec('sureSec', ayar.sure, (v) => { ayar.sure = Number(v); ayarKaydet(); });
  sec('oyuncuSec', ayar.oyuncu, (v) => { ayar.oyuncu = Number(v); ayarKaydet(); });
  sec('zorlukSec', ayar.zorluk, (v) => { ayar.zorluk = Number(v); ayarKaydet(); });
  const z = ZORLUK[ayar.zorluk];
  $('zorlukAd').textContent = z.ad; $('zorlukAd').style.color = z.renk; $('zorlukAciklama').textContent = z.yazi;
  document.querySelectorAll('.bolum').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === ayar.bolum)));
  $('kameraDugme').setAttribute('aria-label', ayar.kamera === 'user' ? 'Ön kamera (değiştir)' : 'Arka kamera (değiştir)');
  $('kameraDugme').querySelector('i').textContent = ayar.kamera === 'user' ? 'ön' : 'arka';
  $('sesDugme').setAttribute('aria-label', ayar.ses ? 'Ses açık' : 'Ses kapalı');
  $('sesDugme').classList.toggle('kapali', !ayar.ses);
  $('sesDugme').querySelector('.dalga').style.display = ayar.ses ? '' : 'none';
  $('sesDugme').querySelector('.carpi').style.display = ayar.ses ? 'none' : '';
}
function bolumKartlari() {
  const kw = 360, kh = 200;
  $('bolumler').innerHTML = BOLUMLER.map((b) => {
    const t = arkaPlanTuvali(b, kw, kh), c = t.getContext('2d');
    if (b.anim) b.anim(c, kw, kh, 1.3);
    const e = b.engeller[0];
    engelCiz(c, e, kw * 0.53, kh * 0.6, kh * 0.2, 0.4);
    return `<button type="button" class="bolum" data-id="${b.id}"><img src="${t.toDataURL('image/jpeg', 0.82)}" alt=""><span>${b.ad}</span></button>`;
  }).join('');
  document.querySelectorAll('.bolum').forEach((el) => {
    el.onclick = () => { Ses.dokun(); ayar.bolum = el.dataset.id; ayarKaydet(); menuKur(); };
  });
}
async function kameraDegistir() {
  Ses.dokun();
  ayar.kamera = ayar.kamera === 'user' ? 'environment' : 'user'; ayarKaydet(); menuKur(); kurKameraYazi();
  try { await kameraAc(); bildir(ayar.kamera === 'user' ? 'Ön kamera açıldı' : 'Arka kamera açıldı'); } catch (e) { bildir('Kamera değiştirilemedi'); }
}

// ------------------------------------------------------------ yardımcılar
function tamEkran() {
  if (Tel) return;
  const d = document.documentElement;
  const kilitle = () => { try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* desteklenmiyor */ } };
  try {
    if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(kilitle).catch(() => {});
    else if (document.fullscreenElement) kilitle();
  } catch (e) { /* desteklenmiyor */ }
}
let uyanik = null;
async function uyanikTut() {
  if (Tel || !('wakeLock' in navigator)) return;
  try { if (!uyanik) { uyanik = await navigator.wakeLock.request('screen'); uyanik.addEventListener('release', () => { uyanik = null; }); } } catch (e) { /* olmadı */ }
}
let hataSon = '';
function hataYaz(m) {
  if (m) hataSon = m;
  if (!HATA_GOSTER) return;
  let el = $('hataYazi');
  if (!el) { el = document.createElement('div'); el.id = 'hataYazi'; document.body.appendChild(el); }
  const md = Muzik.durum;
  el.textContent = `fps ${fps} · maske ${alg.model} ${alg.segSure.toFixed(1)}ms ${alg.gpu.seg ? 'GPU' : 'CPU'}${FILTRE_VAR ? '' : ' filtresiz'} · poz ${alg.pozSure.toFixed(1)}ms ${alg.gpu.poz ? 'GPU' : 'CPU'} · kişi ${sonOzetler.length} · ${W}x${H} · video ${video.videoWidth}x${video.videoHeight}\n`
    + `tur ${turNo} T ${TUR_MS} R ${Math.round(SONUC_MS)} · müzik ${md.calisiyor ? md.bpm + 'bpm ' + md.katman : 'yok'} · kamera ${kameraYenidenSay}x\n${hataSon}`;
}

// ------------------------------------------------------------ yükleme
function yukAdim(i, durumYazi, sagYazi) {
  const adimlar = document.querySelectorAll('#yukAdimlar .adim');
  adimlar.forEach((a, j) => { a.className = `adim ${j < i ? 'bitti' : j === i ? durumYazi : ''}`; });
  if (sagYazi != null) adimlar[i].lastElementChild.textContent = sagYazi;
  for (let j = 0; j < i; j++) adimlar[j].lastElementChild.textContent = 'tamam';
}
function yukYuzde(oran) {
  const y = Math.round(oran * 100);
  $('yukYuzde').innerHTML = `<small>%</small>${y}`;
  $('yukCubuk').style.width = `${y}%`;
}
let yukHataVar = false;
function yukHata(adim, baslik, yazi, dugmeYazi, is) {
  yukHataVar = true;
  yukAdim(adim, 'hata', 'olmadı');
  $('yukNot').innerHTML = `<b style="color:#FECACA">${baslik}</b><br>${yazi}`;
  const d = $('yukTekrar'); d.textContent = dugmeYazi; d.classList.remove('gizli');
  d.onclick = () => { d.classList.add('gizli'); is(); };
}
function guvenli(fn) { try { fn(); } catch (e) { hataYaz('köprü: ' + ((e && e.message) || e)); } }
/** fn'i ekran bir kez çizildikten sonra çalıştırır (görünmeyen sayfada en geç 600 ms sonra). */
function ciziminArdindan(fn) {
  let oldu = false;
  const bir = () => { if (!oldu) { oldu = true; fn(); } };
  requestAnimationFrame(() => setTimeout(bir, 0));
  setTimeout(bir, 600);
}
let modelHazir = false;
async function yukle() {
  yukHataVar = false;
  goster('yukleme');
  $('yukNot').textContent = 'Bir şeye dokunmana gerek yok, kendiliğinden ilerler.';
  if (!modelHazir) {
    yukAdim(0, 'simdi', 'başlıyor');
    try {
      await alg.yukle((oran, adim) => {
        yukYuzde(oran * 0.92);
        if (adim === 'indir') document.querySelector('#yukAdimlar .adim span:last-child').textContent = `${Math.round(oran / 0.85 * 100)}%`;
        else yukAdim(1, 'simdi', 'hazırlanıyor');
      }, ILK_MODEL);
      modelHazir = true;
    } catch (e) {
      console.error(e);
      yukHata(1, 'Algılayıcı açılamadı', `Sebep: ${(e && e.message) || e}. İnternet yavaşsa ya da telefon eskiyse olabilir.`, 'Tekrar dene', yukle);
      return;
    }
  }
  yukAdim(2, 'simdi', 'izin bekleniyor');
  yukYuzde(0.94);
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('Bu tarayıcı kamerayı açamıyor'), { name: 'Desteklenmiyor' });
    await kameraAc();
  } catch (e) {
    console.error(e);
    if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
      yukHata(2, 'Kamera izni verilmedi', 'Oyun seni kameradan görmeli. İzin verince devam eder.', 'Kameraya izin ver', () => { if (Tel && Tel.kameraIzni) Tel.kameraIzni(); else yukle(); });
    } else if (e && e.name === 'NotFoundError') {
      yukHata(2, 'Kamera bulunamadı', 'Bu cihazda kamera yok ya da başka bir uygulama kullanıyor.', 'Tekrar dene', yukle);
    } else {
      yukHata(2, 'Kamera açılamadı', `Sebep: ${(e && e.message) || e}. Kamerayı kullanan başka uygulamayı kapatıp tekrar dene.`, 'Tekrar dene', yukle);
    }
    return;
  }
  yukAdim(3, '', null);
  yukYuzde(1);
  setTimeout(() => {
    durum = 'menu'; goster('menu'); menuKur();
    // Telefon köprüsüne (Tel) menü ekrana çizildikten SONRA sorulur: köprü yavaş kalsa ya da hata verse bile
    // yükleme ekranında takılı kalınmaz.
    ciziminArdindan(() => { guvenli(guncellendiMi); guvenli(guncellemeBak); });
  }, 350);
}
window.kameraIzniGeldi = () => { if (durum === 'yukleme' && yukHataVar) { $('yukTekrar').classList.add('gizli'); yukle(); } };

// ------------------------------------------------------------ arkaya gitme / geri gelme
// Telefon uygulamasında onPause/onResume de bunları çağırır (sayfanın görünürlüğü her telefonda değişmeyebilir).
function arkayaGitti() {
  if (uygulamaArkada) return;
  uygulamaArkada = true;
  durdur(); Ses.ortamKis(true); Muzik.duraklat(true);
  kameraKapat();
}
function oneGeldi() {
  if (!uygulamaArkada) return;
  uygulamaArkada = false;
  if (!duraklatildi && kameraGerekli()) Ses.ortamKis(false);
  uyanikTut();
  if (durum === 'menu') guvenli(guncellemeBak);
  if (modelHazir && durum !== 'yukleme') {
    izZaman = performance.now();
    kameraAc().catch((e) => hataYaz('kamera: ' + ((e && e.name) || e)));
  }
}
window.uygulamaGitti = arkayaGitti;
window.uygulamaDondu = () => { if (!document.hidden) oneGeldi(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) arkayaGitti(); else oneGeldi(); });

// ------------------------------------------------------------ olaylar
window.geriTusu = () => {
  if ($('fotoBuyuk').classList.contains('acik')) { fotoKapat(); return true; }
  if (acikPencere) { if (acikPencere.zorunlu) return false; pencereKapat(); return true; }
  if (durum === 'kurulum') { menuyeDon(); return true; }
  if (['basliyor', 'tur', 'sonuc'].includes(durum)) { durdur(); return true; }
  if (durum === 'bitti') { menuyeDon(); return true; }
  return false;
};
window.addEventListener('resize', () => { boyutla(); });
$('basla').onclick = () => { Ses.hazirla(); Ses.dokun(); oyunaGir(); };
$('yardimDugme').onclick = () => { Ses.dokun(); yardim(); };
$('sesDugme').onclick = () => { ayar.ses = !ayar.ses; ayarKaydet(); Ses.acik = ayar.ses; Ses.dokun(); menuKur(); };
$('kameraDugme').onclick = kameraDegistir;
$('kurKamera').onclick = kameraDegistir;
$('kurGeri').onclick = () => { Ses.dokun(); menuyeDon(); };
$('baslat').onclick = () => { Ses.hazirla(); Ses.dokun(); basliyor(performance.now()); };
$('durdurDugme').onclick = () => { Ses.dokun(); durdur(); };
$('menuyeDon').onclick = () => { Ses.dokun(); menuyeDon(); };
$('tekrarOyna').onclick = () => { Ses.dokun(); oyunaGir(); };
$('hepsiniKaydet').onclick = () => { Ses.dokun(); fotoKaydetListe(fotolar); };
$('fotolar').onclick = (e) => { const b = e.target.closest('button[data-i]'); if (b) fotoAc(Number(b.dataset.i)); };
$('fotoKapat').onclick = fotoKapat;
$('fotoKaydet').onclick = () => fotoKaydetListe([fotolar[fotoIndeks]]);
$('fotoOnceki').onclick = () => fotoAc((fotoIndeks - 1 + fotolar.length) % fotolar.length);
$('fotoSonraki').onclick = () => fotoAc((fotoIndeks + 1) % fotolar.length);
setInterval(() => { if (durum === 'menu' && !acikPencere) guvenli(guncellemeBak); }, 3000);

// ------------------------------------------------------------ başlat
if (document.fonts && document.fonts.load) { document.fonts.load('700 20px "Space Grotesk"'); document.fonts.load('600 20px Inter'); }
boyutla();
bolumKartlari();
menuKur();
requestAnimationFrame(dongu);
yukle();
window.__oyun = {
  get durum() { return durum; }, get oyuncular() { return oyuncular; }, get engeller() { return engeller; }, get turSonucu() { return turSonucu; },
  get fotolar() { return fotolar; }, get turKayit() { return turKayit; }, get akis() { return akis; }, get kisiHazir() { return kisiHazir; },
  get kamera() { return { yenidenSay: kameraYenidenSay, kareSay, calisiyor: !!kameraIs, sorunlu: kameraSorunlu(performance.now()), uyari: uyariAcik, rvfc: rvfcCalisiyor, hata: kameraHata }; },
  get zorluk() { return { no: ayar.zorluk, ad: ZORLUK[ayar.zorluk].ad, oyundaki: Z.ad }; },
  get zaman() { return { gecen, toplam, turBasi, sonucBasi, donmaBasi, TUR_MS, SONUC_MS }; },
  get muzik() { return { ...Muzik.durum, kayit: Muzik.kayit.slice() }; },
  get model() { return { aktif: alg.model, ilk: ILK_MODEL, olcum: { ...olcum }, segSure: alg.segSure, esik: MODEL_ESIK, filtre: FILTRE_VAR }; },
  get yanCevir() { return $('yanCevir').classList.contains('acik'); },
  alg, puanla, kapsa, kisiT, golgeT, maskeT, W: () => W, H: () => H,
};
