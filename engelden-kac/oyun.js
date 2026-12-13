// Engelden Kaç — ana oyun.
import { BOLUMLER, arkaPlanTuvali, engelCiz } from './bolumler.js';
import { Ses } from './ses.js';
import { Muzik } from './muzik.js';
import { Algi } from './algi.js';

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
const SURUM = '1.4';
// Deneme: ?isci=yok (arka işçi kapalı, sayfada çalışır), ?isci=404 (olmayan işçi dosyası), ?olcek=sabit (çözünürlük düşürme kapalı)
const ISCI_PARAM = P.get('isci');
const OLCEK_SABIT = P.get('olcek') === 'sabit';
const ROI_KAPALI = P.get('roi') === 'yok';   // deneme: ?roi=yok (hep tüm kare)
// Zorluk tablosu (menüden 1-5). Değerleri buradan ayarlamak yeterli.
//  T0: ilk tur süresi (ms), adim: her turda kısalma (ms), Tmin: en kısa tur
//  olcek: engel boyu çarpanı, buyume/tavan: her turda boy artışı ve üst sınırı (ekran yüksekliğinin oranı)
//  adet(N, n): N oyuncu, n. turda engel sayısı
//  bel (belirginlik): engel bölgelerinin ne kadar göze batacağı — kolayda en güçlü, zorlaştıkça azalır.
//   cizgi: halka kalınlığı (× r) · dolgu: bölge dolgusunun opaklığı · beyaz: beyaz dış çizgi (0 yok, 1 ince, 2 orta, 3 kalın)
//   karart: bölgelerin dışı ne kadar karartılır · nabiz: halka nabzı (0..1) · yay: halkada geri sayan süre yayı (0 yok, 1 ince, 2 kalın)
//   ok: kaçış oku (0 yok, 1 küçük, 2 büyük + "KAÇ!") · hale: engel resminin arkasındaki açık hale (0..1) · uyari: bölgeler belirince bip
//   bugun: 1.2'deki görünüm (kesik çizgi) — en zor seviye bundan zayıf olamaz
const ZORLUK = {
  1: { ad: 'Çok kolay', renk: '#2DD4BF', T0: 4000, adim: 50, Tmin: 3000, olcek: 0.85, buyume: 0, tavan: 0, adet: (N, n) => (n >= 9 ? N + 1 : N),
    bel: { cizgi: 0.12, dolgu: 0.5, beyaz: 3, karart: 0.3, nabiz: 1, yay: 2, ok: 2, hale: 1, uyari: true },
    yazi: 'Küçük çocuklar için. Tur 4 saniye, neredeyse hiç hızlanmaz.' },
  2: { ad: 'Kolay', renk: '#4ADE80', T0: 3500, adim: 100, Tmin: 2200, olcek: 0.92, buyume: 0.0003, tavan: 0.010, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 10), N + 2),
    bel: { cizgi: 0.10, dolgu: 0.42, beyaz: 2, karart: 0.2, nabiz: 0.6, yay: 1.6, ok: 1, hale: 0.6, uyari: true },
    yazi: 'Tur 3,5 saniyeden başlar, yavaş hızlanır.' },
  3: { ad: 'Orta', renk: '#FACC15', T0: 3000, adim: 150, Tmin: 1600, olcek: 1, buyume: 0.0006, tavan: 0.018, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 6), N + 3, 6),
    bel: { cizgi: 0.075, dolgu: 0.32, beyaz: 1, karart: 0.1, nabiz: 0.3, yay: 1, ok: 0, hale: 0.3, uyari: false },
    yazi: 'Tur 3 saniyeden başlar, 1,6 saniyeye kadar hızlanır.' },
  4: { ad: 'Zor', renk: '#FB923C', T0: 3000, adim: 200, Tmin: 1000, olcek: 1, buyume: 0.0006, tavan: 0.018, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 6), N + 3, 6),
    bel: { cizgi: 0.06, dolgu: 0.26, beyaz: 0, karart: 0, nabiz: 0.3, yay: 0, ok: 0, hale: 0.15, uyari: false },
    yazi: 'Her turda hızlanır, 1 saniyeye kadar iner.' },
  5: { ad: 'Çok zor', renk: '#F87171', T0: 2500, adim: 250, Tmin: 800, olcek: 1.08, buyume: 0.0008, tavan: 0.022, adet: (N, n) => Math.min(N + 2 + Math.floor((n - 1) / 5), N + 3, 6),
    bel: { bugun: true, cizgi: 0.05, dolgu: 0, beyaz: 0, karart: 0, nabiz: 0, yay: 0, ok: 0, hale: 0, uyari: false },
    yazi: '2,5 saniyeden başlar, 0,8 saniyeye iner. Engeller büyük.' },
};
let Z = ZORLUK[3];
// Tur süresi T(n) = T0 - adim x (n-1), en az Tmin. Sayaç her turda 3-2-1 sayar (her sayı T/3).
// Fotoğraf (sonuç) süresi R = 1 sn + (T - 1 sn) x 0,7, 0,9 ile 2,6 sn arasında.
const turSuresi = (n) => Math.max(Z.Tmin, Z.T0 - Z.adim * (n - 1));
const sonucSuresi = (T) => Math.max(900, Math.min(2600, 1000 + (T - 1000) * 0.7));
const FOTO_ILK = 12, FOTO_EN_FAZLA = 40;   // ilk 12 tur hep, sonra her 3 turda bir; en çok 40 fotoğraf
let TUR_MS = 3000, SONUC_MS = 2400;
const ISKELET = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [0, 11], [0, 12], [15, 19], [16, 20]];
const OYUN_DURUMLARI = ['kurulum', 'basliyor', 'tur', 'sonuc'];

// Kişi maskesi modeli: "kaliteli" varsayılan; telefon yavaşsa bir kez ölçülür, "hizli"ya geçilir ve hatırlanır.
// Deneme için: ?model=hizli|kaliteli (zorla), ?esik=N (ölçüm eşiği ms), ?filtre=yok (eski tarayıcı yolu).
// anahtar 1.3'te kaldı: 1.3'ün hatırladığı model seçimi 1.3.1'de de geçerli
const MODEL_ANAHTAR = 'engeldenKac.model.1.3';
const MODEL_ZORLA = ['hizli', 'kaliteli'].includes(P.get('model')) ? P.get('model') : null;
const MODEL_ESIK = Number(P.get('esik')) || 55;
let modelKayitli = null;
try { modelKayitli = localStorage.getItem(MODEL_ANAHTAR); } catch (e) { /* yok */ }
const ILK_MODEL = MODEL_ZORLA || (modelKayitli === 'hizli' ? 'hizli' : 'kaliteli');
// Fotoğraf modeli: ısınma işlerinin süresi (ilki sayılmaz) ?fotoEsik ms'den (250) uzunsa ya da oyunda bir fotoğraf işi
// süre aşar / sınırın yarısından uzun sürerse kaliteli → hızlı geçilir (bir kez) ve aynı anahtarla hatırlanır.
const FOTO_ESIK = Number(P.get('fotoEsik')) || 250;
let fotoModelKarar = !!MODEL_ZORLA || modelKayitli === 'hizli', modelGecBekle = false, modelGecSebep = '', modelGecDeneme = 0;
const olcum = { bitti: !!MODEL_ZORLA || modelKayitli === 'hizli' || modelKayitli === 'kaliteli', atla: 12, sayi: 0, toplam: 0, ort: 0, sonuc: modelKayitli || '' };

// ------------------------------------------------------------ ayarlar
const AYAR = 'engeldenKac.ayar';
// arkaPlan: 'kamera' (düz kamera, varsayılan) | 'bolum' (arka plan bölümün resmine döner)
// gecikme: BAŞLAT'tan sonra oyunun başlamasına kalan saniye (3/5/10/20). kam: her kamera için ayrı kamera ayarları.
const ayar = { sure: 3, oyuncu: 2, bolum: 'sahil', kamera: 'user', ses: true, zorluk: 3, arkaPlan: 'kamera', gecikme: 3, kam: {} };
try { Object.assign(ayar, JSON.parse(localStorage.getItem(AYAR) || '{}')); } catch (e) { /* ilk açılış */ }
if (!ZORLUK[ayar.zorluk]) ayar.zorluk = 3;
if (ayar.arkaPlan !== 'kamera' && ayar.arkaPlan !== 'bolum') ayar.arkaPlan = 'kamera';
if (![3, 5, 10, 20].includes(ayar.gecikme)) ayar.gecikme = 3;
// ---- kamera ayarları (ön ve arka kamera için ayrı ayrı hatırlanır)
// kalite: görüntünün çizildiği tuvalin ve kameradan istenen görüntünün boyu. Algılama her zaman küçük karelerle çalışır.
//  oto: 1.3'teki gibi (1280×720 istenir, tuval en çok 1100 px, yavaşsa kendiliğinden 900/760'a iner)
//  hd / fhd / max: seçilen boy korunur; yalnızca çizim 3 sn boyunca 15 kare/sn'nin altına düşerse ortada bir uyarıyla bir basamak iner.
const KALITE = {
  oto: { ad: 'Otomatik', w: 1280, h: 720, tuval: 1100, dpr: 2 },
  hd: { ad: 'HD', w: 1280, h: 720, tuval: 1280, dpr: 4 },
  fhd: { ad: 'Full HD', w: 1920, h: 1080, tuval: 1920, dpr: 4 },
  max: { ad: 'En yüksek', w: 4096, h: 2160, tuval: 2560, dpr: 4, enFazla: true },
};
// Varsayılan Full HD (iki kamerada da): 1.3'ten belirgin keskin, orta telefonlarda da akıcı.
// Ayna: ön kamera aynalı (kişi kendini aynadaki gibi görür), arka kamera aynasız (1.3.1 de böyleydi).
const KAM_VARSAYILAN = {
  user: { kalite: 'fhd', fps: 30, zoom: true, lens: '', tam: false, ayna: true },
  environment: { kalite: 'fhd', fps: 30, zoom: true, lens: '', tam: false, ayna: false },
};
if (!ayar.kam || typeof ayar.kam !== 'object') ayar.kam = {};
for (const y of ['user', 'environment']) {
  const v = Object.assign({}, KAM_VARSAYILAN[y], ayar.kam[y] || {});
  if (!KALITE[v.kalite]) v.kalite = 'fhd';
  if (v.fps !== 30 && v.fps !== 60) v.fps = 30;
  ayar.kam[y] = v;
}
if (ayar.kamera !== 'user' && ayar.kamera !== 'environment') ayar.kamera = 'user';
const ka = () => ayar.kam[ayar.kamera];
const bolumModu = () => ayar.arkaPlan === 'bolum';
const ARKA = {
  kamera: { ad: 'Düz kamera', yazi: 'Odanız olduğu gibi görünür, engeller üstüne gelir. En akıcısı.' },
  bolum: { ad: 'Bölüm resmi', yazi: 'Arkanız bölümün resmine döner. İyi ışık ve iyi kamera ister.' },
};
if (!BOLUMLER.some((b) => b.id === ayar.bolum)) ayar.bolum = 'sahil';
function ayarKaydet() { try { localStorage.setItem(AYAR, JSON.stringify(ayar)); } catch (e) { /* yer yok */ } }

// ------------------------------------------------------------ tuvaller
// desynchronized: çizim ekrana beklemeden gider (telefonda daha akıcı)
const sahne = $('sahne'), sc = sahne.getContext('2d', { alpha: false, desynchronized: true });
const yeniTuval = () => { const t = document.createElement('canvas'); return [t, t.getContext('2d')]; };
const [kisiT, kc] = yeniTuval();      // kişiler (arka planı silinmiş), canlı — her sonuçta bir kez kurulur
const [golgeT, gc] = yeniTuval();     // kişilerin arkaya düşen gölgesi, canlı (maske boyutunda)
const [fKisiT, fkc] = yeniTuval();    // fotoğraf anındaki kişiler
const [fGolgeT, fgc] = yeniTuval();   // fotoğraf anındaki gölge
const [fotoT, fc] = yeniTuval();      // fotoğraf anı (sabit sahne)
const [kaynakT, kyc] = yeniTuval();   // fotoğraf anındaki ham kamera karesi
const [kayitT, krc] = yeniTuval();    // kaydedilecek fotoğraf
const [kareT, krt] = yeniTuval();     // createImageBitmap(video) olmayan tarayıcılarda ara kopya
let W = 1280, H = 720, arkaT = null, kisiHazir = false, golgeK = null, golgeRoi = null;
// Çizim çözünürlüğü: oyun sırasında 2 sn boyunca 45 kare/sn'nin altında kalırsa bir basamak düşer (1100 → 900 → 760)
const OLCEKLER = [1100, 900, 760];
let olcekNo = 0, olcekBekleyen = false;

const video = document.createElement('video');
video.playsInline = true; video.muted = true; video.autoplay = true;
video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
video.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
document.body.appendChild(video);
let akis = null;

const algi = new Algi({
  isci: ISCI_PARAM !== 'yok', isciYol: ISCI_PARAM === '404' ? 'isci-yok.js' : 'isci.js', filtre: P.get('filtre') !== 'yok',
  olay: (tur, yazi) => { hataYaz(yazi); if (tur === 'sayfaHazir') isinmaBaslat(2, true); },
});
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
/** Tuvalin üst sınırı: Otomatikte 1100/900/760; seçilen kalitede o kalitenin boyu (acil düşüşte %75, %55). */
function tuvalSiniri() {
  const q = KALITE[ka().kalite];
  if (ka().kalite === 'oto') return OLCEKLER[olcekNo];
  return Math.round(q.tuval * [1, 0.75, 0.55][acilNo]);
}
let acilNo = 0;   // seçilen kalitede, çizim çok yavaşsa (uyarıyla) yapılan düşüş basamağı
function boyutla() {
  const q = KALITE[ka().kalite];
  const dpr = Math.min(window.devicePixelRatio || 1, q.dpr);   // tuval ekranın gerçek piksellerine kadar (kaliteye göre sınırlı)
  let w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  const enFazla = tuvalSiniri();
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
  // tam: kırpmadan tüm kamera görüntüsü (kenarlarda boşluk kalabilir); değilse ekranı doldurur (kenarlar kırpılır)
  const s = ka().tam ? Math.min(W / vw, H / vh) : Math.max(W / vw, H / vh);
  return { vw, vh, s, ox: (W - vw * s) / 2, oy: (H - vh * s) / 2, ayna: !!ka().ayna };
}
const KAP = { vw: 0, vh: 0, s: 1, ox: 0, oy: 0, ayna: false };
/** Her ekran karesinde çağrılan, nesne oluşturmayan kapsa(). */
function kapsaAnlik() {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720, s = ka().tam ? Math.min(W / vw, H / vh) : Math.max(W / vw, H / vh);
  KAP.vw = vw; KAP.vh = vh; KAP.s = s; KAP.ox = (W - vw * s) / 2; KAP.oy = (H - vh * s) / 2; KAP.ayna = !!ka().ayna;
  return KAP;
}
function kapsaCiz(c, kaynak, k) {
  c.save();
  if (k.ayna) { c.translate(W, 0); c.scale(-1, 1); }
  c.drawImage(kaynak, k.ox, k.oy, k.vw * k.s, k.vh * k.s);
  c.restore();
}
function normdenEkrana(k, x, y) { let X = k.ox + x * k.vw * k.s; if (k.ayna) X = W - X; return [X, k.oy + y * k.vh * k.s]; }
function ekrandanNorma(k, X, Y) { if (k.ayna) X = W - X; return [(X - k.ox) / (k.vw * k.s), (Y - k.oy) / (k.vh * k.s)]; }

// ------------------------------------------------------------ kişi katmanı (yalnızca "Bölüm resmi" modunda)
// Maske işçide hazırlanır (zamanla sabitleme, alfa eğrisi, ince kenar). Sayfa her sonuçta kişi katmanını BİR KEZ kurar:
// aynı karenin görüntüsü + o karenin maskesi (ROI kırpıntısının yerine). Her ekran karesinde yalnızca hazır tuvaller çizilir.
// Puanlama bu maskeyi değil, fotoğraf karesinin ham maskesini (0,5 eşik, tüm kare) kullanır.
function roiCiz(c, img, k, roi) {
  c.save();
  if (k.ayna) { c.translate(W, 0); c.scale(-1, 1); }
  const fw = k.vw * k.s, fh = k.vh * k.s;
  if (roi) c.drawImage(img, k.ox + roi[0] * fw, k.oy + roi[1] * fh, (roi[2] - roi[0]) * fw, (roi[3] - roi[1]) * fh);
  else c.drawImage(img, k.ox, k.oy, fw, fh);
  c.restore();
}
/** Kişi katmanını (kare × maske) ve gölgesini hazırlar. ROI dışı her yer arka plandır. */
function katmanKur(seg, kare, k, hedef, hc, golge, gcx) {
  if (hedef.width !== W || hedef.height !== H) { hedef.width = W; hedef.height = H; }
  hc.imageSmoothingEnabled = true; hc.imageSmoothingQuality = 'high';
  hc.globalCompositeOperation = 'copy';
  kapsaCiz(hc, kare, k);
  hc.globalCompositeOperation = 'destination-in';
  roiCiz(hc, seg.alfa, k, seg.roi);
  hc.globalCompositeOperation = 'source-over';
  if (seg.roi) {   // güvenlik: ROI dışını kesin temizle
    const r = seg.roi, fw = k.vw * k.s, fh = k.vh * k.s;
    let x0 = k.ox + r[0] * fw, x1 = k.ox + r[2] * fw;
    if (k.ayna) { const t = W - x1; x1 = W - x0; x0 = t; }
    const y0 = k.oy + r[1] * fh, y1 = k.oy + r[3] * fh;
    hc.clearRect(0, 0, W, Math.max(0, y0)); hc.clearRect(0, y1, W, H);
    hc.clearRect(0, 0, Math.max(0, x0), H); hc.clearRect(x1, 0, W, H);
  }
  const gw = seg.golge.width, gh = seg.golge.height;
  if (golge.width !== gw || golge.height !== gh) { golge.width = gw; golge.height = gh; }
  gcx.globalCompositeOperation = 'copy'; gcx.drawImage(seg.golge, 0, 0); gcx.globalCompositeOperation = 'source-over';
}
/** Oyuncuların arkadaki resme düşen yumuşak gölgesi (sağ-aşağı kaymış). */
function golgeCiz(c, golge, k, roi) {
  if (!k || !golge.width) return;
  c.save();
  c.globalAlpha = 0.28; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(W * 0.012, H * 0.02);
  roiCiz(c, golge, k, roi);
  c.restore();
}
let oturum = 0, besleniyor = false;
function kisiTemizle() {
  kc.clearRect(0, 0, kisiT.width, kisiT.height);
  gc.clearRect(0, 0, golgeT.width, golgeT.height);
  kisiHazir = false; sonVideoZaman = -1; golgeK = null; golgeRoi = null; sonVeri = null;
  oturum++; besleniyor = false;   // yoldaki eski sonuçlar atılır (eski kare asla çizilmez)
  algi.sifirla();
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
// ---- kamera açma: istenen ayar açılmazsa adım adım geri çekilir (asla siyah ekran kalmaz)
let kameraBilgi = { w: 0, h: 0, fps: 0, zoom: null, zoomVar: false, lensler: [], adim: '', geri: '' };
function kisitlar() {
  const a = ka(), q = KALITE[a.kalite];
  const temel = a.lens ? { deviceId: { exact: a.lens } } : { facingMode: ayar.kamera };
  const boy = { width: { ideal: q.w }, height: { ideal: q.h } };
  const liste = [{ ad: '', k: { ...temel, ...boy, frameRate: { ideal: a.fps }, ...(a.zoom ? { zoom: true } : {}) } }];
  if (a.zoom) liste.push({ ad: 'yakınlaştırma ayarı olmadan', k: { ...temel, ...boy, frameRate: { ideal: a.fps } } });
  if (a.fps !== 30) liste.push({ ad: '30 kare', k: { ...temel, ...boy, frameRate: { ideal: 30 } } });
  if (q.w > 1280) liste.push({ ad: '1280×720', k: { ...temel, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
  if (a.lens) liste.push({ ad: 'varsayılan lens', k: { facingMode: ayar.kamera, width: { ideal: 1280 }, height: { ideal: 720 } } });
  liste.push({ ad: 'kendi ayarı', k: { facingMode: ayar.kamera } });
  liste.push({ ad: 'herhangi bir kamera', k: true });
  return liste;
}
async function kameraAcIc() {
  kameraKapat();
  kameraSonAcma = performance.now(); kareBekleniyor = true; rvfcCalisiyor = false;
  const dene = async (kisit) => navigator.mediaDevices.getUserMedia({ audio: false, video: kisit });
  let yeni = null, sonHata = null, adim = '';
  for (const d of kisitlar()) {
    try { yeni = await dene(d.k); adim = d.ad; break; } catch (e) {
      sonHata = e;
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) break;   // izin yoksa başka ayar denemenin anlamı yok
    }
  }
  if (!yeni) { kameraHata = (sonHata && sonHata.name) || 'hata'; throw sonHata || new Error('kamera açılamadı'); }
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
    await kameraIncele(iz);
  }
  video.srcObject = akis;
  await video.play().catch(() => {});
  await new Promise((ok) => { if (video.videoWidth) ok(); else video.onloadedmetadata = () => ok(); setTimeout(ok, 3000); });
  kisiTemizle(); izVt = video.currentTime; izZaman = performance.now();
  rvfcKur();
  isinmaBaslat(2, true);   // kamera yeniden açıldı: fotoğraf yolu yeniden ısınsın
  kameraBilgiYenile(iz);
  kameraBilgi.adim = adim;
  if (adim && adim !== kameraBilgi.geri) ortaBildir('Kamera istenen ayarla açılamadı', `Daha düşük ayarla açıldı: ${kameraYazi()}`);
  kameraBilgi.geri = adim;
  boyutla();
  kamAyarYaz();
}
/** Açılan kameranın yapabildiklerine bakar: en yüksek boy (En yüksek seçiliyse), en geniş yakınlaştırma, lensler. */
async function kameraIncele(iz) {
  const a = ka();
  let yet = {};
  try { yet = iz.getCapabilities ? iz.getCapabilities() : {}; } catch (e) { yet = {}; }
  // En yüksek: kameranın verebildiği en büyük boy
  if (a.kalite === 'max' && yet.width && yet.width.max) {
    const s = iz.getSettings();
    if (yet.width.max > (s.width || 0) + 64) {
      try { await iz.applyConstraints({ width: { ideal: yet.width.max }, height: { ideal: yet.height && yet.height.max }, frameRate: { ideal: a.fps } }); } catch (e) { /* olmadı, açık olanla devam */ }
    }
  }
  kameraBilgi.zoomVar = !!(yet.zoom && yet.zoom.max > yet.zoom.min);
  kameraBilgi.fpsEnFazla = yet.frameRate && yet.frameRate.max ? Math.round(yet.frameRate.max) : 0;
  if (a.zoom && kameraBilgi.zoomVar) {
    try { await iz.applyConstraints({ advanced: [{ zoom: yet.zoom.min }] }); } catch (e) { /* desteklenmiyor */ }
  }
  try {
    const cihazlar = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const kelime = ayar.kamera === 'user' ? /front|ön|selfie|user/i : /back|rear|arka|environment/i;
    const yonlu = cihazlar.filter((d) => kelime.test(d.label));
    kameraBilgi.lensler = (yonlu.length ? yonlu : cihazlar).map((d) => d.deviceId).filter(Boolean);
  } catch (e) { kameraBilgi.lensler = []; }
}
function kameraBilgiYenile(iz) {
  iz = iz || (akis && akis.getVideoTracks()[0]);
  if (!iz) return;
  const s = iz.getSettings ? iz.getSettings() : {};
  kameraBilgi.w = s.width || video.videoWidth; kameraBilgi.h = s.height || video.videoHeight;
  kameraBilgi.fps = Math.round(s.frameRate || 0); kameraBilgi.zoom = s.zoom != null ? s.zoom : null;
}
const kameraYazi = () => `${kameraBilgi.w || video.videoWidth}×${kameraBilgi.h || video.videoHeight}${kameraBilgi.fps ? ` · ${kameraBilgi.fps} kare` : ''}`;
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
    const z = ozetler[d];
    let m = Math.hypot(o.merkez.x - z.merkez.x, o.merkez.y - z.merkez.y);
    if (now - o.gorulme > 2500) m *= 0.3;
    // kilit: oyuncu aynı kişiyi (aynı aday izini) tutar; yalnızca baş görünen (gövdesiz) adaylar pahalıdır
    if (z.id != null && o.adayId === z.id) m *= 0.3;
    if (z.govde != null) m += (1 - z.govde) * W * 0.12;
    return m;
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
// ---- oyuncu seçimi: kamerada N'den çok kişi varsa (oturanlar, kenardaki yüzler) hareket eden, ayakta, boydan görünen,
// büyük ve ortaya yakın olanlar seçilir. Hareket son ~2 sn'lik vücut noktası kaymasıyla ölçülür (gövde boyuna göre).
// Seçilen oyuncu kilitlenir (aday izi + eşik payı), oyun ortasında kimlik değişmez; bir an duran oyuncu düşmez:
// hareket yalnızca adaylar arasında seçim yaparken ağır basar.
let adaylar = [], adaySira = 0, seciliIdler = [];
function ozetOzellik(z) {
  const n = z.n;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, say = 0;
  for (let i = 0; i < n.length; i++) {
    const p = n[i];
    if (p.v < 0.5) continue;
    say++; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y;
  }
  if (!say) { x0 = x1 = z.merkez.x; y0 = y1 = z.merkez.y; }
  const basUst = z.bas ? Math.min(y0, z.bas.y - H * 0.04) : y0;
  z.kutu = { x0, y0: basUst, x1, y1 };
  z.boy = Math.max(0.02, (y1 - basUst) / H);
  z.govde = [11, 12, 23, 24].reduce((a, i) => a + (n[i].v > 0.5 ? 1 : 0), 0) / 4;
  z.merkezlik = 1 - Math.min(1, Math.abs((x0 + x1) / 2 - W / 2) / (W / 2));
}
function adayEsle(ozetler, now) {
  const kul = new Set();
  for (const z of ozetler) {
    ozetOzellik(z);
    let en = null, ed = Infinity;
    for (const a of adaylar) {
      if (kul.has(a)) continue;
      const d = Math.hypot(a.merkez.x - z.merkez.x, a.merkez.y - z.merkez.y);
      if (d < Math.max(W * 0.12, z.boy * H * 0.6) && d < ed) { ed = d; en = a; }
    }
    if (!en) { en = { id: ++adaySira, hareket: 0, ref: null, refT: now, merkez: z.merkez, t: now }; adaylar.push(en); }
    kul.add(en);
    // hareket: ~0,4 sn arayla aynı noktaların kayması / gövde boyu (sn başına); titreşim payı küçük kalır
    if (!en.ref) { en.ref = z.n.map((p) => ({ x: p.x, y: p.y, v: p.v })); en.refT = now; }
    else if (now - en.refT >= 400) {
      let top = 0, c = 0;
      for (let i = 0; i < z.n.length; i++) {
        const p = z.n[i], q = en.ref[i];
        if (p.v < 0.5 || q.v < 0.5) continue;
        top += Math.hypot(p.x - q.x, p.y - q.y); c++;
      }
      const hiz = c ? top / c / (z.boy * H) / ((now - en.refT) / 1000) : 0;
      en.hareket += (hiz - en.hareket) * 0.4;
      en.ref = z.n.map((p) => ({ x: p.x, y: p.y, v: p.v })); en.refT = now;
    }
    en.merkez = z.merkez; en.t = now;
    z.id = en.id; z.hareket = en.hareket;
    z.skor = 2 * Math.min(1, en.hareket / 0.3) + 1.5 * z.govde + Math.min(1, z.boy / 0.6) + 0.5 * z.merkezlik;
    en.skor = z.skor; en.ozet = z;
  }
  adaylar = adaylar.filter((a) => now - a.t < 1500);
}
/** Kurulumda ve geri sayımda: en iyi N aday oyuncu sayılır (zaten seçili olanlar küçük bir eşik payıyla korunur). */
function oyuncuSec(ozetler, now) {
  const N = oyuncular.length || ayar.oyuncu;
  // havuz: bu karede görünenler + seçili olup bir an (1,2 sn'den kısa) kaybolanlar — tek karelik kaçırmada seçim atlamaz
  const havuz = ozetler.map((z) => ({ id: z.id, skor: z.skor }));
  for (const a of adaylar) if (seciliIdler.includes(a.id) && now - a.t < 1200 && !havuz.some((h) => h.id === a.id)) havuz.push({ id: a.id, skor: a.skor || 0 });
  const puan = (z) => z.skor + (seciliIdler.includes(z.id) ? 0.4 : 0);
  seciliIdler = havuz.sort((a, b) => puan(b) - puan(a)).slice(0, N).map((z) => z.id);
}
function takip(ozetler, now) {
  adayEsle(ozetler, now);
  sonOzetler = ozetler;
  if (durum === 'kurulum' || durum === 'basliyor') { oyuncuSec(ozetler, now); return; }   // numaralar geri sayımın sonunda verilir
  const a = eslestir(ozetler, now);
  a.forEach((d, i) => {
    if (d < 0) return;
    const o = oyuncular[i], z = ozetler[d];
    o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; o.adayId = z.id;
  });
}
/** Geri sayımın SONUNDA seçilen kişilere soldan sağa numara verir. */
function oyunculariAta(now) {
  const N = oyuncular.length;
  // seçilenlerin son görüldükleri hali (bu karede kaçırılmış olsalar bile)
  let oz = seciliIdler.map((id) => { const a = adaylar.find((x) => x.id === id); return a && now - a.t < 1500 ? a.ozet : sonOzetler.find((z) => z.id === id); }).filter(Boolean);
  if (oz.length < N) oz = oz.concat(sonOzetler.filter((z) => !oz.includes(z)).sort((a, b) => (b.skor || 0) - (a.skor || 0)).slice(0, N - oz.length));
  oz.sort((a, b) => a.merkez.x - b.merkez.x);
  oyuncular.forEach((o, i) => {
    const z = oz[i];
    if (z) { o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; o.adayId = z.id; }
    else { o.merkez = null; o.bas = null; o.nokta = null; o.gorulme = -1e9; o.adayId = null; }
    o.gBas = null;
  });
}
/** Kurulum ekranında seçilenlerin soldan sağa sırası (numaralı çerçeve için). */
function seciliSirali() {
  return sonOzetler.filter((z) => seciliIdler.includes(z.id)).sort((a, b) => a.merkez.x - b.merkez.x);
}

// ------------------------------------------------------------ işçiye kare gönderme
// İşçi boşsa ve yeni bir kamera karesi varsa küçültülmüş bir kopyası (ImageBitmap) gönderilir. Sayfa sonucu beklemez.
//  "Bölüm resmi": her işte kişi maskesi, vücut noktaları ~110 ms'de bir.  "Düz kamera": yalnızca vücut noktaları, ~14/sn.
let sonPozGonder = 0, sonNormlar = [], sonNormZaman = 0, sonVeri = null;
const gonderilen = { seg: 0, poz: 0, foto: 0, segTur: 0 };
const CIB = typeof createImageBitmap === 'function';
/** Görüntü katmanı ve fotoğraf için kare genişliği: Otomatikte 960; seçilen kalitede ekranda göründüğü boy (keskin).
 *  Algılama yine küçük çalışır (işçi maskeyi 256 px, vücut noktalarını 480 px karede bulur). */
function goruntuGen(k) { return ka().kalite === 'oto' ? Math.min(k.vw, 960) : Math.max(2, Math.min(k.vw, Math.ceil(k.vw * k.s), 3840)); }
function kareAl(kaynak, fw, fh) {
  if (CIB) return createImageBitmap(kaynak, { resizeWidth: fw, resizeHeight: fh, resizeQuality: 'medium' })
    .catch(() => { kareT.width = fw; kareT.height = fh; krt.drawImage(kaynak, 0, 0, fw, fh); return createImageBitmap(kareT); });
  // çok eski tarayıcı: tuvalin kendisi (yalnızca sayfadaki yolda işe yarar)
  const t = document.createElement('canvas'); t.width = fw; t.height = fh; t.getContext('2d').drawImage(kaynak, 0, 0, fw, fh);
  return Promise.resolve(t);
}
// ---- ısınma: fotoğraf işinin aynısı (tüm kare, ham maske), kurulumda 3, geri sayımda 1-2 kez; ayrıca model değişince,
// kamera yeniden açılınca ve sayfadaki yola geçilince. Böylece ilk fotoğraf, ekran kartının ilk derleme/ilk çalıştırma
// gecikmesini ödemez. Maskeler atılır, süreleri tutulur (fotoğraf modeli kararı için).
const isinma = { kalan: 0, sureler: [], toplamIs: 0 };
function isinmaBaslat(n, sifirla) {
  if (sifirla) isinma.sureler = [];
  isinma.kalan = Math.max(isinma.kalan, n);
}
function isinmaGonder() {
  isinma.kalan--; isinma.toplamIs++;
  const k = kapsa(), bu = oturum;
  const fw = goruntuGen(k), fh = Math.max(2, Math.round(fw * k.vh / k.vw));
  besleniyor = true;
  kareAl(video, fw, fh)
    .then((bm) => {
      if (bu !== oturum) { if (bm.close) bm.close(); return null; }
      const t0 = performance.now();
      return algi.is(bm, { seg: true, foto: true, isinma: true }).then((r) => {
        if (r && r.seg) { isinma.sureler.push(performance.now() - t0); isinmaKarar(); }
        kapatSonuc(r);
      });
    })
    .catch((e) => hataYaz('ısınma: ' + ((e && e.message) || e)))
    .finally(() => { if (bu === oturum) besleniyor = false; });
}
function isinmaKarar() {
  if (fotoModelKarar || algi.model !== 'kaliteli' || isinma.sureler.length < 2) return;
  const son = isinma.sureler.slice(1), ortS = son.reduce((a, b) => a + b, 0) / son.length;
  if (ortS > FOTO_ESIK) fotoModelGec(`ısınmada fotoğraf işi ${Math.round(ortS)} ms`);
}
/** Fotoğraf modeli hızlıya geçsin (bir kez). Bekleyen bir fotoğraf işi varsa o bitene kadar beklenir. */
function fotoModelGec(sebep) {
  if (fotoModelKarar) return;
  fotoModelKarar = true; modelGecBekle = true; modelGecSebep = sebep;
  hataYaz(`hızlı modele geçilecek: ${sebep}`);
}
function modelGecisiBak() {
  if (!modelGecBekle || fotoBekle || algi.fotoIsiSuruyor() || !algi.hazir) return;
  modelGecBekle = false;
  algi.modelDegistir('hizli').then((ok) => {
    // geçiş yarıda kaldıysa (ör. o sırada sayfadaki yola geçildi) en çok 3 kez yeniden denenir
    if (!ok) { if (algi.model === 'kaliteli' && ++modelGecDeneme < 3) modelGecBekle = true; return; }
    olcum.bitti = true; olcum.sonuc = 'hizli';
    if (!MODEL_ZORLA) { try { localStorage.setItem(MODEL_ANAHTAR, 'hizli'); } catch (e) { /* yer yok */ } }
    isinmaBaslat(2, true);
  }).catch((e) => hataYaz('model: ' + ((e && e.message) || e)));
}
function besle(now) {
  if (besleniyor || !algi.hazir || durum === 'sonuc' || video.readyState < 2 || !video.videoWidth || !akis) return;
  if (isinma.kalan > 0 && (durum === 'kurulum' || durum === 'basliyor' || (durum === 'tur' && turBasi + TUR_MS - now > 1500))) { isinmaGonder(); return; }
  const imza = RVFC && rvfcCalisiyor ? kareSay : video.currentTime;
  if (imza === sonVideoZaman) return;
  // fotoğraf anına bir işten az kaldıysa yeni iş başlatılmaz: işçi fotoğraf işi için boş olsun
  // (en çok 500 ms: model çok yavaşken bütün tur boyunca vücut noktası kesilmesin)
  if (durum === 'tur' && turBasi + TUR_MS - now < Math.min(500, (algi.isMs || 0) * 1.2)) return;
  const seg = bolumModu();
  const poz = now - sonPozGonder >= (seg ? 110 : 70);
  if (!seg && !poz) return;
  sonVideoZaman = imza;
  if (poz) sonPozGonder = now;
  const k = kapsa();
  const fw = seg ? goruntuGen(k) : Math.min(k.vw, 480), fh = Math.max(2, Math.round(fw * k.vh / k.vw));
  const bu = oturum, roi = seg ? roiSec(now) : null;
  besleniyor = true;
  if (seg) { gonderilen.seg++; if (durum === 'tur') gonderilen.segTur++; }
  if (poz) gonderilen.poz++;
  kareAl(video, fw, fh)
    .then((bm) => { if (bu !== oturum) { if (bm.close) bm.close(); return null; } return algi.is(bm, { seg, poz, roi, geriVer: seg }); })
    .then((r) => { if (r) sonucIsle(r, k, bu); })
    .catch((e) => hataYaz('kare: ' + ((e && e.message) || e)))
    .finally(() => { if (bu === oturum) besleniyor = false; });
}
function kapatSonuc(r) {
  if (!r) return;
  for (const b of [r.kare, r.seg && r.seg.alfa, r.seg && r.seg.golge]) { try { if (b && b.close) b.close(); } catch (e) { /* yok */ } }
}
function sonucIsle(r, k, bu) {
  const now = performance.now();
  if (bu !== oturum || !kameraGerekli()) { kapatSonuc(r); return; }
  if (r.seg && bolumModu() && r.kare) {
    katmanKur(r.seg, r.kare, k, kisiT, kc, golgeT, gc);
    golgeK = k; golgeRoi = r.seg.roi; kisiHazir = true;
    sonVeri = { ham: r.seg.ham, w: r.seg.w, h: r.seg.h, roi: r.seg.roi, k, zaman: now };
    modelOlc(r.segMs);
  }
  kapatSonuc(r);
  if (r.poz) {
    sonNormlar = r.poz; sonNormZaman = now;
    takip(r.poz.map((l) => pozOzet(l, k)), now);
  }
}
// ROI: oyuncuların vücut noktalarını kapsayan kutu, her yana ~%30 genişletilir, her yönde en az karenin %55'i.
// Gürültüyle her karede değişmesin diye yalnızca vücut kutunun dışına taşınca ya da kutu gereğinden çok büyük kalınca değişir.
// Beklenenden az kişi görünüyorsa (0,7 sn'den uzun) tüm kare kullanılır.
let roi = null, roiDegisme = 0, eksikBasi = 0, roiSay = 0;
function enAz(a, b, m) {
  if (b - a < m) { const o = (a + b) / 2; a = o - m / 2; b = o + m / 2; }
  if (a < 0) { b -= a; a = 0; }
  if (b > 1) { a -= b - 1; b = 1; }
  return [Math.max(0, a), Math.min(1, b)];
}
function roiSec(now) {
  if (ROI_KAPALI) return null;
  const beklenen = oyuncular.length || ayar.oyuncu;
  const pozlar = now - sonNormZaman < 1500 ? sonNormlar : [];
  if (pozlar.length < beklenen) {
    if (!eksikBasi) eksikBasi = now;
    if (now - eksikBasi > 700 && roi) { roi = null; roiDegisme = now; roiSay++; }
    return roi;
  }
  eksikBasi = 0;
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0, var_ = false;
  for (const l of pozlar) for (const p of l) {
    if (p.v < 0.5) continue;
    var_ = true;
    const x = sinir(p.x, 0, 1), y = sinir(p.y, 0, 1);
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (!var_) return roi;
  const bw = x1 - x0, bh = y1 - y0;
  const [a0, a1] = enAz(x0 - bw * 0.3, x1 + bw * 0.3, 0.55);
  const [b0, b1] = enAz(y0 - bh * 0.3, y1 + bh * 0.3, 0.55);
  const yAlan = (a1 - a0) * (b1 - b0);
  const yeni = yAlan > 0.85 ? null : [a0, b0, a1, b1].map((v) => Math.round(v * 100) / 100);
  const pay = 0.01;
  const icinde = (r) => x0 >= r[0] + pay && x1 <= r[2] - pay && y0 >= r[1] + pay && y1 <= r[3] - pay;
  if (roi) {
    const alan = (roi[2] - roi[0]) * (roi[3] - roi[1]);
    if (icinde(roi) && (alan <= yAlan * 1.6 || now - roiDegisme < 1000)) return roi;
  } else if (!yeni || now - roiDegisme < 1000) return roi;
  if ((roi === null) !== (yeni === null) || (roi && yeni && roi.some((v, i) => v !== yeni[i]))) { roi = yeni; roiDegisme = now; roiSay++; }
  return roi;
}
/** Kaliteli model bu telefonda yavaşsa (ortalama > 55 ms) hızlı modele geçer; sonuç bu sürüm için hatırlanır. */
function modelOlc(segMs) {
  if (olcum.bitti || algi.model !== 'kaliteli' || !['kurulum', 'basliyor', 'tur'].includes(durum)) return;
  if (olcum.atla > 0) { olcum.atla--; return; }   // ilk kareler ısınma, sayılmaz
  olcum.sayi++; olcum.toplam += segMs;
  // ~60 kare ölçülür; çok yavaşsa (eşiğin 3 katı) 10 karede karar verilir
  const erken = olcum.sayi >= 10 && olcum.toplam / olcum.sayi > MODEL_ESIK * 3;
  if (olcum.sayi < 60 && !erken) return;
  olcum.bitti = true; olcum.ort = olcum.toplam / olcum.sayi;
  const kaydetModel = (m) => { olcum.sonuc = m; if (!MODEL_ZORLA) { try { localStorage.setItem(MODEL_ANAHTAR, m); } catch (e) { /* yer yok */ } } };
  if (olcum.ort > MODEL_ESIK) {
    hataYaz(`maske yavaş (${olcum.ort.toFixed(0)} ms), hızlı modele geçiliyor`);
    fotoModelKarar = true;
    algi.modelDegistir('hizli').then((ok) => { if (ok) { kaydetModel('hizli'); isinmaBaslat(2, true); } }).catch((e) => hataYaz('model: ' + e.message));
  } else kaydetModel('kaliteli');
}

// ------------------------------------------------------------ engeller
const rnd = (a, b) => a + Math.random() * (b - a);
const sinir = (v, a, b) => Math.max(a, Math.min(b, v));
// Engel boyu, büyümesi ve sayısı zorluk tablosundan gelir.
/** Kameranın gerçekten gördüğü alan (tam görüntüde kenar boşlukları hariç): engeller yalnızca buraya düşer. */
function gorAlan() {
  const k = kapsa();
  return { x0: Math.max(0, k.ox), y0: Math.max(0, k.oy), x1: Math.min(W, k.ox + k.vw * k.s), y1: Math.min(H, k.oy + k.vh * k.s) };
}
function engelleriKur() {
  const N = oyuncular.length, A = gorAlan();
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
  const ustSinir = Math.max(H * 0.2, A.y0 + H * 0.05), altSinir = A.y1;
  // her görünen oyuncuya bir engel (birbirinin üstüne binmeden)
  for (const o of oyuncular) {
    if (!o.merkez || !o.bas) continue;
    let tamam = false;
    for (let d = 0; d < 24 && !tamam; d++) {
      const yay = 0.05 + d * 0.012;   // yer bulamadıkça biraz daha geniş ara
      const r = rnd(rMin, rMax) * (d > 12 ? 0.85 : 1);
      const y = sinir(rnd(o.bas.y + r * 0.4, o.merkez.y + H * 0.1), ustSinir + r * 0.4, altSinir - r * 0.55);
      const x = sinir(o.merkez.x + rnd(-yay, yay) * W, A.x0 + r, A.x1 - r);
      if (bosMu(x, y, r)) { ekle(x, y, r); tamam = true; }
    }
    // yine de yer yoksa oyuncu zaten başka bir engelin içinde demektir (yan yana duranlar)
  }
  for (let d = 0; liste.length < adet && d < 160; d++) {
    const r = rnd(rMin, rMax), x = rnd(A.x0 + r, A.x1 - r), y = rnd(ustSinir + r * 0.3, altSinir - r * 0.55);
    if (bosMu(x, y, r)) ekle(x, y, r);
  }
  for (const e of liste) engelHazirla(e, Z.bel);
  engeller = liste;
  karartYolu = null;
  okHazirla();
}
const kolay = { girdi: (u) => u * u, cikti: (u) => 1 - (1 - u) * (1 - u), ikisi: (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2) };
// Engel girişi: sonucu ortak bir diziye yazar (her karede yeni dizi oluşturulmaz).
const GK = [0, 0, 1, 1];
function girisKonumu(e, u) {
  switch (e.tur.giris) {
    case 'dus': { const k = kolay.girdi(u); GK[0] = e.x; GK[1] = e.y - (1 - k) * (e.y + e.r * 1.4); GK[2] = 1; GK[3] = Math.min(1, u * 4); return GK; }
    case 'yuvarlan': { const k = 1 - Math.pow(1 - u, 2.4); const b = e.yon < 0 ? -e.r * 1.3 : W + e.r * 1.3; GK[0] = b + (e.x - b) * k; GK[1] = e.y; GK[2] = 1; GK[3] = 1; return GK; }
    case 'uc': { const k = kolay.ikisi(u); const bx = e.yon < 0 ? -e.r * 1.2 : W + e.r * 1.2, by = -e.r * 1.2; GK[0] = bx + (e.x - bx) * k; GK[1] = by + (e.y - by) * k; GK[2] = 0.7 + 0.3 * k; GK[3] = 1; return GK; }
    default: {
      const k = Math.min(1, u / 0.7);
      const s = k < 1 ? 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2) : 1;
      GK[0] = e.x; GK[1] = e.y; GK[2] = Math.max(0.05, s); GK[3] = Math.min(1, u * 5); return GK;
    }
  }
}
const BOS_CIZGI = [];
// ---- belirginlik: halka/dolgu ve hale her engel için tur başında küçük tuvallere bir kez çizilir; her karede yalnızca
// bu tuvaller kopyalanır, üstüne birkaç yay (nabız, süre yayı). Gölge bulanıklığı (shadowBlur) gibi pahalı şeyler yok.
const BEYAZ = [0, 0.02, 0.034, 0.05];
function engelHazirla(e, bel) {
  e.bel = bel;
  if (bel.bugun) { e.sprite = null; } else {
    const bw = Math.max(bel.beyaz ? 2 : 0, e.r * BEYAZ[bel.beyaz]), lw = Math.max(3, e.r * bel.cizgi);
    const pay = lw / 2 + bw + 4, R = e.r + pay, n = Math.ceil(R * 2);
    const t = document.createElement('canvas'); t.width = n; t.height = n;
    const c = t.getContext('2d'), m = n / 2;
    const g = c.createRadialGradient(m, m, 0, m, m, e.r);
    g.addColorStop(0, `rgba(239,68,68,${bel.dolgu})`); g.addColorStop(0.6, `rgba(249,115,22,${bel.dolgu * 0.78})`); g.addColorStop(1, `rgba(239,68,68,${bel.dolgu * 0.9})`);
    c.fillStyle = g; c.beginPath(); c.arc(m, m, e.r, 0, TAM); c.fill();
    // çift çizgi: koyu alt halka + (varsa) beyaz dış çizgi + kırmızı halka → her arka planda görünür
    c.lineWidth = lw + 2 * bw + 5; c.strokeStyle = 'rgba(11,16,32,0.5)'; c.stroke();
    if (bw) { c.lineWidth = lw + 2 * bw; c.strokeStyle = '#FFFFFF'; c.stroke(); }
    c.lineWidth = lw; c.strokeStyle = '#EF4444'; c.stroke();
    c.beginPath(); c.arc(m, m, e.r * 0.5, 0, TAM); c.lineWidth = Math.max(2, e.r * 0.03); c.strokeStyle = 'rgba(255,255,255,0.55)'; c.stroke();
    e.sprite = t; e.spriteM = m; e.lw = lw; e.bw = bw;
  }
  if (bel.hale > 0) {   // açık renkli yumuşak hale (engel resminin arkasında)
    const n = Math.ceil(e.r * 2.1), t = document.createElement('canvas'); t.width = n; t.height = n;
    const c = t.getContext('2d'), m = n / 2, g = c.createRadialGradient(m, m, 0, m, m, m);
    const a = 0.75 * bel.hale;
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.62, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
    e.hale = t;
  } else e.hale = null;
}
/** Tehlike bölgesi. u: turun ilerleyişi (0..1). Bölge turun ilk anından tam görünür (engel henüz gelmeden). */
function bolgeCiz(c, e, u, ts, renkli = true) {
  const bel = e.bel || Z.bel, son = u > 0.66;
  const nabiz = 0.5 + 0.5 * Math.sin(ts * (son ? 18 : 6));
  if (bel.bugun) {   // en zor seviye: 1.2'deki görünüm
    if (!e.grad || e.gradC !== c) {
      const g = c.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.r);
      g.addColorStop(0, 'rgba(239,68,68,0.42)'); g.addColorStop(0.5, 'rgba(249,115,22,0.27)'); g.addColorStop(1, 'rgba(249,115,22,0.18)');
      e.grad = g; e.gradC = c; e.cizgi = [e.r * 0.2, e.r * 0.13];
    }
    c.save();
    c.globalAlpha = (0.26 + 0.16 * u) / 0.42;
    c.fillStyle = e.grad; c.beginPath(); c.arc(e.x, e.y, e.r, 0, TAM); c.fill();
    c.globalAlpha = 1;
    c.lineWidth = Math.max(5, e.r * 0.09); c.strokeStyle = 'rgba(11,16,32,0.35)'; c.stroke();
    c.setLineDash(e.cizgi); c.lineDashOffset = -ts * e.r * 0.7;
    c.lineWidth = Math.max(3, e.r * 0.05);
    if (renkli && son) { c.globalAlpha = 0.55 + 0.45 * nabiz; c.strokeStyle = '#F87171'; } else c.strokeStyle = 'rgba(251,146,60,0.95)';
    c.stroke(); c.setLineDash(BOS_CIZGI); c.globalAlpha = 1;
    c.beginPath(); c.arc(e.x, e.y, e.r * 0.5, 0, TAM);
    c.lineWidth = Math.max(2, e.r * 0.025); c.strokeStyle = 'rgba(248,113,113,0.5)'; c.stroke();
    c.restore();
    return;
  }
  if (!e.sprite) engelHazirla(e, bel);
  c.drawImage(e.sprite, e.x - e.spriteM, e.y - e.spriteM);
  if (!renkli) return;
  // nabız: halkanın dışında atan ikinci ince halka
  if (bel.nabiz > 0) {
    c.globalAlpha = bel.nabiz * (son ? 0.35 + 0.65 * nabiz : 0.2 + 0.5 * nabiz);
    c.beginPath(); c.arc(e.x, e.y, e.r + e.lw / 2 + e.bw + e.lw * (0.6 + 0.9 * nabiz * bel.nabiz), 0, TAM);
    c.lineWidth = Math.max(2, e.lw * 0.45); c.strokeStyle = son ? '#FCA5A5' : '#FECACA'; c.stroke();
    c.globalAlpha = 1;
  }
  // süre yayı: turun süresiyle geri sayar (çocuk zamanın azaldığını bölgenin üstünde görür)
  if (bel.yay > 0 && u < 1) {
    const yr = e.r + e.lw / 2 + e.bw + Math.max(3, e.r * 0.035 * bel.yay) + 2, bas = -Math.PI / 2, bit = bas + TAM * (1 - u);
    c.beginPath(); c.arc(e.x, e.y, yr, bas, bit);
    c.lineCap = 'round';
    c.lineWidth = Math.max(4, e.r * 0.045 * bel.yay) + 3; c.strokeStyle = 'rgba(11,16,32,0.6)'; c.stroke();
    c.lineWidth = Math.max(3, e.r * 0.045 * bel.yay); c.strokeStyle = son ? '#FDE047' : '#FEF08A'; c.stroke();
    c.lineCap = 'butt';
  }
}
/** Bölgelerin dışını hafifçe karartır (bölgeler göze batsın, oyuncular yine net görünsün). Tek yol, delikli. */
let karartYolu = null;
function karartCiz(c, bel) {
  if (!bel.karart || !engeller.length) return;
  if (!karartYolu || karartYolu.W !== W) {
    const y = new Path2D(); y.rect(0, 0, W, H);
    for (const e of engeller) { y.moveTo(e.x + e.r, e.y); y.arc(e.x, e.y, e.r, 0, TAM); }
    karartYolu = y; karartYolu.W = W;
  }
  c.fillStyle = `rgba(5,8,20,${bel.karart})`;
  c.fill(karartYolu, 'evenodd');
}
// ---- kaçış oku (kolay seviyeler): bölgenin içinde ya da kenarındaki oyuncunun yanında, dışarıyı gösteren yeşil ok
let okSprite = null, kacSprite = null;
function okHazirla() {
  const bel = Z.bel;
  if (!bel.ok) { okSprite = null; kacSprite = null; return; }
  const L = H * (bel.ok === 2 ? 0.17 : 0.12), T = L * 0.62, n = Math.ceil(L + 12), m = Math.ceil(T + 12);
  const t = document.createElement('canvas'); t.width = n; t.height = m;
  const c = t.getContext('2d'), cy = m / 2, x0 = 6, x1 = n - 6, govde = T * 0.42, bas = L * 0.45;
  c.beginPath();
  c.moveTo(x0, cy - govde / 2); c.lineTo(x1 - bas, cy - govde / 2); c.lineTo(x1 - bas, cy - T / 2); c.lineTo(x1, cy);
  c.lineTo(x1 - bas, cy + T / 2); c.lineTo(x1 - bas, cy + govde / 2); c.lineTo(x0, cy + govde / 2); c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 7; c.strokeStyle = 'rgba(11,16,32,0.85)'; c.stroke();
  c.fillStyle = '#22C55E'; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = '#DCFCE7'; c.stroke();
  okSprite = t; okSprite.L = L;
  if (bel.ok === 2) {
    const fs = Math.round(H * 0.06), k = document.createElement('canvas'), kc2 = k.getContext('2d');
    kc2.font = `700 ${fs}px "Space Grotesk", sans-serif`;
    const w = Math.ceil(kc2.measureText('KAÇ!').width + 16); k.width = w; k.height = Math.ceil(fs * 1.5);
    const kx = k.getContext('2d');
    kx.font = `700 ${fs}px "Space Grotesk", sans-serif`; kx.textAlign = 'center'; kx.textBaseline = 'middle';
    kx.lineJoin = 'round'; kx.lineWidth = 6; kx.strokeStyle = 'rgba(11,16,32,0.9)'; kx.strokeText('KAÇ!', w / 2, k.height / 2);
    kx.fillStyle = '#4ADE80'; kx.fillText('KAÇ!', w / 2, k.height / 2);
    kacSprite = k;
  } else kacSprite = null;
}
/** Oyuncunun gövdesi bir bölgenin içinde/kenarındaysa kaçış yönünü bulur. Dönen: açı (radyan) ya da null. */
function kacisYonu(o) {
  const n = o.nokta, m = o.merkez;
  if (!n || !m) return null;
  const yari = n[11].v > 0.3 && n[12].v > 0.3 ? Math.max(H * 0.04, Math.hypot(n[11].x - n[12].x, n[11].y - n[12].y) / 2) : H * 0.06;
  let ee = null, ed = Infinity;
  for (const e of engeller) { const d = Math.hypot(m.x - e.x, m.y - e.y) - e.r - yari; if (d < 0 && d < ed) { ed = d; ee = e; } }
  if (!ee) return null;
  const serbest = (a) => {   // o yöne gidince ekranda ve başka bölgenin dışında kalınıyor mu? (kaba puan)
    const adim = ee.r + yari * 2, x = m.x + Math.cos(a) * adim, y = m.y + Math.sin(a) * adim;
    let p = 0;
    if (x < yari || x > W - yari) p -= 3;
    if (y < H * 0.15 || y > H) p -= 1;
    for (const e of engeller) if (e !== ee && Math.hypot(x - e.x, y - e.y) < e.r + yari) p -= 2;
    return p + Math.min(x, W - x) / W;
  };
  const dx = m.x - ee.x, dy = m.y - ee.y, d = Math.hypot(dx, dy);
  let a = d > ee.r * 0.2 ? Math.atan2(dy, dx) : null;
  if (a !== null && serbest(a) < 0) a = null;
  if (a === null) a = serbest(0) >= serbest(Math.PI) ? 0 : Math.PI;   // ortadaysa: daha çok boş yer olan yana
  return { a, yari };
}
function kacisOklari(c) {
  if (!okSprite) return;
  for (const o of oyuncular) {
    if (!o.ok) o.ok = { x: 0, y: 0, a: 0, g: 0 };
    const k = performance.now() - o.gorulme < 900 ? kacisYonu(o) : null;
    const ok = o.ok;
    if (k) {
      const L = okSprite.L, mesafe = k.yari + L * 0.6;
      const hx = o.merkez.x + Math.cos(k.a) * mesafe, hy = o.merkez.y + Math.sin(k.a) * mesafe * 0.6;
      if (ok.g < 0.05) { ok.x = hx; ok.y = hy; ok.a = k.a; }
      ok.x += (hx - ok.x) * 0.3; ok.y += (hy - ok.y) * 0.3;
      let da = k.a - ok.a; while (da > Math.PI) da -= TAM; while (da < -Math.PI) da += TAM; ok.a += da * 0.3;
      ok.g = Math.min(1, ok.g + 0.2);
    } else ok.g = Math.max(0, ok.g - 0.15);
    if (ok.g <= 0) continue;
    c.save(); c.globalAlpha = ok.g;
    c.translate(ok.x, ok.y); c.rotate(ok.a);
    c.drawImage(okSprite, -okSprite.width / 2, -okSprite.height / 2);
    c.restore();
    if (kacSprite) { c.globalAlpha = ok.g; c.drawImage(kacSprite, ok.x - kacSprite.width / 2, ok.y - okSprite.height * 0.55 - kacSprite.height); c.globalAlpha = 1; }
  }
}
function engelleriCiz(c, t, ts) {
  const u = Math.min(1, t / TUR_MS);   // giriş hareketleri turun süresine göre ölçeklenir
  karartCiz(c, Z.bel);
  for (const e of engeller) bolgeCiz(c, e, u, ts);
  for (const e of engeller) {
    const g = girisKonumu(e, u);
    c.globalAlpha = g[3];
    if (e.hale) { const hr = e.r * 1.05 * g[2]; c.drawImage(e.hale, g[0] - hr, g[1] - hr, hr * 2, hr * 2); }
    engelCiz(c, e.tur, g[0], g[1], e.r * 0.92 * g[2], ts + e.faz);
    c.globalAlpha = 1;
  }
  kacisOklari(c);
}
// Kurulum ekranında seçilen bölümden 3 örnek engel (sol, sağ, üst orta): oyuncular mesafeyi görsün.
const ORNEK_YER = [[0.14, 0.6], [0.86, 0.6], [0.5, 0.3]];
let ornekler = null;
function ornekEngeller(c, ts) {
  const r = H * 0.12;
  if (!ornekler || ornekler.W !== W || ornekler.H !== H || ornekler.bel !== Z.bel) {
    ornekler = ORNEK_YER.map(([nx, ny]) => { const e = { x: W * nx, y: H * ny, r }; engelHazirla(e, Z.bel); return e; });
    ornekler.W = W; ornekler.H = H; ornekler.bel = Z.bel;
  }
  ORNEK_YER.forEach((_, i) => {
    const e = ornekler[i];
    bolgeCiz(c, e, 0.45, ts);
    if (e.hale) c.drawImage(e.hale, e.x - r * 1.05, e.y - r * 1.05, r * 2.1, r * 2.1);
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
function puanla(maske, mw, mh, k, iskeletler, roi = null, digerleri = []) {
  const GX = 160, GY = Math.max(40, Math.round(160 * H / W)), cw = W / GX, ch = H / GY;
  const hucreler = oyuncular.map(() => []);
  const varIsk = iskeletler.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  for (let gy = 0; gy < GY; gy++) {
    const Y = (gy + 0.5) * ch;
    for (let gx = 0; gx < GX; gx++) {
      const X = (gx + 0.5) * cw;
      let [u, v] = ekrandanNorma(k, X, Y);
      if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      if (roi) {   // canlı maske yalnızca ROI'yi kapsar; dışı arka plandır
        u = (u - roi[0]) / (roi[2] - roi[0]); v = (v - roi[1]) / (roi[3] - roi[1]);
        if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
      }
      if (maske[((v * mh) | 0) * mw + ((u * mw) | 0)] < 0.5) continue;
      let en = -1, ed = Infinity;
      for (const i of varIsk) { const d = iskeletMesafe(iskeletler[i], X, Y); if (d < ed) { ed = d; en = i; } }
      // oyuncu olmayan bir kişinin (izleyici) iskeletine daha yakın hücre o oyuncuya yazılmaz
      let disari = false;
      for (const n of digerleri) if (iskeletMesafe(n, X, Y) < ed) { disari = true; break; }
      if (!disari && en >= 0 && ed < H * 0.2) hucreler[en].push(X, Y);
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
    algi.kisiSayisi(Math.min(ayar.oyuncu + 2, 5));   // oyuncudan fazla kişi bulunur: içlerinden doğru olanlar seçilir
    seciliIdler = []; adaylar = [];
    turNo = 0; gecen = 0; toplam = (TEST_SN || ayar.sure * 60) * 1000;
    TUR_MS = turSuresi(1); SONUC_MS = sonucSuresi(TUR_MS); sonTurMu = false;
    fotolar.forEach((f) => URL.revokeObjectURL(f.url)); fotolar = []; fotoSay = 0; turKayit = [];
    engeller = []; turSonucu = null; duraklatildi = false; donmaBasi = 0; sonucBasi = 0; fotoBekle = null; sonTurGosterildi = 0;
    kurulumBaslat();
    Ses.ortamBaslat(bolum.ses);
  } finally { giriliyor = false; }
}
function kurulumBaslat() {
  durum = 'kurulum'; Muzik.durdur(); buyukSayac('');
  const N = oyuncular.length;
  $('kurCipler').innerHTML = oyuncular.map((o) => `<div class="cip" data-no="${o.no}"><span class="no" style="background:${o.renk}">${o.no}</span><span>bekleniyor</span></div>`).join('');
  $('kurBaslik').innerHTML = `${N === 1 ? 'Kameranın karşısına geç' : `${N} kişi kameranın karşısına geçsin`} <em style="color:${Z.renk}">· Zorluk: ${Z.ad}</em>`;
  $('kurDurdur').textContent = Tel ? 'Durdurmak için telefonun geri tuşuna basın.' : 'Durdurmak için ekrana dokunun.';
  kurKameraYazi(); kurArkaYazi(); kurAynaYazi(); gecikmeYaz();
  isinmaBaslat(3, true);
  goster('kurulum');
  const iz = akis && akis.getVideoTracks()[0];
  if (!iz || iz.readyState !== 'live') kameraAc().catch((e) => hataYaz('kamera: ' + ((e && e.name) || e)));
}
function kurAynaYazi() { const a = !!ka().ayna; $('kurAyna').querySelector('b').textContent = a ? 'Açık' : 'Kapalı'; $('kurAyna').setAttribute('aria-pressed', String(a)); }
function gecikmeYaz() { $('kurGecikme').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === ayar.gecikme))); }
function kurKameraYazi() { $('kurKamera').querySelector('span').textContent = ayar.kamera === 'user' ? 'Ön kamera' : 'Arka kamera'; }
function kurArkaYazi() { $('kurArka').querySelector('b').textContent = ARKA[ayar.arkaPlan].ad; $('kurArka').setAttribute('aria-label', `Arka plan: ${ARKA[ayar.arkaPlan].ad} (değiştir)`); }
function kurulumGuncelle() {
  const N = oyuncular.length, gorulen = Math.min(N, seciliSirali().length);
  document.querySelectorAll('#kurCipler .cip').forEach((el, i) => {
    const tamam = i < gorulen;
    if (el.classList.contains('tamam') !== tamam) { el.classList.toggle('tamam', tamam); el.lastElementChild.textContent = tamam ? 'göründü' : 'bekleniyor'; }
  });
}
/** BAŞLAT: örnek engeller ve panel kalkar, seçilen süre (3/5/10/20 sn) kadar geri sayım başlar (oyuncular yerine geçer).
 *  Geri tuşu (tarayıcıda ekrana dokunmak) geri sayımı iptal edip kurulum ekranına döner. */
function basliyor(now) {
  if (durum !== 'kurulum') return;
  durum = 'basliyor'; basliyorBasi = now; sonSayac = -1;
  goster('hud');
  SAYAC.kutu.classList.add('gizli');
  oyunIst = { kare: 0, sure: 0, bas: now, enKotu: 0 }; algi.istatistikSifirla(); fotoYedekSay = 0;
  olcFps = { kare: 0, bas: 0 }; fotoSure = { top: 0, say: 0 };
  isinmaBaslat(bolumModu() ? 1 : 2, false);
  Muzik.baslat(bolum.id, turSuresi(1));
}
/** Geri sayım iptal: kurulum ekranına dönülür (kamera açık kalır, seçilen oyuncular korunur). */
function geriSayimIptal() {
  if (durum !== 'basliyor') return;
  buyukSayac(''); Muzik.durdur();
  kurulumBaslat();
}
let buyukZaman = 0;
function buyukSayac(yazi, kucuk = false, ms = 0, sinif = '') {
  const b = $('buyukSayac');
  clearTimeout(buyukZaman);
  if (!yazi) { b.classList.add('gizli'); b.innerHTML = ''; return; }
  b.classList.remove('gizli'); b.classList.toggle('kucuk', kucuk); b.classList.toggle('dev', sinif === 'dev');
  b.innerHTML = `<span${ms ? ` style="animation-duration:${ms}ms"` : ''}>${yazi}</span>`;
  if (ms) buyukZaman = setTimeout(() => buyukSayac(''), ms);
}
let sonTurGosterildi = 0;
function turBaslat(now) {
  if (turNo > 0 && turKayit[turNo - 1]) turKayit[turNo - 1].sonucOlculen = Math.round(now - sonucBasi);
  if (olcekBekleyen) {   // çizim yavaş kaldıysa çözünürlük tur başında (engeller kurulmadan önce) düşer
    olcekBekleyen = false;
    if (ka().kalite === 'oto') { if (olcekNo < OLCEKLER.length - 1) { olcekNo++; boyutla(); hataYaz(`çözünürlük düşürüldü: ${W}x${H}`); } }
    else if (acilNo < 2) { acilNo++; boyutla(); ortaBildir('Görüntü çok yavaşladı', `Oyun donmasın diye çizim ${W}×${H} yapıldı`); }
  }
  turNo++;
  TUR_MS = turSuresi(turNo); SONUC_MS = sonucSuresi(TUR_MS);
  sonTurMu = toplam - gecen <= TUR_MS + SONUC_MS;
  durum = 'tur'; turBasi = now; sonTik = -1; turSonucu = null;
  engelleriKur();
  SAYAC.kutu.classList.remove('gizli', 'son');
  // "Son tur!" bir kez, kısa (en çok 0,8 sn; hızlı turlarda turun %30'u), ortada
  if (sonTurMu && !sonTurGosterildi) { sonTurGosterildi = turNo; sonTurSay++; buyukSayac('Son tur!', true, Math.round(Math.min(800, TUR_MS * 0.3))); }
  turKayit.push({ tur: turNo, T: TUR_MS, R: Math.round(SONUC_MS), engel: engeller.length, rOrt: engeller.length ? +(engeller.reduce((a, e) => a + e.r, 0) / engeller.length / H).toFixed(4) : 0, turOlculen: 0, sonucOlculen: 0 });
  Muzik.hiz(TUR_MS);
  Ses.geliyor();
  if (Z.bel.uyari) Ses.uyari();   // kolay seviyelerde: bölgeler belirdi
}
function engelleriSabitCiz(c, ts) {
  for (const e of engeller) bolgeCiz(c, e, 1, ts, false);
  for (const e of engeller) {
    if (e.hale) c.drawImage(e.hale, e.x - e.r * 1.05, e.y - e.r * 1.05, e.r * 2.1, e.r * 2.1);
    engelCiz(c, e.tur, e.x, e.y, e.r * 0.92, ts + e.faz);
  }
}
/** Sabit sahneyi (fotoğraf) kurar: arka plan + kişiler (ya da kamera karesi) + engeller. */
function fotoSahne(k, ts, seg) {
  if (bolumModu()) {
    fc.drawImage(arkaT, 0, 0);
    if (bolum.anim) bolum.anim(fc, W, H, ts);
    if (seg) {   // fotoğraf karesinin kendi maskesiyle
      katmanKur(seg, kaynakT, k, fKisiT, fkc, fGolgeT, fgc);
      golgeCiz(fc, fGolgeT, k, seg.roi); fc.drawImage(fKisiT, 0, 0);
    } else if (kisiHazir) { golgeCiz(fc, golgeT, golgeK, golgeRoi); fc.drawImage(kisiT, 0, 0); }
  } else { fc.fillStyle = '#0B1020'; fc.fillRect(0, 0, W, H); kapsaCiz(fc, kaynakT, k); }
  engelleriSabitCiz(fc, ts);
}
// Fotoğraf anı: resim HEMEN dondurulur, işçiye öncelikli bir iş gider (tüm kare, ham maske + vücut noktaları).
// Puanlar sonuç gelince işlenir. Sonuç gelmezse (en çok 1,5 sn; kısa sonuç süresinde onun %80'i) son bilinen veri
// 600 ms'den yeniyse onunla, değilse herkes "görünmedi / 0". Tur ve sonuç süreleri bu yüzden uzamaz.
let fotoBekle = null, fotoNo = 0, sonucGelis = 0, fotoYedekSay = 0, fotoSure = { top: 0, say: 0 };
function fotoCek(now) {
  if (turKayit[turNo - 1]) turKayit[turNo - 1].turOlculen = Math.round(now - turBasi);
  const k = kapsa();
  const fw = goruntuGen(k), fh = Math.round(fw * k.vh / k.vw);
  if (kaynakT.width !== fw || kaynakT.height !== fh) { kaynakT.width = fw; kaynakT.height = fh; }
  kyc.drawImage(video, 0, 0, fw, fh);
  if (fotoT.width !== W || fotoT.height !== H) { fotoT.width = W; fotoT.height = H; }
  fotoSahne(k, now / 1000, null);
  turSonucu = null; sonucGelis = 0;
  durum = 'sonuc'; sonucBasi = now; sarsinti = 1;
  SAYAC.kutu.classList.add('gizli');
  Ses.deklansor(); Muzik.egil();
  const id = ++fotoNo, bu = oturum;
  fotoBekle = { id, k, t0: now, sinir: Math.min(1500, SONUC_MS * 0.8) };
  gonderilen.foto++;
  kareAl(kaynakT, fw, fh)
    .then((bm) => { if (fotoBekle && fotoBekle.id === id) fotoBekle.gonder = performance.now(); return algi.is(bm, { seg: true, poz: true, foto: true }); })
    .then((r) => { if (fotoBekle && fotoBekle.id === id && bu === oturum) fotoSonuc(r, performance.now()); else kapatSonuc(r); })
    .catch((e) => hataYaz('foto: ' + ((e && e.message) || e)));
}
function fotoSonuc(r, now) {
  const b = fotoBekle; fotoBekle = null;
  if (!b) { kapatSonuc(r); return; }
  const k = b.k;
  let maske = null, mw = 0, mh = 0, mroi = null, mk = k, ozetler = [];
  if (r && r.seg) { maske = r.seg.ham; mw = r.seg.w; mh = r.seg.h; }
  if (r && r.poz) ozetler = r.poz.map((l) => pozOzet(l, k));
  // fotoğraf işi yavaşsa (süre aşımı ya da sınırın yarısından uzun) sonraki turlar için hızlı modele geçilir
  if (r && r.seg && b.gonder) {
    const sure = now - b.gonder;
    fotoSure.top += sure; fotoSure.say++;
    if (algi.model === 'kaliteli' && sure > b.sinir / 2) fotoModelGec(`fotoğraf işi ${Math.round(sure)} ms`);
  }
  if (!r || !r.seg) {
    if (algi.model === 'kaliteli') fotoModelGec('fotoğraf işi süre aşımı');
    fotoYedekSay++;
    // "son bilinen veri": fotoğraf anından en çok 600 ms önceki canlı maske
    const taze = sonVeri && b.t0 - sonVeri.zaman < 600;
    hataYaz('foto sonucu gelmedi: ' + (taze ? 'son veriyle' : 'görünmedi'));
    if (taze) { maske = sonVeri.ham; mw = sonVeri.w; mh = sonVeri.h; mroi = sonVeri.roi; mk = sonVeri.k; }
  }
  if (ozetler.length) adayEsle(ozetler, now);   // aynı kişi izleri: oyuncu kilidi fotoğrafta da geçerli
  const at = eslestir(ozetler, now);
  const iskeletler = oyuncular.map((o, i) => {
    if (at[i] >= 0) { const z = ozetler[at[i]]; o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; o.adayId = z.id; return z.n; }
    return b.t0 - o.gorulme < 600 ? o.nokta : null;
  });
  // oyuncuya eşleşmeyen kişiler (izleyiciler): onların vücudu oyunculara puan kaybettirmez
  const digerleri = ozetler.filter((z, d) => !at.includes(d)).map((z) => z.n);
  // puan ham maskeden (fotoğraf karesinin kendisi, 0,5 eşik)
  const sonuc = maske ? puanla(maske, mw, mh, mk, iskeletler, mroi, digerleri) : oyuncular.map((o) => ({ durum: 'yok', puan: 0, carpismalar: [], etiket: o.bas }));
  if (r && r.seg && bolumModu()) fotoSahne(k, b.t0 / 1000, r.seg);   // kişiler fotoğraf karesinin kendi maskesiyle
  kapatSonuc(r);
  sonuc.forEach((x, i) => {
    const o = oyuncular[i];
    o.puan += x.puan;
    if (x.puan > 0) o.kacis++;
    if (x.carpismalar.length) o.carpma++;
    if (x.durum !== 'yok') o.enIyi = Math.max(o.enIyi, x.puan);
    x.toplam = o.puan;
  });
  turSonucu = sonuc; sonucGelis = now;
  const olc = SONUC_MS / 2400;
  setTimeout(() => {
    if (sonuc.some((x) => x.carpismalar.length)) Ses.carpma();
    if (sonuc.some((x) => x.puan > 0)) setTimeout(() => Ses.kacis(), 120 * olc);
  }, Math.max(0, 220 * olc - (now - b.t0)));
  // bellek dolmasın: ilk 12 tur hep, sonra her 3 turda bir; en çok 40 fotoğraf
  if ((turNo <= FOTO_ILK || turNo % 3 === 0) && fotoSay < FOTO_EN_FAZLA) { fotoSay++; kaydet(); }
}
function kaydet() {
  const kw = Math.min(W, ka().kalite === 'oto' ? 1024 : 1920), kh = Math.round(kw * H / W);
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
  if (fotoBekle && now - fotoBekle.t0 > fotoBekle.sinir) fotoSonuc(null, now);
  if (now - sonucBasi < SONUC_MS) return;
  if (fotoBekle) fotoSonuc(null, now);
  if (gecen >= toplam) { if (turKayit[turNo - 1]) turKayit[turNo - 1].sonucOlculen = Math.round(now - sonucBasi); oyunBitti(); }
  else turBaslat(now);
}

// ------------------------------------------------------------ çizim
let etiketSay = 0, sonTurSay = 0;   // deneme sayaçları
function etiketCiz(c, x, y, renk, yazi, alfa = 1) {
  etiketSay++;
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
  const tek = oyuncular.length === 1;   // tek oyuncuda başın üstünde numara gösterilmez
  if (durum === 'kurulum' || durum === 'basliyor') {
    // kim oyuncu sayılıyor: seçilenler numaralı renkli çerçeve (soldan sağa; geri sayımın sonunda bu sırayla verilir),
    // sayılmayanlar ince gri kesik çerçeve
    const sec = seciliSirali();
    for (const z of sonOzetler) {
      if (!z.kutu) continue;
      const i = sec.indexOf(z), pay = H * 0.025, k = z.kutu;
      const x = k.x0 - pay, y = k.y0 - pay, w = k.x1 - k.x0 + pay * 2, h = Math.min(H - y, k.y1 - k.y0 + pay * 2);
      c.save();
      c.beginPath(); c.roundRect(x, y, w, h, H * 0.03);
      if (i >= 0) {
        c.lineWidth = Math.max(5, H * 0.012); c.strokeStyle = 'rgba(11,16,32,0.6)'; c.stroke();
        c.lineWidth = Math.max(3, H * 0.007); c.strokeStyle = RENK[i]; c.stroke();
        c.restore();
        etiketCiz(c, x + w / 2, sinir(y - H * 0.045, H * 0.05, H * 0.9), RENK[i], NO_YAZI[i + 1], 1);
      } else {
        CIZGI_DESEN[0] = H * 0.02; CIZGI_DESEN[1] = H * 0.014; c.setLineDash(CIZGI_DESEN);
        c.lineWidth = Math.max(2, H * 0.004); c.strokeStyle = 'rgba(241,245,249,0.45)'; c.stroke();
        c.setLineDash(BOS_CIZGI); c.restore();
      }
    }
    return;
  }
  if (tek) return;
  for (const o of oyuncular) {
    if (!o.bas) continue;
    const hx = o.bas.x, hy = o.bas.y - H * 0.075;
    if (!o.gBas) o.gBas = { x: hx, y: hy };
    o.gBas.x += (hx - o.gBas.x) * 0.35; o.gBas.y += (hy - o.gBas.y) * 0.35;
    const kayip = now - o.gorulme > 1200;
    etiketCiz(c, o.gBas.x, sinir(o.gBas.y, H * 0.05, H * 0.9), o.renk, kayip ? '?' : NO_YAZI[o.no], kayip ? 0.45 : 1);
  }
}
const NO_YAZI = ['0', '1', '2', '3'];
const ETIKET = { uzak: 'uzağa kaçtı', yakin: 'son anda kaçtı', carpti: 'çarptı', ucuna: 'ucuna değdi', yok: 'görünmedi' };
/** Sonuç kutusu: büyük puan, altında "N. oyuncu …", en altta küçük "toplam N". */
function yaziKutusu(c, bas, ana, alt, alt2, renk, cerceve, olcek) {
  const fh = H * 0.065 * olcek, ah = H * 0.03 * olcek, th = H * 0.026 * olcek;
  c.font = `700 ${Math.round(fh)}px "Space Grotesk", sans-serif`;
  const w1 = c.measureText(ana).width;
  c.font = `600 ${Math.round(ah)}px Inter, sans-serif`;
  const w2 = c.measureText(alt).width;
  c.font = `600 ${Math.round(th)}px Inter, sans-serif`;
  const w3 = alt2 ? c.measureText(alt2).width : 0;
  const w = Math.max(w1, w2, w3) + H * 0.05, h = fh + ah + (alt2 ? th + H * 0.012 : 0) + H * 0.035;
  const ust = H * 0.13;
  // başın üstüne koy; yer yoksa yüzü kapatmasın diye başın yanına
  let x = bas.x, y = bas.y - H * 0.05 - h / 2;
  if (y - h / 2 < ust) { y = bas.y + h * 0.35; x = bas.x + (bas.x < W / 2 ? 1 : -1) * (w / 2 + H * 0.11); }
  x = sinir(x, w / 2 + 6, W - w / 2 - 6); y = sinir(y, h / 2 + ust, H - h / 2 - H * 0.03);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = H * 0.03;
  c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, H * 0.022); c.fillStyle = 'rgba(11,16,32,0.92)'; c.fill();
  c.shadowBlur = 0; c.lineWidth = Math.max(2, H * 0.005); c.strokeStyle = cerceve; c.stroke();
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const y0 = y - h / 2 + H * 0.012;
  c.font = `700 ${Math.round(fh)}px "Space Grotesk", sans-serif`; c.fillStyle = renk;
  c.fillText(ana, x, y0 + fh * 0.88);
  c.font = `600 ${Math.round(ah)}px Inter, sans-serif`; c.fillStyle = '#CBD5E1';
  c.fillText(alt, x, y0 + fh + ah * 0.95);
  if (alt2) {
    c.font = `600 ${Math.round(th)}px Inter, sans-serif`; c.fillStyle = '#7DD3FC';
    c.fillText(alt2, x, y0 + fh + ah + H * 0.012 + th * 0.95);
  }
  c.restore();
}
const CIZGI_DESEN = [0, 0];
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
      CIZGI_DESEN[0] = H * 0.02; CIZGI_DESEN[1] = H * 0.014; c.setLineDash(CIZGI_DESEN);
      c.lineWidth = H * 0.012; c.strokeStyle = '#0B1020'; c.beginPath(); c.moveTo(r.cizgi.x1, r.cizgi.y1); c.lineTo(r.cizgi.x2, r.cizgi.y2); c.stroke();
      c.lineWidth = H * 0.006; c.strokeStyle = o.renk; c.stroke(); c.setLineDash(BOS_CIZGI);
      for (let j = 0; j < 2; j++) {
        const x = j ? r.cizgi.x2 : r.cizgi.x1, y = j ? r.cizgi.y2 : r.cizgi.y1;
        c.beginPath(); c.arc(x, y, H * 0.012, 0, TAM); c.fillStyle = o.renk; c.fill(); c.lineWidth = H * 0.005; c.strokeStyle = '#0B1020'; c.stroke();
      }
      c.restore();
    }
    if (!r.etiket) return;   // hiç görünmeyen (yeri bilinmeyen) oyuncu için kutu yok
    if (!r.yazi) {   // yazılar bir kez hazırlanır
      r.yazi = r.durum === 'yok' ? '0' : r.puan > 0 ? `+${r.puan}` : `−${Math.abs(r.puan)}`;
      r.altYazi = `${o.no}. oyuncu ${ETIKET[r.durum]}`; r.toplamYazi = `toplam ${r.toplam != null ? r.toplam : o.puan}`;
    }
    const olcek = sabit ? 1 : (a < 1 ? 0.6 + 0.4 * a + Math.sin(a * Math.PI) * 0.15 : 1);
    const renk = r.puan > 0 ? '#5EEAD4' : r.puan < 0 ? '#FDBA74' : '#CBD5E1';
    c.save(); c.globalAlpha = a;
    yaziKutusu(c, r.etiket, r.yazi, r.altYazi, r.toplamYazi, renk, o.renk, olcek);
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
    // puanlar geç geldiyse yazılar geldikleri anda belirmeye başlar
    if (turSonucu) sonucKatmani(sc, oz - Math.max(sonucBasi, sonucGelis - 250 * SONUC_MS / 2400), false);
    if (t < flas) { sc.globalAlpha = 0.85 * (1 - t / flas); sc.fillStyle = '#FFFFFF'; sc.fillRect(-20, -20, W + 40, H + 40); sc.globalAlpha = 1; }
    sc.restore();
    return;
  }
  if (bolumModu()) {
    sc.drawImage(arkaT, 0, 0);
    if (bolum.anim) bolum.anim(sc, W, H, now / 1000);
    // kişi katmanı hazır değilse (kamera yeni açıldı) eski kare ya da odanın kendisi asla gösterilmez
    if (kisiHazir) { golgeCiz(sc, golgeT, golgeK, golgeRoi); sc.drawImage(kisiT, 0, 0); }
  } else if (akis && video.readyState >= 2 && video.videoWidth) {
    if (ka().tam) { sc.fillStyle = '#0B1020'; sc.fillRect(0, 0, W, H); }   // tam görüntüde kenar boşlukları
    kapsaCiz(sc, video, kapsaAnlik());   // düz kamera: canlı görüntü doğrudan (algılama beklenmez)
  } else { sc.fillStyle = '#0B1020'; sc.fillRect(0, 0, W, H); }
  if (durum === 'kurulum') ornekEngeller(sc, now / 1000);
  if (durum === 'tur') engelleriCiz(sc, oz - turBasi, ts);
  oyuncuEtiketleri(sc, now);
  sc.restore();
}

// ------------------------------------------------------------ göstergeler
// Oyun sırasında ekranda yalnızca oyun var: kalıcı gösterge yok. Yalnızca turun 3-2-1 sayacı (hafif, kutusuz) kalır.
function dk(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
const SAYAC = { kutu: $('sayac'), sayi: $('sayacSayi'), halka: $('sayacHalka'), son: -1 };
/** Sayaç her turda 3-2-1 sayar; her sayı T/3 sürer (T=1 sn'de üçü bir saniyede geçer). */
function sayacGuncelle(now) {
  const t = now - turBasi, kalan = Math.max(0, TUR_MS - t);
  const sn = sinir(3 - Math.floor(t / (TUR_MS / 3)), 1, 3);
  if (sn !== sonTik) {
    sonTik = sn; SAYAC.sayi.textContent = NO_YAZI[sn]; SAYAC.kutu.classList.toggle('son', sn === 1);
    SAYAC.halka.style.stroke = sn === 1 ? '#F87171' : '#67E8F9';
    Ses.tik(sn === 1);
  }
  const d = Math.round(232.5 * (1 - kalan / TUR_MS));
  if (d !== SAYAC.son) { SAYAC.son = d; SAYAC.halka.style.strokeDashoffset = d; }
}

// ------------------------------------------------------------ ana döngü
// Hız ölçümü (yapımcı için): oyun başına çizim hızı, algılama/poz sayısı ve süreleri.
let oyunIst = { kare: 0, sure: 0, bas: 0, enKotu: 0 }, olcFps = { kare: 0, bas: 0 }, sonOyunYazi = '';
function zamaniKaydir(fark) {
  turBasi += fark; sonucBasi += fark; basliyorBasi += fark;
  if (sonucGelis) sonucGelis += fark;
  if (fotoBekle) fotoBekle.t0 += fark;
}
function dongu(now) {
  requestAnimationFrame(dongu);
  donguSay++;
  if (kamAyarAcik) onizlemeCiz();
  const ham = sonZaman ? now - sonZaman : 0;
  const dt = Math.min(400, ham); sonZaman = now;   // oyun saati gerçek zamanla gider (uzun takılmalar sayılmaz)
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
  const oyunda = durum === 'basliyor' || durum === 'tur' || durum === 'sonuc';
  if (oyunda && !durgun && ham > 0 && ham < 1000) {
    oyunIst.kare++; oyunIst.sure += ham; if (ham > oyunIst.enKotu) oyunIst.enKotu = ham;
    // Otomatik: çizim 2 sn boyunca 45 kare/sn'nin altında kalırsa bir sonraki turda çözünürlük düşer.
    // Seçilen kalite (HD / Full HD / En yüksek) korunur; yalnızca 3 sn boyunca 15 kare/sn'nin altına inerse oyun donmasın diye
    // bir basamak iner ve bu ortada yazılır (sessizce değil).
    if (!olcFps.bas) { olcFps.bas = now; olcFps.kare = 0; } else olcFps.kare++;
    const oto = ka().kalite === 'oto', pencere = oto ? 2000 : 3000;
    if (now - olcFps.bas >= pencere) {
      const f = olcFps.kare * 1000 / (now - olcFps.bas);
      if (!OLCEK_SABIT) {
        if (oto && f < 45 && olcekNo < OLCEKLER.length - 1) olcekBekleyen = true;
        if (!oto && f < 15 && acilNo < 2) olcekBekleyen = true;
      }
      olcFps.bas = now; olcFps.kare = 0;
    }
  } else olcFps.bas = 0;
  modelGecisiBak();
  if (!durgun) {
    besle(now);
    if (durum === 'kurulum') kurulumGuncelle();
    else if (durum === 'basliyor') {
      const GS = ayar.gecikme * 1000, t = now - basliyorBasi, n = ayar.gecikme - Math.floor(t / 1000);
      if (n !== sonSayac) {
        sonSayac = n;
        if (n >= 1) { buyukSayac(String(n), false, 0, 'dev'); if (n <= 3) Ses.tik(n === 1); }   // tık yalnızca son 3 saniyede
        else { buyukSayac('BAŞLA!', true, 0, 'dev'); Ses.tik(true); }
      }
      if (t >= GS + 500) { buyukSayac(''); oyunculariAta(now); turBaslat(now); }
    } else if (durum === 'tur') {
      gecen += dt; sayacGuncelle(now);
      if (now - turBasi >= TUR_MS) fotoCek(now);
    } else if (durum === 'sonuc') {
      gecen += dt; turSonuGuncelle(now);
    }
  }
  if (kameraGerekli()) {
    const c0 = performance.now();
    ciz(now);
    if (durum === 'tur') { const c = performance.now() - c0; oyunIst.cizTur = (oyunIst.cizTur || 0) + c; oyunIst.cizSay = (oyunIst.cizSay || 0) + 1; if (c > (oyunIst.cizEnKotu || 0)) oyunIst.cizEnKotu = c; }
  }
  if (HATA_GOSTER) {
    fpsSay++;
    if (now - fpsZaman > 1000) { fps = fpsSay; fpsSay = 0; fpsZaman = now; }
    hataYaz(null);
  }
}
/** "yapımcı için" satırı: uzaktan hız teşhisi (ekran görüntüsüyle gönderilir). */
function hizSatiri(oyunSonu) {
  const a = algi, i = a.ist, sn = Math.max(0.001, (performance.now() - i.bas) / 1000);
  const parca = [];
  if (oyunSonu && oyunIst.sure > 0) parca.push(`${Math.round(oyunIst.kare * 1000 / oyunIst.sure)} kare/sn`);
  if (oyunSonu) {
    parca.push(i.seg ? `algılama ${(i.seg / sn).toFixed(i.seg / sn < 10 ? 1 : 0)}/sn ${Math.round(i.segMsTop / i.seg)} ms` : 'algılama –');
    parca.push(i.poz ? `poz ${(i.poz / sn).toFixed(i.poz / sn < 10 ? 1 : 0)}/sn ${Math.round(i.pozMsTop / i.poz)} ms` : 'poz –');
  }
  parca.push(a.model === 'hizli' ? 'hızlı' : 'kaliteli');
  parca.push(a.gpu.seg && a.gpu.poz ? 'GPU' : !a.gpu.seg && !a.gpu.poz ? 'CPU' : 'GPU+CPU');
  parca.push(a.isciAcik ? 'işçi açık' : 'işçi kapalı');
  parca.push(`${W}×${H}`);
  parca.push(bolumModu() ? 'bölüm resmi' : 'düz kamera');
  if (oyunSonu) parca.push(`foto ${fotoSure.say ? Math.round(fotoSure.top / fotoSure.say) : '–'} ms · kaçan ${fotoYedekSay}`);
  parca.push(`kamera ${kameraYazi()}${ka().kalite !== 'oto' ? ` ${KALITE[ka().kalite].ad}` : ''}${ka().ayna ? ' aynalı' : ''}`);
  parca.push(SURUM);
  return `yapımcı için: ${parca.join(' · ')}`;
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
  fotoBekle = null;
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
  sonOyunYazi = hizSatiri(true); $('hizYazi').textContent = sonOyunYazi;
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
  fotoBekle = null;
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
    <p style="font-size:12px">Birden fazla engele çarpan, her biri için ayrı puan kaybeder.${Tel && Tel.surum ? ` · Sürüm ${Tel.surum()}` : ''}</p>
    <ul class="yardim-liste kucuk-liste">
      <li><b class="n">6</b><span>Arka plan: Düz kamera en akıcısı; Bölüm resmi arkanızı bölümün resmine çevirir.</span></li>
      <li><b class="n">7</b><span>${Tel ? 'Durdurmak için telefonun geri tuşuna basın.' : 'Durdurmak için ekrana dokunun.'}</span></li>
    </ul>
    <p class="yapimci">${sonOyunYazi || hizSatiri(false)}</p></div></div>`,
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
  sec('arkaSec', ayar.arkaPlan, (v) => { ayar.arkaPlan = v; ayarKaydet(); });
  $('arkaAciklama').textContent = ARKA[ayar.arkaPlan].yazi;
  const z = ZORLUK[ayar.zorluk];
  $('zorlukAd').textContent = z.ad; $('zorlukAd').style.color = z.renk; $('zorlukAciklama').textContent = z.yazi;
  document.querySelectorAll('.bolum').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === ayar.bolum)));
  $('kameraDugme').setAttribute('aria-label', 'Kamera ayarları');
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
/** Arka plan seçimi (menüden ya da kurulum ekranından; kurulumda canlı karşılaştırılabilir). */
function arkaDegistir(v) {
  if (v !== 'kamera' && v !== 'bolum') return;
  ayar.arkaPlan = v; ayarKaydet(); menuKur(); kurArkaYazi();
  kisiHazir = false; besleniyor = false; oturum++; sonVideoZaman = -1; algi.sifirla();
  if (kameraGerekli()) bildir(`Arka plan: ${ARKA[v].ad}`, 1400);
}
async function kameraDegistir() {
  Ses.dokun();
  ayar.kamera = ayar.kamera === 'user' ? 'environment' : 'user'; ayarKaydet(); menuKur(); kurKameraYazi(); kurAynaYazi(); acilNo = 0; boyutla();
  try { await kameraAc(); bildir(ayar.kamera === 'user' ? 'Ön kamera açıldı' : 'Arka kamera açıldı'); } catch (e) { bildir('Kamera değiştirilemedi'); }
}

// ------------------------------------------------------------ kamera ayarları ekranı
// Her değişiklik o an uygulanır (canlı önizleme). Kalite, kare hızı, lens ve yakınlaştırma kamerayı yeniden açar;
// sağ-sol çevir ve tam görüntü yalnızca çizimi değiştirir. Ön ve arka kamera ayarları ayrı hatırlanır.
let kamAyarAcik = false, kamAciliyor = false;
const [onT, onC] = [$('kaTuval'), $('kaTuval').getContext('2d', { alpha: false })];
function kamAyarAc() {
  kamAyarAcik = true; $('kamAyar').classList.add('acik');
  if (!akis && modelHazir) kameraYenidenAc();
  kamAyarYaz();
}
function kamAyarKapat() {
  kamAyarAcik = false; $('kamAyar').classList.remove('acik');
  menuKur(); if (durum === 'kurulum') { kurKameraYazi(); kurAynaYazi(); }
}
function kameraYenidenAc() {
  kamAciliyor = true; kamAyarYaz();
  return kameraAc().catch((e) => { hataYaz('kamera: ' + ((e && e.name) || e)); ortaBildir('Kamera açılamadı', 'Başka bir ayar seçip tekrar deneyin.'); })
    .finally(() => { kamAciliyor = false; kamAyarYaz(); });
}
function kamAyarDegis(alan, deger) {
  const a = ka();
  if (a[alan] === deger) return;
  a[alan] = deger; ayarKaydet();
  if (alan === 'kalite') { acilNo = 0; olcekNo = 0; }
  if (['kalite', 'fps', 'lens', 'zoom'].includes(alan)) kameraYenidenAc();
  else { boyutla(); kisiTemizle(); ornekler = null; }   // ayna / tam görüntü: eski kişi katmanı yeni yerleşimle çizilmez
  if (durum === 'kurulum') kurAynaYazi();
  kamAyarYaz();
}
function kamAyarYaz() {
  if (!$('kamAyar')) return;
  const a = ka(), b = kameraBilgi;
  const sec = (id, v, fn) => $(id).querySelectorAll('button').forEach((x) => {
    x.setAttribute('aria-pressed', String(String(v) === x.dataset.v));
    x.onclick = () => { Ses.dokun(); fn(x.dataset.v); };
  });
  sec('kaKamera', ayar.kamera, (v) => { if (v !== ayar.kamera) { ayar.kamera = v; ayarKaydet(); acilNo = 0; olcekNo = 0; kameraYenidenAc(); kamAyarYaz(); } });
  sec('kaKalite', a.kalite, (v) => kamAyarDegis('kalite', v));
  sec('kaFps', a.fps, (v) => kamAyarDegis('fps', Number(v)));
  sec('kaZoom', a.zoom ? 1 : 0, (v) => kamAyarDegis('zoom', v === '1'));
  sec('kaTam', a.tam ? 1 : 0, (v) => kamAyarDegis('tam', v === '1'));
  sec('kaAyna', a.ayna ? 1 : 0, (v) => kamAyarDegis('ayna', v === '1'));
  $('kaKaliteNot').textContent = {
    oto: 'Telefon kendisi ayarlar; yavaşlarsa görüntüyü küçültür.',
    hd: '1280×720. Çoğu telefonda akıcı.',
    fhd: '1920×1080. Televizyonda net görünür.',
    max: 'Kameranın verebildiği en yüksek boy. Pili daha çabuk bitirir.',
  }[a.kalite];
  const fpsNot = $('kaFpsNot');
  fpsNot.className = 'ka-not' + (a.fps === 60 && b.fpsEnFazla && b.fpsEnFazla < 60 ? ' uyari' : '');
  fpsNot.textContent = a.fps === 60 && b.fpsEnFazla && b.fpsEnFazla < 60 ? `Bu kamera en çok ${b.fpsEnFazla} kare verebiliyor.` : '';
  // geniş açı: telefonun sunduğu kadar
  $('kaZoomSatir').classList.toggle('gizli', !b.zoomVar);
  const lensler = b.lensler || [];
  $('kaLensSatir').classList.toggle('gizli', lensler.length < 2);
  $('kaLens').innerHTML = ['', ...lensler].map((id, i) => `<button type="button" data-v="${id}">${i ? `Lens ${i}` : 'Otomatik'}</button>`).join('');
  sec('kaLens', a.lens, (v) => kamAyarDegis('lens', v));
  const genis = $('kaGenisNot');
  genis.className = 'ka-not' + (!b.zoomVar && lensler.length < 2 ? ' uyari' : '');
  genis.textContent = !b.zoomVar && lensler.length < 2 ? 'Bu telefonda geniş açı yok. "Tam görüntü" kameranın gördüğünün hepsini gösterir.'
    : lensler.length >= 2 ? 'Önizlemede en geniş gösteren lensi seçin.' : '';
  // kameranın gerçekte verdiği
  const bilgi = $('kaBilgi');
  if (kamAciliyor) bilgi.innerHTML = '<span>Kamera açılıyor</span><div class="cubuk"><i style="animation:dolma 3.2s cubic-bezier(.2,.7,.3,1) forwards"></i></div>';
  else bilgi.textContent = akis ? `${ayar.kamera === 'user' ? 'Ön' : 'Arka'} kamera · ${kameraYazi()}` : 'Kamera kapalı';
}
/** Ayarlar ekranındaki canlı önizleme: oyundaki gibi (sağ-sol çevir, tam görüntü). */
function onizlemeCiz() {
  const r = onT.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(2, Math.min(1280, Math.round(r.width * dpr))), h = Math.max(2, Math.min(1280, Math.round(r.height * dpr)));
  if (onT.width !== w || onT.height !== h) { onT.width = w; onT.height = h; }
  onC.fillStyle = '#000'; onC.fillRect(0, 0, w, h);
  if (!akis || video.readyState < 2 || !video.videoWidth) return;
  const vw = video.videoWidth, vh = video.videoHeight, a = ka();
  const s = a.tam ? Math.min(w / vw, h / vh) : Math.max(w / vw, h / vh);
  onC.save();
  if (a.ayna) { onC.translate(w, 0); onC.scale(-1, 1); }
  onC.drawImage(video, (w - vw * s) / 2, (h - vh * s) / 2, vw * s, vh * s);
  onC.restore();
}
/** Ortada kısa bildirim (kendiliğinden kapanır, dolan çubuklu). */
let obZaman = 0;
function ortaBildir(baslik, alt = '', ms = 3200) {
  $('obBaslik').textContent = baslik; $('obAlt').textContent = alt;
  const c = $('obCubuk'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = `dolma ${ms}ms linear forwards`;
  $('ortaBildir').classList.remove('gizli');
  clearTimeout(obZaman); obZaman = setTimeout(() => $('ortaBildir').classList.add('gizli'), ms);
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
  const a = algi;
  el.textContent = `fps ${fps} · maske ${a.model} ${(a.segMs || 0).toFixed(1)}ms ${a.gpu.seg ? 'GPU' : 'CPU'}${a.filtre ? '' : ' filtresiz'} · poz ${(a.pozMs || 0).toFixed(1)}ms ${a.gpu.poz ? 'GPU' : 'CPU'} · işçi ${a.isciAcik ? 'açık' : 'kapalı'} · ${ayar.arkaPlan} · roi ${roi ? roi.join(',') : 'tüm'} · kişi ${sonOzetler.length} · ${W}x${H} · video ${video.videoWidth}x${video.videoHeight}\n`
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
      await algi.yukle((oran, adim) => {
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
  if (kamAyarAcik) { kamAyarKapat(); return true; }
  if (durum === 'kurulum') { menuyeDon(); return true; }
  if (durum === 'basliyor') { geriSayimIptal(); return true; }
  if (['tur', 'sonuc'].includes(durum)) { durdur(); return true; }
  if (durum === 'bitti') { menuyeDon(); return true; }
  return false;
};
window.addEventListener('resize', () => { boyutla(); });
$('basla').onclick = () => { Ses.hazirla(); Ses.dokun(); oyunaGir(); };
$('yardimDugme').onclick = () => { Ses.dokun(); yardim(); };
$('sesDugme').onclick = () => { ayar.ses = !ayar.ses; ayarKaydet(); Ses.acik = ayar.ses; Ses.dokun(); menuKur(); };
$('kameraDugme').onclick = () => { Ses.dokun(); kamAyarAc(); };
$('kurAyar').onclick = () => { Ses.dokun(); kamAyarAc(); };
$('kurAyna').onclick = () => { Ses.dokun(); kamAyarDegis('ayna', !ka().ayna); };
$('kurGecikme').querySelectorAll('button').forEach((b) => { b.onclick = () => { Ses.dokun(); ayar.gecikme = Number(b.dataset.v); ayarKaydet(); gecikmeYaz(); }; });
$('kaKapat').onclick = () => { Ses.dokun(); kamAyarKapat(); };
$('kurKamera').onclick = kameraDegistir;
$('kurGeri').onclick = () => { Ses.dokun(); menuyeDon(); };
$('baslat').onclick = () => { Ses.hazirla(); Ses.dokun(); basliyor(performance.now()); };
// Tarayıcı sürümünde (iPhone'da geri tuşu yok) oyun ekranına dokunmak durdurur. Telefon uygulamasında dokunma bir şey yapmaz:
// orada telefonun kendi geri tuşu durdurur (window.geriTusu).
sahne.addEventListener('click', () => {
  if (Tel || acikPencere || !['basliyor', 'tur', 'sonuc'].includes(durum)) return;
  Ses.dokun();
  if (durum === 'basliyor') geriSayimIptal(); else durdur();
});
$('kurArka').onclick = () => { Ses.dokun(); arkaDegistir(ayar.arkaPlan === 'kamera' ? 'bolum' : 'kamera'); };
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
  get model() { return { aktif: algi.model, ilk: ILK_MODEL, olcum: { ...olcum }, segSure: algi.segMs, esik: MODEL_ESIK, filtre: algi.filtre, filtreMs: algi.filtreMs }; },
  get algi() { return { isci: algi.isciAcik, hazir: algi.hazir, sebep: algi.sebep, gpu: algi.gpu, model: algi.model, ist: { ...algi.ist }, segMs: algi.segMs, pozMs: algi.pozMs, asim: algi.asimSay }; },
  get gonderilen() { return { ...gonderilen }; }, get roi() { return { roi, roiSay }; }, get arkaPlan() { return ayar.arkaPlan; },
  get olcek() { return { no: olcekNo, W, H, bekleyen: olcekBekleyen }; }, get ist() { return { ...oyunIst }; }, get fotoYedek() { return fotoYedekSay; },
  get isinma() { return { kalan: isinma.kalan, sureler: isinma.sureler.map(Math.round), toplamIs: isinma.toplamIs, karar: fotoModelKarar, bekle: modelGecBekle, sebep: modelGecSebep, foto: { ...fotoSure } }; },
  get sayac() { return { etiket: etiketSay, sonTur: sonTurSay, sonTurTur: sonTurGosterildi, ok: oyuncular.map((o) => (o.ok ? +o.ok.g.toFixed(2) : 0)) }; },
  get hizSatiri() { return hizSatiri(true); }, get sonOyunYazi() { return sonOyunYazi; },
  deneme: (m) => algi.deneme(m), get kameraBilgi() { return { ...kameraBilgi, ayar: { ...ka() }, video: [video.videoWidth, video.videoHeight] }; }, get secili() { return { idler: seciliIdler.slice(), adaylar: sonOzetler.map((z) => ({ id: z.id, x: Math.round(z.merkez.x), skor: +(z.skor || 0).toFixed(2), hareket: +(z.hareket || 0).toFixed(3), govde: z.govde, boy: +(z.boy || 0).toFixed(2) })) }; },
  kamAyarDegis: (a, v) => kamAyarDegis(a, v), arkaDegistir: (v) => arkaDegistir(v),
  get yanCevir() { return $('yanCevir').classList.contains('acik'); },
  puanla, kapsa, kisiT, golgeT, fotoT, W: () => W, H: () => H,
};
