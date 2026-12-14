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
const SURUM = '1.6.1';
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
// 1.5: tablo kaydırıldı — 1.4'ün 3'ü (Orta) artık 5 (en zor), 2'si 4, 1'i 3; altına iki kolay seviye eklendi.
// Her seviyede tur 5 saniyeden başlar (sayaç 5-4-3-2-1) ve seviyeye göre kısalır.
//  kisi: oyuncu başına zorluk (kayıtta her oyuncu kendi seviyesini seçebilir; tur süresi ortaktır):
//   boy: o oyuncuya hedeflenen engelin boy çarpanı · ceza: çarpma cezası çarpanı · tolerans: çarpma sayılması için gereken temas çarpanı
const ZORLUK = {
  1: { ad: 'Çok kolay', renk: '#2DD4BF', T0: 5000, adim: 30, Tmin: 4300, olcek: 0.7, buyume: 0, tavan: 0, adet: (N) => N,
    bel: { cizgi: 0.12, dolgu: 0.5, beyaz: 3, karart: 0.3, nabiz: 1, yay: 2, ok: 2, hale: 1, uyari: true },
    kisi: { boy: 0.8, ceza: 0.5, tolerans: 2.2 },
    yazi: 'Küçük çocuklar için. Tur 5 saniye, çok az kısalır.' },
  2: { ad: 'Kolay', renk: '#4ADE80', T0: 5000, adim: 50, Tmin: 3600, olcek: 0.78, buyume: 0, tavan: 0, adet: (N, n) => (n >= 12 ? N + 1 : N),
    bel: { cizgi: 0.12, dolgu: 0.5, beyaz: 3, karart: 0.3, nabiz: 1, yay: 2, ok: 2, hale: 1, uyari: true },
    kisi: { boy: 0.85, ceza: 0.65, tolerans: 1.8 },
    yazi: '5 saniyeden başlar, yavaşça 3,6 saniyeye iner.' },
  3: { ad: 'Orta', renk: '#FACC15', T0: 5000, adim: 80, Tmin: 3000, olcek: 0.85, buyume: 0, tavan: 0, adet: (N, n) => (n >= 9 ? N + 1 : N),
    bel: { cizgi: 0.10, dolgu: 0.42, beyaz: 2, karart: 0.2, nabiz: 0.6, yay: 1.6, ok: 1, hale: 0.6, uyari: true },
    kisi: { boy: 0.92, ceza: 0.8, tolerans: 1.4 },
    yazi: '5 saniyeden başlar, 3 saniyeye kadar hızlanır.' },
  4: { ad: 'Zor', renk: '#FB923C', T0: 5000, adim: 150, Tmin: 2200, olcek: 0.92, buyume: 0.0003, tavan: 0.010, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 10), N + 2),
    bel: { cizgi: 0.075, dolgu: 0.32, beyaz: 1, karart: 0.1, nabiz: 0.3, yay: 1, ok: 0, hale: 0.3, uyari: false },
    kisi: { boy: 0.97, ceza: 0.9, tolerans: 1.15 },
    yazi: '5 saniyeden başlar, 2,2 saniyeye kadar hızlanır.' },
  5: { ad: 'Çok zor', renk: '#F87171', T0: 5000, adim: 220, Tmin: 1600, olcek: 1, buyume: 0.0006, tavan: 0.018, adet: (N, n) => Math.min(N + 1 + Math.floor((n - 1) / 6), N + 3, 6),
    bel: { cizgi: 0.06, dolgu: 0.26, beyaz: 0, karart: 0, nabiz: 0.3, yay: 0, ok: 0, hale: 0.15, uyari: false },
    kisi: { boy: 1, ceza: 1, tolerans: 1 },
    yazi: '5 saniyeden başlar, 1,6 saniyeye kadar hızlanır. Engeller büyür.' },
};
let Z = ZORLUK[3];
// Tur süresi T(n) = T0 - adim x (n-1), en az Tmin. Sayaç her turda 3-2-1 sayar (her sayı T/3).
// Fotoğraf (sonuç) süresi R = 1 sn + (T - 1 sn) x 0,7, 0,9 ile 2,6 sn arasında.
const turSuresi = (n) => Math.max(Z.Tmin, Z.T0 - Z.adim * (n - 1));
const SONUC_TEST = Number(P.get('sonucMs')) || 0;   // yalnızca deneme: yavaş test makinesinde sonuç süresi
const sonucSuresi = (T) => SONUC_TEST || Math.max(900, Math.min(2600, 1000 + (T - 1000) * 0.7));
const FOTO_ILK = 12, FOTO_EN_FAZLA = 40;   // ilk 12 tur hep, sonra her 3 turda bir; en çok 40 fotoğraf
let TUR_MS = 3000, SONUC_MS = 2400;
const ISKELET = [[11, 12], [11, 23], [12, 24], [23, 24], [11, 13], [13, 15], [12, 14], [14, 16], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32], [0, 11], [0, 12], [15, 19], [16, 20]];
const OYUN_DURUMLARI = ['kayit', 'kurulum', 'basliyor', 'tur', 'sonuc'];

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
    merkez: null, bas: null, nokta: null, gorulme: -1e9, gBas: null, kutu: null,
    imza: null, resim: null, foto: '', seviye: ayar.zorluk,
  }));
  oyuncuKayitBagla();
}
/** Kayıtlı oyuncuların imzası, küçük resmi ve kendi seviyesi oyuncu nesnesine bağlanır. */
function oyuncuKayitBagla() {
  oyuncular.forEach((o, i) => {
    const kk = kayitlar[i];
    o.imza = kk ? kopyaImza(kk.imza) : null; o.resim = kk ? kk.resim : null; o.foto = kk ? kk.foto : '';
    // kendi seviyesi yalnızca elle seçildiyse; yoksa oyunun seviyesi
    const sv = (kk && kk.seviye) || kayitSeviye[i];
    o.seviye = ZORLUK[sv] ? sv : ayar.zorluk;
  });
  ayirtHesapla(); benzerYaz();
}
/** Birbirinden ayırt edilemeyen oyuncular varsa (boy ve giysi benzer) kayıt ve kurulum ekranında açıkça yazılır. */
function benzerYaz() {
  let y = '';
  if (benzerCiftler.length) {
    const [i, j] = benzerCiftler[0];
    y = `${i + 1}. ve ${j + 1}. oyuncu boy ve giysiyle birbirinden ayırt edilemiyor. Oyunda yerinizden takip edilirsiniz: birbirinizin yerine geçmeyin. Biri farklı renk bir şey giyip "Yeniden çek" derse daha iyi ayrılır.`;
  } else if (oyuncular.filter((o) => o.imza).length >= 2 && renkAyirt < 0.3) {
    y = 'Giysileriniz benzer; sizi boyunuzdan ayırıyoruz.';
  }
  for (const id of ['kayitBenzer', 'kurBenzer']) { const el = $(id); if (!el) continue; el.textContent = y; el.classList.toggle('gizli', !y); }
}
const kopyaImza = (a) => (a ? { govde: a.govde && a.govde.slice(), bacak: a.bacak && a.bacak.slice(), boy: a.boy, tam: a.tam, omuz: a.omuz, olcek: a.olcek || 0, omuzOlcek: a.omuzOlcek || 0, ayakta: !!a.ayakta } : null);

// ------------------------------------------------------------ ekranlar
const EKRANLAR = ['yukleme', 'menu', 'hud', 'kayit', 'kurulum', 'sonuc', 'fotoBuyuk'];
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
  if (iz) pozlamaAyarla(iz);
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
/** Kamera görüntüsünün ortalama parlaklığı (0..255), küçük kopyadan. */
function parlaklik() {
  try {
    if (!video.videoWidth) return 0;
    kskT.width = 32; kskT.height = 18; kskC.drawImage(video, 0, 0, 32, 18);
    const d = kskC.getImageData(0, 0, 32, 18).data; let t = 0;
    for (let i = 0; i < d.length; i += 4) t += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    return t / (d.length / 4);
  } catch (e) { return 0; }
}
/** Pozlama: kamera elle süre ayarına izin veriyorsa ve süre 1/60 sn'den uzunsa kısaltılır (hareket bulanıklığı azalır).
 *  Görüntü belirgin kararırsa (ışık az) otomatiğe geri dönülür. Görüntü akmaya başladıktan sonra çalışır. */
async function pozlamaAyarla(iz) {
  let yet = {};
  try { yet = iz.getCapabilities ? iz.getCapabilities() : {}; } catch (e) { return; }
  kameraBilgi.pozlama = '';
  try {
    const st = iz.getSettings();
    if (yet.exposureMode && yet.exposureMode.includes('manual') && yet.exposureTime && st.exposureTime > 170) {
      const once = parlaklik();
      await iz.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime: Math.max(yet.exposureTime.min || 0, 166) }] });
      await new Promise((ok) => setTimeout(ok, 600));
      const sonra = parlaklik();
      if (once > 0 && sonra < once * 0.6) { await iz.applyConstraints({ advanced: [{ exposureMode: 'continuous' }] }); kameraBilgi.pozlama = 'otomatik (ışık az)'; }
      else kameraBilgi.pozlama = 'kısa';
    }
  } catch (e) { /* desteklenmiyor */ }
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
// ---- kimlik (1.6): önce vücut büyüklüğü, sonra yer/iz sürekliliği, en son giysi rengi.
// Büyüklük uzaklıktan bağımsız ölçülür (işçide): dik duran kişide boy / (ayak − ufuk); oturan/eğilen kişide omuz / (ayak − ufuk).
// Renk yalnızca kayıtlı oyuncuların renkleri gerçekten farklıysa sayılır (iki koyu giysi → ağırlık ~0).
function hist(a, b) { let t = 0; for (let i = 0; i < a.length; i++) t += Math.sqrt(a[i] * b[i]); return 1 - Math.min(1, t); }
/** Yalnızca giysi rengi uzaklığı (0 aynı, 1 tamamen farklı). */
function renkMesafe(a, b) {
  if (!a || !b) return null;
  let top = 0, ag = 0;
  if (a.govde && b.govde) { top += hist(a.govde, b.govde); ag += 1; }
  if (a.bacak && b.bacak) { top += 0.6 * hist(a.bacak, b.bacak); ag += 0.6; }
  return ag ? top / ag : null;
}
/** Büyüklük farkı: 0 aynı, ~0,5 baba-çocuk. null: karşılaştırılamaz. {g: güven 0..1} */
function boyFark(a, b) {
  if (!a || !b) return null;
  // asıl ölçü dik duran kişinin boyu; o yoksa omuz genişliği (gürültülü, yarım ağırlık)
  if (a.ayakta && b.ayakta && a.olcek > 0.3 && b.olcek > 0.3) return { d: Math.abs(Math.log(a.olcek / b.olcek)), g: 1 };
  if (a.omuzOlcek > 0.03 && b.omuzOlcek > 0.03) return { d: Math.abs(Math.log(a.omuzOlcek / b.omuzOlcek)), g: 0.5 };
  return null;
}
/** Eski imza uzaklığı (kayıt ekranında "bu kişi zaten kayıtlı" ve kayıt testi için): renk + büyüklük. */
function imzaMesafe(a, b) {
  const r = renkMesafe(a, b), f = boyFark(a, b);
  if (r == null && !f) return null;
  return (r == null ? 0 : r) + (f ? Math.min(1, f.d * 1.6) * f.g : 0);
}
const kayitliMi = () => oyuncular.length > 0 && oyuncular.every((o) => o.imza);
/** Kayıtlı oyuncuların renkleri ne kadar ayırt edici (0: aynı gibi, 1: çok farklı). Kayıttan sonra bir kez hesaplanır. */
let renkAyirt = 1, boyAyirt = 1, benzerCiftler = [];
function ayirtHesapla() {
  let enAzR = 1, enAzB = 1; benzerCiftler = [];
  for (let i = 0; i < oyuncular.length; i++) for (let j = i + 1; j < oyuncular.length; j++) {
    const a = oyuncular[i].imza, b = oyuncular[j].imza; if (!a || !b) continue;
    const r = renkMesafe(a, b), f = boyFark(a, b);
    if (r != null) enAzR = Math.min(enAzR, r);
    const bd = f ? f.d : 0; enAzB = Math.min(enAzB, bd);
    if ((r == null || r < 0.3) && bd < 0.14) benzerCiftler.push([i, j]);
  }
  renkAyirt = Math.max(0, Math.min(1, (enAzR - 0.18) / 0.35));
  boyAyirt = enAzB;
}
/** Kişileri oyunculara en iyi toplam eşleşmeyle atar (en çok 5 kişi, tüm olasılıklar denenir).
 *  Kayıtlıysa: büyüklük (asıl) + yer/iz + renk (ayırt ediciyse). Kayıtsızsa yer + iz. */
let sonEslesme = null;   // kayıtlar için: son eşleşmenin gerekçesi
function eslestir(ozetler, now) {
  const N = oyuncular.length, D = ozetler.length, kayitli = kayitliMi(), CEZA = W * (kayitli ? 0.9 : 0.45);
  let enIyi = new Array(N).fill(-1), enIyiM = Infinity;
  const kul = new Array(D).fill(false), at = new Array(N).fill(-1);
  const neden = {};
  const maliyet = (i, d) => {
    const o = oyuncular[i];
    const z = ozetler[d];
    const taze = o.merkez && now - o.gorulme < 2500;
    const yer = taze ? Math.min(1, Math.hypot(o.merkez.x - z.merkez.x, o.merkez.y - z.merkez.y) / (W * 0.5)) : 0.5;
    const iz = z.id != null && o.adayId === z.id && taze;
    if (kayitli && z.imza) {
      const f = boyFark(o.imza, z.imza), r = renkMesafe(o.imza, z.imza);
      const b = f ? Math.min(1.2, f.d * 2.2) * f.g : 0.25;
      const m = W * (1.4 * b + 0.45 * yer - (iz ? 0.12 : 0) + 0.6 * renkAyirt * (r == null ? 0.3 : r));
      neden[i + ':' + d] = { b: +b.toFixed(2), yer: +yer.toFixed(2), iz, r: r == null ? null : +r.toFixed(2) };
      return m;
    }
    if (!o.merkez) return W * 0.25;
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
  sonEslesme = enIyi.map((d, i) => (d >= 0 ? neden[i + ':' + d] || null : null));
  return enIyi;
}
// ---- oyuncu seçimi: kamerada N'den çok kişi varsa (oturanlar, kenardaki yüzler) hareket eden, ayakta, boydan görünen,
// büyük ve ortaya yakın olanlar seçilir. Hareket son ~2 sn'lik vücut noktası kaymasıyla ölçülür (gövde boyuna göre).
// Seçilen oyuncu kilitlenir (aday izi + eşik payı), oyun ortasında kimlik değişmez; bir an duran oyuncu düşmez:
// hareket yalnızca adaylar arasında seçim yaparken ağır basar.
let adaylar = [], adaySira = 0, seciliIdler = [], kurulumEsleme = null;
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
  if (kayitliMi()) {   // kayıtlıysa: kim hangi oyuncu, imzayla
    const at = eslestir(ozetler, now);
    kurulumEsleme = new Map(); seciliIdler = [];
    at.forEach((d, i) => { if (d >= 0) { kurulumEsleme.set(ozetler[d].id, i); seciliIdler.push(ozetler[d].id); } });
    return;
  }
  kurulumEsleme = null;
  // havuz: bu karede görünenler + seçili olup bir an (1,2 sn'den kısa) kaybolanlar — tek karelik kaçırmada seçim atlamaz
  const havuz = ozetler.map((z) => ({ id: z.id, skor: z.skor }));
  for (const a of adaylar) if (seciliIdler.includes(a.id) && now - a.t < 1200 && !havuz.some((h) => h.id === a.id)) havuz.push({ id: a.id, skor: a.skor || 0 });
  const puan = (z) => z.skor + (seciliIdler.includes(z.id) ? 0.4 : 0);
  seciliIdler = havuz.sort((a, b) => puan(b) - puan(a)).slice(0, N).map((z) => z.id);
}
function takip(ozetler, now) {
  adayEsle(ozetler, now);
  sonOzetler = ozetler;
  if (durum === 'kayit') return;   // kayıtta yalnızca aday izleri (hareket) güncellenir
  if (durum === 'kurulum' || durum === 'basliyor') { oyuncuSec(ozetler, now); return; }   // numaralar geri sayımın sonunda verilir
  const a = eslestir(ozetler, now);
  a.forEach((d, i) => {
    if (d < 0) return;
    const o = oyuncular[i], z = ozetler[d];
    o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; o.adayId = z.id; o.kutu = z.kutu;
    imzaTazele(o, z, ozetler);
  });
}
/** Eşleşme açıkça eminse (en yakın imza, ikinciden belirgin iyi) oyuncunun imzası yavaşça güncellenir (ışık, duruş değişir). */
function imzaTazele(o, z, ozetler) {
  if (!o.imza || !z.imza) return;
  const d = imzaMesafe(o.imza, z.imza);
  if (d == null || d > 0.3) return;
  for (const y of ozetler) if (y !== z) { const e = imzaMesafe(o.imza, y.imza); if (e != null && e < d * 1.7) return; }
  const k = 0.05;
  for (const al of ['govde', 'bacak']) {
    if (!o.imza[al] || !z.imza[al]) continue;
    for (let i = 0; i < 16; i++) o.imza[al][i] += (z.imza[al][i] - o.imza[al][i]) * k;
  }
  if (o.imza.tam && z.imza.tam) o.imza.boy += (z.imza.boy - o.imza.boy) * k;
  if (o.imza.ayakta && z.imza.ayakta && z.imza.olcek > 0.3) o.imza.olcek += (z.imza.olcek - o.imza.olcek) * k;
}
/** Geri sayımın SONUNDA seçilen kişilere soldan sağa numara verir. */
function oyunculariAta(now) {
  const N = oyuncular.length;
  if (kayitliMi()) {   // kayıtlıysa numaralar imzayla verilir (soldan sağa değil)
    const oz = sonOzetler, at = eslestir(oz, now);
    oyuncular.forEach((o, i) => {
      const z = at[i] >= 0 ? oz[at[i]] : null;
      if (z) { o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; o.adayId = z.id; o.kutu = z.kutu; }
      else { o.merkez = null; o.bas = null; o.nokta = null; o.gorulme = -1e9; o.adayId = null; }
      o.gBas = null;
    });
    return;
  }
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
      return algi.is(bm, { seg: true, poz: true, foto: true, isinma: true }).then((r) => {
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
// Geçiş yalnızca oyunun kendi fotoğrafı beklerken yapılmaz. Süresi geçmiş (bırakılmış) bir fotoğraf işi işçide sürse bile
// geçilir: işçi model değişimini işler arasında yapar. Geçiş beklerken ve sürerken canlı maske işleri durur (işçi çabuk boşalsın).
let modelGeciyor = false;
function modelGecisiBak() {
  if (!modelGecBekle || fotoBekle || !algi.hazir) return;
  modelGecBekle = false; modelGeciyor = true;
  algi.modelDegistir('hizli').finally(() => { modelGeciyor = false; }).then((ok) => {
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
  const seg = bolumModu() && !modelGecBekle && !modelGeciyor;   // model geçişi sırasında canlı maske işi yok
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
    .then((bm) => { if (bu !== oturum) { if (bm.close) bm.close(); return null; } return algi.is(bm, { seg, poz, roi, geriVer: seg, imza: poz && imzaGerek(), resim: poz && durum === 'kayit', ...canliSerit(poz) }); })
    .then((r) => { if (r) sonucIsle(r, k, bu); })
    .catch((e) => hataYaz('kare: ' + ((e && e.message) || e)))
    .finally(() => { if (bu === oturum) besleniyor = false; });
}
/** Canlı ikinci bakış: beklenenden az kişi bulunuyorsa her işte sırayla bir şerit de aranır (yalnızca vücut noktası
 *  hızlıysa — yavaş telefonda canlı akıcılık bozulmasın; fotoğrafta zaten bakılır). */
let seritSira = 0;
const SERIT_HEP = P.get('serit') === 'hep';
function canliSerit(poz) {
  if (!poz) return {};
  const beklenen = durum === 'kayit' ? 1 : oyuncular.length || ayar.oyuncu;
  const bulunan = performance.now() - sonNormZaman < 1500 ? sonNormlar.length : 0;
  if (bulunan >= beklenen || !(SERIT_HEP || (algi.pozMs || 999) < 120)) return {};
  return { beklenen, serit: seritSira++ };
}
/** Kimlik imzası gerekli mi: kayıt ekranında ve kayıtlı oyuncu varken. */
const imzaGerek = () => durum === 'kayit' || kayitlar.some(Boolean);
function kapatSonuc(r, hepsi = false) {
  if (!r) return;
  if (hepsi && r.resimler) for (const x of r.resimler) { try { if (x && x.close) x.close(); } catch (e) { /* yok */ } }
  for (const b of [r.kare, r.seg && r.seg.alfa, r.seg && r.seg.golge]) { try { if (b && b.close) b.close(); } catch (e) { /* yok */ } }
}
/** İki ekran kutusunun örtüşmesi: kesişim / küçük kutunun alanı. */
function kutuOrtusme(a, b) {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.max(1, Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)));
}
/** Aynı kişinin iki kez bulunması (şeritten gelen yarım hali): büyük olan kalır. */
function tekille(oz) {
  oz.forEach(ozetOzellik);
  const sira = oz.map((z, i) => i).sort((a, b) => (oz[b].kutu.y1 - oz[b].kutu.y0) * (oz[b].kutu.x1 - oz[b].kutu.x0) - (oz[a].kutu.y1 - oz[a].kutu.y0) * (oz[a].kutu.x1 - oz[a].kutu.x0));
  const kal = [];
  for (const i of sira) if (!kal.some((j) => kutuOrtusme(oz[i].kutu, oz[j].kutu) > 0.6)) kal.push(i);
  return kal.sort((a, b) => a - b);
}
function sonucIsle(r, k, bu) {
  const now = performance.now();
  if (bu !== oturum || !kameraGerekli()) { kapatSonuc(r, true); return; }
  if (r.seg && bolumModu() && r.kare) {
    katmanKur(r.seg, r.kare, k, kisiT, kc, golgeT, gc);
    golgeK = k; golgeRoi = r.seg.roi; kisiHazir = true;
    sonVeri = { ham: r.seg.ham, w: r.seg.w, h: r.seg.h, roi: r.seg.roi, k, zaman: now };
    modelOlc(r.segMs);
  }
  kapatSonuc(r);
  if (r.poz) {
    sonNormlar = r.poz; sonNormZaman = now;
    // kayıt ekranındaki küçük resimler: yalnızca son sonuçtakiler tutulur, eskileri bırakılır
    for (const z of sonOzetler) if (z.kirp && z.kirp.close) { try { z.kirp.close(); } catch (e) { /* yok */ } }
    const oz = r.poz.map((l, j) => { const z = pozOzet(l, k); z.imza = r.imzalar ? r.imzalar[j] : null; z.kirp = r.resimler ? r.resimler[j] : null; return z; });
    const kal = tekille(oz);
    takip(kal.map((i) => oz[i]), now);
    sonNormlar = kal.map((i) => r.poz[i]);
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
// ---- kaçış güvencesi: her oyuncunun kendi boyuna uyan, engelsiz bir yer olmalı; 2-3 oyuncuda bu yerler ayrı ayrı.
// Olmazsa önce hedefsiz engeller tek tek atılır, sonra hedefli engeller küçültülür.
function oyuncuGovde(o) {
  const k = o.kutu;
  const h = k ? Math.max(H * 0.3, k.y1 - k.y0) : H * 0.7, w = k ? Math.max(H * 0.12, (k.x1 - k.x0) * 0.8) : H * 0.25;
  const yUst = k ? k.y0 : (o.bas ? o.bas.y : H * 0.2);
  return { w: w * 1.05, y0: yUst, y1: Math.min(H, yUst + h) };
}
function daireKutuKesisir(e, x0, y0, x1, y1, pay) {
  const cx = sinir(e.x, x0, x1), cy = sinir(e.y, y0, y1);
  return Math.hypot(e.x - cx, e.y - cy) < e.r + pay;
}
/** Her oyuncuya ayrı, engelsiz bir yer bulunabiliyor mu? Bulunanları döndürür (yoksa null). */
function kacisYerleri(liste, A, oyuncuListesi = oyuncular) {
  const pay = W * 0.008, ol = oyuncuListesi.filter((o) => o.merkez);
  const secenek = ol.map((o) => {
    const g = oyuncuGovde(o), yerler = [];
    for (let x = A.x0 + g.w / 2; x <= A.x1 - g.w / 2 + 0.5; x += g.w / 4) {
      if (liste.every((e) => !daireKutuKesisir(e, x - g.w / 2, g.y0, x + g.w / 2, g.y1, pay))) yerler.push(x);
    }
    return { o, g, yerler };
  });
  // seçeneği az olandan başla; her oyuncuya kendine en yakın, diğerlerininkiyle çakışmayan yer
  secenek.sort((a, b) => a.yerler.length - b.yerler.length);
  const alinan = [];
  for (const s of secenek) {
    const uygun = s.yerler.filter((x) => alinan.every((a) => Math.abs(a.x - x) >= (a.w + s.g.w) / 2)).sort((a, b) => Math.abs(a - s.o.merkez.x) - Math.abs(b - s.o.merkez.x));
    if (!uygun.length) return null;
    alinan.push({ x: uygun[0], w: s.g.w, o: s.o });
  }
  return alinan;
}
function kacisGaranti(liste, A) {
  for (let deneme = 0; deneme < 40 && !kacisYerleri(liste, A); deneme++) {
    const hedefsiz = liste.findIndex((e) => e.hedef < 0);
    if (hedefsiz >= 0) { liste.splice(hedefsiz, 1); continue; }
    for (const e of liste) e.r *= 0.88;   // hepsi hedefliyse küçült
  }
}
/** Kameranın gerçekten gördüğü alan (tam görüntüde kenar boşlukları hariç): engeller yalnızca buraya düşer. */
function gorAlan() {
  const k = kapsa();
  return { x0: Math.max(0, k.ox), y0: Math.max(0, k.oy), x1: Math.min(W, k.ox + k.vw * k.s), y1: Math.min(H, k.oy + k.vh * k.s) };
}
let engelZorla = null;
let puanIz = null, siluetYedekSay = 0, aramaBilgi = null;   // son puanlamanın sayıları (hız satırı/deneme için)   // yalnızca deneme: engelleri sabit yerlere koy
function engelleriKur() {
  if (engelZorla) { engeller = engelZorla.map(([x, y, r]) => { const e = { x: x * W, y: y * H, r: r * H, tur: bolum.tumEngeller[0], yon: 1, faz: 0, hedef: -1 }; engelHazirla(e, Z.bel); return e; }); karartYolu = null; okHazirla(); return; }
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
  const ekle = (x, y, r, hedef = -1) => liste.push({ x, y, r, tur: turSec(), yon: x < W / 2 ? -1 : 1, faz: Math.random() * 10, hedef });
  const bosMu = (x, y, r) => liste.every((e) => Math.hypot(e.x - x, e.y - y) > e.r + r + bosluk);
  const ustSinir = Math.max(H * 0.2, A.y0 + H * 0.05), altSinir = A.y1;
  // her görünen oyuncuya bir engel (birbirinin üstüne binmeden)
  oyuncular.forEach((o, oi) => {
    if (!o.merkez || !o.bas) return;
    // oyuncunun kendi seviyesi: kolay seviyedeki oyuncuya hedeflenen engel daha küçük
    const kat = ZORLUK[o.seviye || ayar.zorluk].kisi.boy / Z.kisi.boy;
    let tamam = false;
    for (let d = 0; d < 24 && !tamam; d++) {
      const yay = 0.05 + d * 0.012;   // yer bulamadıkça biraz daha geniş ara
      const r = rnd(rMin, rMax) * (d > 12 ? 0.85 : 1) * kat;
      const y = sinir(rnd(o.bas.y + r * 0.4, o.merkez.y + H * 0.1), ustSinir + r * 0.4, altSinir - r * 0.55);
      const x = sinir(o.merkez.x + rnd(-yay, yay) * W, A.x0 + r, A.x1 - r);
      if (bosMu(x, y, r)) { ekle(x, y, r, oi); tamam = true; }
    }
    // yine de yer yoksa oyuncu zaten başka bir engelin içinde demektir (yan yana duranlar)
  });
  for (let d = 0; liste.length < adet && d < 160; d++) {
    const r = rnd(rMin, rMax), x = rnd(A.x0 + r, A.x1 - r), y = rnd(ustSinir + r * 0.3, altSinir - r * 0.55);
    if (bosMu(x, y, r)) ekle(x, y, r);
  }
  kacisGaranti(liste, A);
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
// Puanlama (1.6): bir oyuncunun "vücut alanı" = kişi maskesi ∪ o kişinin kendi silueti (vücut noktası modelinden) ∪ siluet
// yoksa iskeletin kendisi (uzuvlar kalın çizgi, gövde dörtgen, baş daire). Böylece kişi maskesi loş/ters ışıklı odada boş
// çıksa da vücut noktası bulunan herkes puanlanır. Hücrenin sahibi en güçlü siluet; yoksa iskeleti; izleyicininki kimseye yazılmaz.
// Vücut noktası hiç bulunamayan oyuncu: maskede başka kimseye ait olmayan kişi bölgesi (en büyüğü) onundur.
// Kadraj dışı yalnızca: (a) iskeletin yarıdan çoğu yanlardan/üstten dışarıda VE görünen alanı olağanın yarısından az, ya da
// (b) iskeleti yok VE ona verilecek açıklanamayan bir kişi bölgesi de yok. "Görünmedi" yalnızca hiç veri yoksa (işçi sonucu yok).
const KADRAJ_NOKTA = [0, 11, 12, 23, 24, 25, 26, 27, 28];
const KADRAJ_CEZA = 100;
function disariSay(n, A) {
  // yanlardan ya da üstten dışarıda kalan ana noktalar. Alttan taşan (bacaklar görünmüyor: yakın duran çocuk) sayılmaz.
  let dis = 0;
  for (const i of KADRAJ_NOKTA) { const p = n[i]; if (p.x < A.x0 || p.x > A.x1 || p.y < A.y0) dis++; }
  return dis;
}
/** İskeletin kapladığı alan (siluet yoksa): uzuvlar omuz genişliğiyle orantılı kalın çizgi, gövde dörtgeni, baş dairesi. */
function kapsulHazirla(n) {
  const ow = n[11].v > 0.3 && n[12].v > 0.3 ? Math.hypot(n[11].x - n[12].x, n[11].y - n[12].y) : 0;
  const ref = referans(n), yuk = ref.length ? Math.max(...ref.map((p) => p.y)) - Math.min(...ref.map((p) => p.y)) : 0;
  const olc = Math.max(ow, yuk * 0.3, H * 0.04);
  const govde = [11, 12, 24, 23].every((i) => n[i].v > 0.3) ? [11, 12, 24, 23].map((i) => n[i]) : null;
  const bas = n[0].v > 0.3 ? { x: n[0].x, y: n[0].y, r: olc * 0.5 } : null;
  return { n, kal: olc * 0.28, govde, bas };
}
function dortgenIcinde(q, X, Y) {
  let ic = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    if ((q[i].y > Y) !== (q[j].y > Y) && X < ((q[j].x - q[i].x) * (Y - q[i].y)) / (q[j].y - q[i].y || 1e-9) + q[i].x) ic = !ic;
  }
  return ic;
}
function kapsulIcinde(c, X, Y) {
  if (c.bas && Math.hypot(c.bas.x - X, c.bas.y - Y) < c.bas.r) return true;
  if (c.govde && dortgenIcinde(c.govde, X, Y)) return true;
  return iskeletMesafe(c.n, X, Y) < c.kal;
}
function puanla(maske, mw, mh, k, iskeletler, roi = null, digerleri = [], sil = null) {
  const A = gorAlan();
  const GX = 160, GY = Math.max(40, Math.round(160 * H / W)), cw = W / GX, ch = H / GY;
  const hucreler = oyuncular.map(() => []);
  const silSay = sil ? sil.siluetler.map(() => 0) : [];
  puanIz = { silSay, kaynak: { maske: 0, siluet: 0, kapsul: 0 } };
  const izgara = new Int8Array(GX * GY).fill(-9);   // -9 boş, -1 izleyici, -2 sahipsiz, -3 bir iskeletin yakını, 0.. oyuncu
  const varIsk = iskeletler.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
  // silueti olmayan iskeletler (canlıdan gelen son iskelet, ya da fotoğraf görevi siluet vermedi): kapsül alanı
  const silVar = new Set();
  if (sil) sil.sahip.forEach((s, j) => { if (s >= 0 && sil.siluetler[j]) silVar.add(s); });
  const kapsul = iskeletler.map((n, i) => (n && !silVar.has(i) ? kapsulHazirla(n) : null));
  const disKapsul = sil ? [] : digerleri.map(kapsulHazirla);
  for (let gy = 0; gy < GY; gy++) {
    const Y = (gy + 0.5) * ch;
    for (let gx = 0; gx < GX; gx++) {
      const X = (gx + 0.5) * cw;
      const [u0, v0] = ekrandanNorma(k, X, Y);
      if (u0 < 0 || u0 >= 1 || v0 < 0 || v0 >= 1) continue;
      let maskeVar = false;
      if (maske) {
        let u = u0, v = v0, ic = true;
        if (roi) {   // canlı maske yalnızca ROI'yi kapsar; dışı arka plandır
          u = (u - roi[0]) / (roi[2] - roi[0]); v = (v - roi[1]) / (roi[3] - roi[1]);
          ic = !(u < 0 || u >= 1 || v < 0 || v >= 1);
        }
        maskeVar = ic && maske[((v * mh) | 0) * mw + ((u * mw) | 0)] >= 0.5;
      }
      let sahip = -9;
      // 1) kişinin kendi silueti
      if (sil) {
        let en = -1, ev = maskeVar ? 0.3 : 0.5;
        for (let j = 0; j < sil.siluetler.length; j++) {
          const S = sil.siluetler[j]; if (!S) continue;
          const val = S.veri[((v0 * S.h) | 0) * S.w + ((u0 * S.w) | 0)];
          if (val > ev) { ev = val; en = j; }
        }
        if (en >= 0) { sahip = sil.sahip[en]; puanIz.silSay[en]++; if (!maskeVar) puanIz.kaynak.siluet++; }
      }
      // 2) silueti olmayan iskeletin kapsülü
      if (sahip === -9) {
        for (const i of varIsk) if (kapsul[i] && kapsulIcinde(kapsul[i], X, Y)) { sahip = i; if (!maskeVar) puanIz.kaynak.kapsul++; break; }
        if (sahip === -9) for (const c of disKapsul) if (kapsulIcinde(c, X, Y)) { sahip = -1; break; }
      }
      // 3) yalnızca maske: en yakın iskelet (dibindeyse), izleyici, ya da sahipsiz
      if (sahip === -9 && maskeVar) {
        puanIz.kaynak.maske++;
        let en = -1, ed = Infinity;
        for (const i of varIsk) { const d = iskeletMesafe(iskeletler[i], X, Y); if (d < ed) { ed = d; en = i; } }
        let disari = false;
        for (const n of digerleri) if (iskeletMesafe(n, X, Y) < ed) { disari = true; break; }
        if (disari) sahip = -1;
        else if (en >= 0 && ed < H * (sil ? 0.06 : 0.2)) sahip = en;
        else if (en >= 0 && ed < H * 0.12) sahip = -3;
        else sahip = -2;
      }
      if (sahip === -9) continue;
      izgara[gy * GX + gx] = sahip;
      if (sahip >= 0) hucreler[sahip].push(X, Y);
    }
  }
  Object.assign(puanIz, { maske: 0, d: { '-1': 0, '-2': 0, '-3': 0 } });
  for (let c = 0; c < izgara.length; c++) { const v = izgara[c]; if (v === -9) continue; puanIz.maske++; if (v < 0) puanIz.d[v]++; }
  // vücut noktası bulunamayan oyuncular: açıklanamayan kişi bölgeleri (büyükten küçüğe), her oyuncuya en çok bir bölge,
  // son görüldüğü yere en yakın olan. Bölge bir başkasına değebilir (arkasında duran baba gibi).
  const kayip = oyuncular.map((o, i) => (!iskeletler[i] ? i : -1)).filter((i) => i >= 0);
  const bolgeler = kayip.length ? sahipsizBolgeler(izgara, GX, GY, 40) : [];
  const bolgeAldi = new Set();
  for (const b of bolgeler.sort((a, c) => c.hucre.length - a.hucre.length)) {
    let en = -1, ed = Infinity;
    for (const i of kayip) {
      if (bolgeAldi.has(i)) continue;
      // bölge o oyuncu olacak kadar büyük mü: olağan alanının en az %30'u (başkasına değiyorsa %50'si); bilinmiyorsa 80 / 160 hücre.
      // (birinin yanından taşan maske, sandalye kenarı gibi küçük parçalar oyuncu sayılmaz)
      const tip = oyuncular[i].tipikHucre || 0, gerek = b.degiyor ? (tip ? tip * 0.5 : 160) : (tip ? tip * 0.3 : 80);
      if (b.hucre.length < Math.max(40, gerek)) continue;
      const m = oyuncular[i].merkez, d = m ? Math.hypot(m.x - (b.gx + 0.5) * cw, m.y - (b.gy + 0.5) * ch) : W;
      // az önce başka yerde görülen oyuncu birden oraya geçmiş olamaz (kameradan çıkan oyuncu, kalan bir eşyayla puanlanmasın)
      if (m && performance.now() - oyuncular[i].gorulme < 2500 && d > W * 0.35) continue;
      if (d < ed) { ed = d; en = i; }
    }
    if (en < 0) continue;
    bolgeAldi.add(en);
    for (const c of b.hucre) hucreler[en].push((c % GX + 0.5) * cw, ((c / GX | 0) + 0.5) * ch);
  }
  const enAzHucre = 24, veriVar = !!maske || varIsk.length > 0;
  return oyuncular.map((o, i) => Object.assign(oyuncuPuan(o, i), { hucre: hucreler[i].length / 2 }));
  /** Vücut noktası ve kişi bölgesi bulunamayan oyuncu: ceza yalnızca kare onun için gerçekten arandıysa. */
  function kayipKarar(o, i) {
    const yed = etiketIceri(o.bas || { x: W * (0.5 + (i - (oyuncular.length - 1) / 2) * 0.25), y: H * 0.35 }, A);
    const m = o.merkez, kt = o.kutu, ab = aramaBilgi, t0 = ab ? ab.t0 : performance.now();
    // önünde duran birinin arkasında (son kutusu başka bir kişininkiyle örtüşüyordu): ceza yok
    if (kt && t0 - o.gorulme < 3000 && iskeletler.concat(digerleri).some((q, j) => q && j !== i && kutuOrtusme(kt, noktaKutu(q)) > 0.3)) {
      return { durum: 'arkada', puan: 0, carpismalar: [], etiket: yed, neden: 'önünde duran birinin arkasında kaldı' };
    }
    const kenarda = (m && (m.x < A.x0 + W * 0.15 || m.x > A.x1 - W * 0.15)) || (kt && (kt.x0 < A.x0 + W * 0.03 || kt.x1 > A.x1 - W * 0.03));
    // canlıda fotoğraftan hemen önce kadrajda (kenarda değil) görüldü: ceza yok
    if (m && t0 - o.gorulme < 1500 && !kenarda) return { durum: 'yok', puan: 0, carpismalar: [], etiket: yed, neden: `canlıda ${Math.round(t0 - o.gorulme)} ms önce kadrajdaydı, fotoğrafta bulunamadı` };
    // kare onun için arandı mı: son yerine dar pencere + şeritler tüm genişliği kapladı
    let arandi = false, eksik = ab ? ab.sebep : 'arama bilgisi yok';
    if (ab && ab.bakilan) {
      const bl = ab.bakilan.slice().sort((x, y) => x[0] - y[0]);
      let uc = 0; for (const [a, b] of bl) { if (a > uc + 0.01) break; uc = Math.max(uc, b); }
      const tum = uc >= 0.99;
      const xn = m ? ekrandanNorma(ab.k, m.x, m.y)[0] : null;
      // son yerine dar pencere bakıldı ya da orada zaten biri (başka oyuncu) bulundu: o bölge incelenmiş demektir
      const dar = xn == null || bl.some(([a, b]) => b - a < 0.3 && xn >= a && xn <= b) || (ab.bulunanX || []).some((c) => Math.abs(c - xn) < 0.07);
      arandi = tum && dar;
      if (!arandi) eksik = `kare tam aranamadı (${bl.length} bölge${tum ? '' : ', genişliğin tamamı değil'}${dar ? '' : ', son yerine dar pencere yok'})`;
    }
    if (arandi) return { durum: 'kadraj', puan: -KADRAJ_CEZA, carpismalar: [], etiket: yed, neden: `kare arandı, yok (${ab.bakilan.length} bölge)${kenarda ? ', en son kenardaydı' : ''}` };
    return { durum: 'yok', puan: 0, carpismalar: [], etiket: yed, neden: eksik || 'arama tamamlanamadı' };
  }
  function oyuncuPuan(o, i) {
    const h = hucreler[i], say = h.length / 2, kisi = ZORLUK[o.seviye || ayar.zorluk].kisi;
    const n = iskeletler[i];
    let etiket = n ? basBul(n) : null;
    const yedekEtiket = () => o.bas || { x: W * (0.5 + (i - (oyuncular.length - 1) / 2) * 0.25), y: H * 0.35 };
    if (n) {
      const dis = disariSay(n, A), tipik = o.tipikHucre || 0;
      // yarıdan çoğu dışarıda; ama görünen alanı olağanının yarısından çoksa (kenarda ama büyük görünüyor) kadrajda sayılır
      if (dis > KADRAJ_NOKTA.length / 2 && (tipik ? say < tipik * 0.5 : dis >= 7)) {
        return { durum: 'kadraj', puan: -KADRAJ_CEZA, carpismalar: [], etiket: etiketIceri(etiket || yedekEtiket(), A), neden: `noktaların ${dis}/9'u dışarıda, alan ${say}${tipik ? '/' + Math.round(tipik) : ''}` };
      }
    }
    if (say < enAzHucre) {
      if (!veriVar) return { durum: 'yok', puan: 0, carpismalar: [], etiket: etiket || o.bas, neden: 'fotoğraf verisi yok' };
      if (!n) return kayipKarar(o, i);
      // iskeleti var ama alanı çok küçük (çok uzakta/çoğu kapalı): iskeletin kendisiyle puanlanır
      const c = kapsulHazirla(n);
      for (let gy = 0; gy < GY; gy++) for (let gx = 0; gx < GX; gx++) { const X = (gx + 0.5) * cw, Y = (gy + 0.5) * ch; if (kapsulIcinde(c, X, Y)) h.push(X, Y); }
      if (h.length / 2 < 4) return { durum: 'yok', puan: 0, carpismalar: [], etiket: etiket || o.bas, neden: 'iskelet çok küçük' };
    }
    const neden = n ? (silVar.has(i) ? 'iskelet + kendi silueti' : 'iskelet (siluetsiz)') : 'maskedeki açıklanamayan kişi bölgesi';
    if (!etiket) { let ey = Infinity, ex = 0; for (let j = 0; j < h.length; j += 2) if (h[j + 1] < ey) { ey = h[j + 1]; ex = h[j]; } etiket = { x: ex, y: ey }; }
    const temasHucre = Math.round(5 * kisi.tolerans);   // kolay seviyedeki oyuncuya daha çok temas gerekir
    const carpismalar = [];
    for (const e of engeller) {
      let s = 0, derin = 0, sx = 0, sy = 0;
      for (let j = 0; j < h.length; j += 2) {
        const d = Math.hypot(h[j] - e.x, h[j + 1] - e.y);
        if (d < e.r) { s++; sx += h[j]; sy += h[j + 1]; const dd = 1 - d / e.r; if (dd > derin) derin = dd; }
      }
      if (s >= temasHucre) carpismalar.push({ e, derin, x: sx / s, y: sy / s, ceza: Math.max(1, Math.round((10 + 40 * derin) * kisi.ceza)) });
    }
    if (carpismalar.length) {
      const puan = -carpismalar.reduce((a, c) => a + c.ceza, 0);
      const derinMax = Math.max(...carpismalar.map((c) => c.derin));
      return { durum: derinMax > 0.35 ? 'carpti' : 'ucuna', puan, carpismalar, etiket, neden };
    }
    let enD = Infinity, bx = 0, by = 0, ee = null;
    for (const e of engeller) for (let j = 0; j < h.length; j += 2) {
      const d = Math.hypot(h[j] - e.x, h[j + 1] - e.y) - e.r;
      if (d < enD) { enD = d; bx = h[j]; by = h[j + 1]; ee = e; }
    }
    if (!ee) return { durum: 'uzak', puan: 80, carpismalar: [], etiket, neden };
    const oran = sinir(enD / (H * 0.3), 0, 1);
    const puan = Math.round(5 + 75 * oran);
    const dd = Math.hypot(bx - ee.x, by - ee.y) || 1;
    const cizgi = { x1: bx, y1: by, x2: ee.x + (bx - ee.x) / dd * ee.r, y2: ee.y + (by - ee.y) / dd * ee.r };
    return { durum: puan >= 45 ? 'uzak' : 'yakin', puan, carpismalar: [], etiket, cizgi, neden };
  }
}
/** İskeletin görünen noktalarının ekran kutusu. */
function noktaKutu(n) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of n) { if (p.v < 0.5) continue; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  return x0 === Infinity ? { x0: 0, y0: 0, x1: 0, y1: 0 } : { x0, y0, x1, y1 };
}
/** Sahipsiz (-2) hücrelerin bitişik bölgeleri (en az enAz hücre). */
function sahipsizBolgeler(iz, GX, GY, enAz) {
  const gorulen = new Uint8Array(iz.length), sonuc = [], yigin = [];
  for (let c0 = 0; c0 < iz.length; c0++) {
    if (iz[c0] !== -2 || gorulen[c0]) continue;
    const hucre = []; let sx = 0, sy = 0, degiyor = false;
    gorulen[c0] = 1; yigin.push(c0);
    while (yigin.length) {
      const c = yigin.pop(), x = c % GX, y = (c / GX) | 0;
      hucre.push(c); sx += x; sy += y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= GX || ny >= GY) continue;
        const nc = ny * GX + nx, v = iz[nc];
        if (v === -2) { if (!gorulen[nc]) { gorulen[nc] = 1; yigin.push(nc); } } else if (v !== -9) degiyor = true;
      }
    }
    if (hucre.length >= enAz) sonuc.push({ hucre, gx: sx / hucre.length, gy: sy / hucre.length, degiyor });
  }
  return sonuc;
}
const etiketIceri = (e, A) => ({ x: sinir(e.x, A.x0 + W * 0.1, A.x1 - W * 0.1), y: sinir(e.y, A.y0 + H * 0.25, A.y1 - H * 0.2) });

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
    // kayıt: bu oturumda kaydı olmayan oyuncu varsa önce kayıt ekranı (kayıtlar uygulama açık kaldıkça hatırlanır)
    const eksik = oyuncular.findIndex((o, i) => !kayitlar[i]);
    if (eksik >= 0 && !kayitAtlandi) kayitBaslat(eksik, false); else kurulumBaslat();
    Ses.ortamBaslat(bolum.ses);
  } finally { giriliyor = false; }
}
function kurulumBaslat() {
  durum = 'kurulum'; Muzik.durdur(); buyukSayac('');
  const N = oyuncular.length;
  $('kurCipler').innerHTML = oyuncular.map((o, i) => `<button type="button" class="cip${o.foto ? ' resimli' : ''}" data-i="${i}" aria-label="${o.no}. oyuncu: yeniden kaydet ya da seviye değiştir">${o.foto ? `<img src="${o.foto}" alt="">` : ''}<span class="no" style="background:${o.renk}">${o.no}</span><span class="cip-ad">${ZORLUK[o.seviye].ad}</span><span>bekleniyor</span></button>`).join('');
  $('kurCipler').querySelectorAll('.cip').forEach((b) => { b.onclick = () => { Ses.dokun(); kayitBaslat(Number(b.dataset.i), true); }; });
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
  ayakKontrol(performance.now());
  document.querySelectorAll('#kurCipler .cip').forEach((el, i) => {
    const tamam = kurulumEsleme ? [...kurulumEsleme.values()].includes(i) : i < gorulen;
    if (el.classList.contains('tamam') !== tamam) { el.classList.toggle('tamam', tamam); el.lastElementChild.textContent = tamam ? 'göründü' : 'bekleniyor'; }
  });
}
// ------------------------------------------------------------ oyuncu kaydı
// Oyundan önce her oyuncu kameranın karşısına tek başına geçer; kıpırdamadan ~1,2 sn durunca kendiliğinden çekilir
// (telefon televizyonun yanında dururken eller serbest). Giysi rengi (gövde + bacak) ve boy imzası + küçük resim alınır.
// Numaralar oyun boyunca bu imzayla korunur. Kayıtlar uygulama açık kaldıkça hatırlanır; her oyuncu yeniden kaydedilebilir.
const kayitlar = [];
let kayitSira = 0, kayitTek = false, kayitAtlandi = false, kayitDuran = { id: null, bas: 0 }, kayitMesaj = '', kayitIlerleme = 0, kayitBekle = 0;
const KAYIT_SURE = 1200;
function kayitBaslat(i, tek) {
  kayitSira = i; kayitTek = !!tek; kayitDuran = { id: null, bas: 0 }; kayitBekle = performance.now() + 600;
  durum = 'kayit'; Muzik.durdur(); buyukSayac('');
  goster('kayit');
  kayitYaz();
  const iz = akis && akis.getVideoTracks()[0];
  if (!iz || iz.readyState !== 'live') kameraAc().catch((e) => hataYaz('kamera: ' + ((e && e.name) || e)));
}
function kayitYaz() {
  const N = oyuncular.length, o = oyuncular[kayitSira];
  $('kayitBaslik').innerHTML = `<span class="no" style="background:${o.renk}">${o.no}</span> ${o.no}. oyuncu kameranın karşısına geçsin`;
  $('kayitSlotlar').innerHTML = oyuncular.map((p, i) => {
    const kk = kayitlar[i];
    return `<div class="kayit-slot${i === kayitSira ? ' simdi' : ''}${kk ? ' tamam' : ''}" style="--r:${p.renk}">
      <div class="kayit-resim">${kk ? `<img src="${kk.foto}" alt="">` : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="7" r="3.6"/><path d="M5 21c.6-4.2 3.3-6.6 7-6.6s6.4 2.4 7 6.6"/></svg>'}</div>
      <div class="kayit-bilgi"><b><span class="no" style="background:${p.renk}">${p.no}</span>${p.no}. oyuncu</b>
        <button type="button" class="kayit-seviye" data-i="${i}" style="--z:${ZORLUK[p.seviye].renk}">Seviye: ${ZORLUK[p.seviye].ad}</button>
        ${kk && i !== kayitSira ? `<button type="button" class="kayit-yeniden" data-i="${i}">Yeniden çek</button>` : ''}</div></div>`;
  }).join('');
  $('kayitSlotlar').querySelectorAll('.kayit-seviye').forEach((b) => { b.onclick = () => { Ses.dokun(); seviyeDegistir(Number(b.dataset.i)); }; });
  $('kayitSlotlar').querySelectorAll('.kayit-yeniden').forEach((b) => { b.onclick = () => { Ses.dokun(); kayitSira = Number(b.dataset.i); kayitDuran = { id: null, bas: 0 }; kayitYaz(); }; });
  $('kayitAtla').classList.toggle('gizli', kayitTek);
}
/** Oyuncunun kendi seviyesi (tur süresi ortak; kolay seviyedeki oyuncuya küçük engel ve hafif ceza). */
function seviyeDegistir(i) {
  const o = oyuncular[i];
  o.seviye = o.seviye >= 5 ? 1 : o.seviye + 1;
  kayitSeviye[i] = o.seviye; if (kayitlar[i]) kayitlar[i].seviye = o.seviye;
  kayitYaz();
}
const kayitSeviye = [];
function kayitGuncelle(now) {
  const oz = now - sonNormZaman < 1500 ? sonOzetler : [];
  const o = oyuncular[kayitSira];
  let mesaj, ilerleme = 0;
  if (now < kayitBekle) mesaj = 'Hazırlanın…';
  else if (!oz.length) mesaj = 'Kameranın karşısına geçin, boydan görünün.';
  else if (oz.length > 1) mesaj = `Yalnız ${o.no}. oyuncu görünsün, diğerleri kenara çekilsin.`;
  else {
    const z = oz[0];
    // aynı kişi mi: aynı iz (kıpırdamadan duran, az önce kaydedilen kişi) ve boyu farklı değil; ya da imzası çok yakın
    const ayniKisi = (kk) => {
      const f = boyFark(kk.imza, z.imza);
      if (kk.adayId != null && kk.adayId === z.id && f && f.g === 1 && f.d < 0.22) return true;
      // iz kopsa da (yavaş telefonda) boyu aynı ve giysisi çok farklı değilse aynı kişi say (aynı boylu iki kişi "Şimdi çek"le kaydolur)
      const r = renkMesafe(kk.imza, z.imza);
      if (f && f.g === 1 && f.d < 0.1 && (r == null || r < 0.4)) return true;
      const d = imzaMesafe(kk.imza, z.imza);
      return d != null && d < 0.18;
    };
    const onceki = kayitlar.findIndex((kk, i) => kk && i !== kayitSira && ayniKisi(kk));
    if (!z.imza || !z.imza.govde || z.govde < 0.5) mesaj = 'Gövdeniz tam görünsün (omuzlar ve bel).';
    else if (onceki >= 0) mesaj = `Bu kişi ${onceki + 1}. oyuncu olarak kayıtlı. ${o.no}. oyuncu geçsin (aynı giysiyse "Şimdi çek").`;
    else if ((z.hareket || 0) > 0.15) { mesaj = 'Kıpırdamadan durun…'; kayitDuran = { id: z.id, bas: now }; }
    else {
      if (kayitDuran.id !== z.id) kayitDuran = { id: z.id, bas: now, ornek: [] };
      if (z.imza && kayitDuran.ornek && kayitDuran.son !== z) { kayitDuran.ornek.push(z.imza); kayitDuran.son = z; }
      ilerleme = Math.min(1, (now - kayitDuran.bas) / KAYIT_SURE);
      mesaj = 'Kıpırdamayın, çekiliyor…';
      if (ilerleme >= 1) { kayitCek(z, now); return; }
    }
  }
  if (mesaj !== kayitMesaj) { kayitMesaj = mesaj; $('kayitAlt').textContent = mesaj; }
  if (Math.abs(ilerleme - kayitIlerleme) > 0.02 || (ilerleme === 0 && kayitIlerleme !== 0)) { kayitIlerleme = ilerleme; $('kayitCubuk').style.width = `${Math.round(ilerleme * 100)}%`; }
}
/** "Şimdi çek": ekranda tek kişi varsa beklemeden (aynı giysili iki kişi için de). */
function kayitSimdi() {
  const oz = performance.now() - sonNormZaman < 1500 ? sonOzetler : [];
  if (oz.length !== 1 || !oz[0].imza) { ortaBildir('Çekilemedi', 'Kamerada tek bir kişi görünmeli.'); return; }
  kayitCek(oz[0], performance.now());
}
const ortanca = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
function kayitCek(z, now) {
  const kk = { imza: kopyaImza(z.imza), seviye: kayitSeviye[kayitSira] || null, adayId: z.id };
  // büyüklük ölçüleri kıpırdamadan durulan süredeki karelerin ortancası (tek karenin gürültüsü olmasın)
  const orn = ((kayitDuran.id === z.id && kayitDuran.ornek) || []).concat([z.imza]).filter(Boolean);
  const dik = orn.filter((x) => x.ayakta && x.olcek > 0.3);
  if (dik.length) { kk.imza.olcek = ortanca(dik.map((x) => x.olcek)); kk.imza.ayakta = true; }
  const om = orn.filter((x) => x.omuzOlcek > 0.03);
  if (om.length) kk.imza.omuzOlcek = ortanca(om.map((x) => x.omuzOlcek));
  kk.foto = kucukResim(z);
  kk.resim = new Image(); kk.resim.src = kk.foto;
  kayitlar[kayitSira] = kk;
  oyuncuKayitBagla();
  Ses.kacis();
  ortaBildir(`${kayitSira + 1}. oyuncu kaydedildi`, kayitSira + 1 < oyuncular.length && !kayitTek ? `Şimdi ${kayitSira + 2}. oyuncu geçsin.` : 'Hazırsınız.', 1500);
  kayitDuran = { id: null, bas: 0 }; kayitIlerleme = 0; $('kayitCubuk').style.width = '0%';
  const sonraki = oyuncular.findIndex((o, i) => !kayitlar[i]);
  if (kayitTek || sonraki < 0) { setTimeout(() => { if (durum === 'kayit') kurulumBaslat(); }, 900); return; }
  kayitSira = sonraki; kayitBekle = now + 1500;   // önceki oyuncu kenara çekilsin
  kayitYaz();
}
/** Kişinin baş + gövde küçük resmi (ekranda göründüğü gibi; aynalıysa aynalı). Cihazda kalır. */
const [krT, krC] = yeniTuval();
function kucukResim(z) {
  if (z.kirp) {   // aynı kareden işçinin kırptığı resim (ön kamerada ve aynalıysa ekranda göründüğü gibi çevrilir)
    krT.width = 96; krT.height = 120;
    krC.save(); if (ka().ayna) { krC.translate(96, 0); krC.scale(-1, 1); }
    krC.drawImage(z.kirp, 0, 0, 96, 120); krC.restore();
    try { return krT.toDataURL('image/jpeg', 0.85); } catch (e) { /* aşağıdaki yol */ }
  }
  const k = kapsa(), kt = z.kutu || { x0: z.merkez.x - H * 0.1, x1: z.merkez.x + H * 0.1, y0: z.bas.y - H * 0.05, y1: z.merkez.y + H * 0.2 };
  const h = Math.max(H * 0.12, (kt.y1 - kt.y0) * 0.6), w = h * 0.8, cx = (kt.x0 + kt.x1) / 2, y0 = kt.y0 - h * 0.04;
  krT.width = 96; krT.height = 120;
  krC.save(); krC.fillStyle = '#0B1020'; krC.fillRect(0, 0, 96, 120);
  krC.scale(96 / w, 120 / h); krC.translate(-(cx - w / 2), -y0);
  kapsaCiz(krC, video, k);
  krC.restore();
  try { return krT.toDataURL('image/jpeg', 0.85); } catch (e) { return ''; }
}
/** Kurulumda: seçilen oyuncuların ayak bilekleri görünmüyorsa uyarı (telefonu biraz geri / yukarı almaları için). */
let ayakYok = 0;
function ayakKontrol(now) {
  const sec = sonOzetler.filter((z) => seciliIdler.includes(z.id));
  const eksik = sec.length && sec.some((z) => z.n[27].v < 0.5 && z.n[28].v < 0.5);
  if (eksik) { if (!ayakYok) ayakYok = now; } else ayakYok = 0;
  const goster_ = !!ayakYok && now - ayakYok > 1500;
  const el = $('kurAyak');
  if (el.classList.contains('gizli') === goster_) el.classList.toggle('gizli', !goster_);
}

/** BAŞLAT: örnek engeller ve panel kalkar, seçilen süre (3/5/10/20 sn) kadar geri sayım başlar (oyuncular yerine geçer).
 *  Geri tuşu (tarayıcıda ekrana dokunmak) geri sayımı iptal edip kurulum ekranına döner. */
function basliyor(now) {
  if (durum !== 'kurulum') return;
  defterOyunBasla();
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
let fotoBekle = null, fotoNo = 0, sonucGelis = 0, fotoYedekSay = 0, fotoSure = { top: 0, say: 0 }, sonSil = null;
// ---- seri çekim (bulanık fotoğrafa karşı): turun son ~150 ms'sinde gelen her yeni kamera karesinin keskinliği oyuncuların
// bölgesinde ölçülür (küçük gri kopyada kenar ölçüsü), en keskini tam boy saklanır. Fotoğraf da puan da O kareden.
// Kare birleştirilmez (hareket eden kişi daha da bulanık olurdu). Seri yapılamadıysa o anki tek kare kullanılır.
const SERI_MS = Number(P.get('seriMs')) || 150;   // deneme: ?seriMs=
const kskT = document.createElement('canvas'), kskC = kskT.getContext('2d', { willReadFrequently: true });   // keskinlik ölçümü (sık okunur)
let seri = { tur: -1, say: 0, enIyi: -1, sonImza: -1, liste: [], secilen: -1 };
function keskinlik(k) {
  // oyuncuların kutularının birleşimi (yoksa ortadaki bölge), kamera görüntüsü koordinatında
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const o of oyuncular) if (o.kutu) { x0 = Math.min(x0, o.kutu.x0); y0 = Math.min(y0, o.kutu.y0); x1 = Math.max(x1, o.kutu.x1); y1 = Math.max(y1, o.kutu.y1); }
  if (!(x1 > x0)) { x0 = W * 0.2; x1 = W * 0.8; y0 = H * 0.15; y1 = H * 0.9; }
  const [ua, va] = ekrandanNorma(k, x0, y0), [ub, vb] = ekrandanNorma(k, x1, y1);
  const sx = sinir(Math.min(ua, ub), 0, 1) * k.vw, sy = sinir(Math.min(va, vb), 0, 1) * k.vh;
  const sw = Math.max(8, (sinir(Math.max(ua, ub), 0, 1) - sinir(Math.min(ua, ub), 0, 1)) * k.vw), sh = Math.max(8, (sinir(Math.max(va, vb), 0, 1) - sinir(Math.min(va, vb), 0, 1)) * k.vh);
  const gw = 96, gh = Math.max(8, Math.min(160, Math.round(gw * sh / sw)));
  if (kskT.width !== gw || kskT.height !== gh) { kskT.width = gw; kskT.height = gh; }
  const bul = window.__seriBulanik && window.__seriBulanik[seri.say];   // yalnızca deneme: o kareyi bilerek bulanıklaştır
  kskC.filter = bul ? 'blur(3px)' : 'none';
  kskC.drawImage(video, sx, sy, sw, sh, 0, 0, gw, gh);
  kskC.filter = 'none';
  const d = kskC.getImageData(0, 0, gw, gh).data;
  let t = 0, c = 0;
  const g = (i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
    const i = (y * gw + x) * 4;
    const l = 4 * g(i) - g(i - 4) - g(i + 4) - g(i - gw * 4) - g(i + gw * 4);
    t += l * l; c++;
  }
  return { deger: c ? t / c : 0, bulanik: !!bul };
}
function seriKare(now, zorla) {
  if (seri.tur !== turNo) seri = { tur: turNo, say: 0, enIyi: -1, sonImza: -1, liste: [], secilen: -1 };
  if (!akis || video.readyState < 2 || !video.videoWidth) return;
  const imza = RVFC && rvfcCalisiyor ? kareSay : video.currentTime;
  if (imza === seri.sonImza && !zorla) return;
  if (imza === seri.sonImza && seri.say) return;   // aynı kare zaten ölçüldü
  seri.sonImza = imza;
  const k = kapsa(), m = keskinlik(k);
  seri.liste.push(Math.round(m.deger));
  if (m.deger > seri.enIyi) {
    seri.enIyi = m.deger; seri.secilen = seri.say;
    const fw = goruntuGen(k), fh = Math.round(fw * k.vh / k.vw);
    if (kaynakT.width !== fw || kaynakT.height !== fh) { kaynakT.width = fw; kaynakT.height = fh; }
    kyc.filter = m.bulanik ? `blur(${3 * fw / 96}px)` : 'none';
    kyc.drawImage(video, 0, 0, fw, fh);
    kyc.filter = 'none';
  }
  seri.say++;
}
function fotoCek(now) {
  if (turKayit[turNo - 1]) turKayit[turNo - 1].turOlculen = Math.round(now - turBasi);
  const k = kapsa();
  try { seriKare(now, true); } catch (e) { seri.say = 0; }   // o anki kare de aday
  const fw = goruntuGen(k), fh = Math.round(fw * k.vh / k.vw);
  if (!seri.say || seri.tur !== turNo) {   // seri olmadı: tek kare
    if (kaynakT.width !== fw || kaynakT.height !== fh) { kaynakT.width = fw; kaynakT.height = fh; }
    kyc.drawImage(video, 0, 0, fw, fh);
  }
  if (turKayit[turNo - 1]) turKayit[turNo - 1].seri = { say: seri.say, secilen: seri.secilen, keskinlik: seri.liste.slice() };
  if (fotoT.width !== W || fotoT.height !== H) { fotoT.width = W; fotoT.height = H; }
  fotoSahne(k, now / 1000, null);
  turSonucu = null; sonucGelis = 0;
  durum = 'sonuc'; sonucBasi = now; sarsinti = 1;
  SAYAC.kutu.classList.add('gizli');
  Ses.deklansor(); Muzik.egil();
  const id = ++fotoNo, bu = oturum;
  // fotoğraf işinin süresi: o turun sonuç ekranı süresine bağlı (en az 1,5 sn); ikinci bakış bu süre içinde yapılır
  fotoBekle = { id, k, t0: now, sinir: FOTO_SINIR || Math.max(1500, SONUC_MS * 0.8) };
  // ikinci bakış: her oyuncunun son görüldüğü yere dar pencere (her zaman), sonra şeritler (süre kaldıkça)
  const onc = [];
  for (const o of oyuncular.slice().sort((a, c) => a.gorulme - c.gorulme)) if (o.merkez) onc.push(ekrandanNorma(k, o.merkez.x, o.merkez.y)[0]);
  const sb = Math.max(0, Math.round(fotoBekle.sinir * 0.8 - 100));
  fotoBekle.butce = sb;
  gonderilen.foto++;
  kareAl(kaynakT, kaynakT.width, kaynakT.height)
    .then((bm) => { if (fotoBekle && fotoBekle.id === id) fotoBekle.gonder = performance.now(); return algi.is(bm, { seg: true, poz: true, foto: true, imza: imzaGerek(), beklenen: oyuncular.length, sure: sb, oncelik: onc }); })
    .then((r) => { if (fotoBekle && fotoBekle.id === id && bu === oturum) fotoSonuc(r, performance.now()); else kapatSonuc(r); })
    .catch((e) => hataYaz('foto: ' + ((e && e.message) || e)));
}
const FOTO_SINIR = Number(P.get('fotoSinir')) || 0;   // deneme: yavaş test makinesinde fotoğraf işine daha çok süre
function fotoSonuc(r, now) {
  const b = fotoBekle; fotoBekle = null;
  if (!b) { kapatSonuc(r); return; }
  const k = b.k;
  let maske = null, mw = 0, mh = 0, mroi = null, mk = k, ozetler = [];
  if (r && r.seg) { maske = r.seg.ham; mw = r.seg.w; mh = r.seg.h; }
  // __pozYok: yalnızca deneme (fotoğrafta vücut noktası bulunamamış gibi)
  if (r && r.poz && !window.__pozYok) ozetler = r.poz.map((l, j) => { const z = pozOzet(l, k); z.imza = r.imzalar ? r.imzalar[j] : null; return z; });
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
  if (ozetler.length) ozetler.forEach(ozetOzellik);
  const at = eslestir(ozetler, now);
  // güvence: imzası eşleşmeyen (ışık, duruş) ama oyuncunun son yerinde duran kişi o oyuncudur — izleyici sayılıp puanı kesilmesin
  oyuncular.forEach((o, i) => {
    if (at[i] >= 0 || !o.merkez) return;
    let en = -1, ed = W * 0.2;
    ozetler.forEach((z, d) => { if (!at.includes(d)) { const m = Math.hypot(z.merkez.x - o.merkez.x, z.merkez.y - o.merkez.y); if (m < ed) { ed = m; en = d; } } });
    if (en >= 0) at[i] = en;
  });
  const iskeletler = oyuncular.map((o, i) => {
    if (at[i] >= 0) { const z = ozetler[at[i]]; o.merkez = z.merkez; o.bas = z.bas; o.nokta = z.n; o.gorulme = now; o.adayId = z.id; o.kutu = z.kutu; return z.n; }
    if (!(b.t0 - o.gorulme < 600) || window.__pozYok || !o.nokta) return null;
    // canlıdan kalan son iskelet: bu fotoğrafta orada başka biri bulunduysa (o kişi başka bir oyuncu ya da izleyici) kullanılmaz
    const kk = o.kutu;
    if (kk && ozetler.some((z) => z.kutu && kutuOrtusme(kk, z.kutu) > 0.4)) return null;
    return o.nokta;
  });
  // oyuncuya eşleşmeyen kişiler (izleyiciler): onların vücudu oyunculara puan kaybettirmez
  const digerleri = ozetler.filter((z, d) => !at.includes(d)).map((z) => z.n);
  // her kişinin ayrı silueti (fotoğraf görevi verdiyse): yan yana duran iki oyuncu birbirine puan kaybettirmez
  const sil = r && r.siluetler && r.siluetler.length === ozetler.length && ozetler.length ? { siluetler: r.siluetler, sahip: ozetler.map((z, d) => at.indexOf(d)) } : null;
  sonSil = { var: !!sil, kisi: ozetler.length, seg: !!(r && r.seg), yedek: !!mroi, at: at.slice() };
  // puan ham maskeden (fotoğraf karesinin kendisi, 0,5 eşik)
  // kare kayıp oyuncu için gerçekten arandı mı (ikinci bakışta bakılan bölgeler); aranmadıysa kimseye kadraj cezası yok
  aramaBilgi = { t0: b.t0, k, bulunanX: ozetler.map((z) => ekrandanNorma(k, z.merkez.x, z.merkez.y)[0]), bakilan: r && r.poz ? r.bakilan || [] : null, sebep: !r ? 'fotoğraf işi süre içinde bitmedi' : !r.poz ? 'vücut noktası sonucu yok' : '' };
  const veri = maske || ozetler.length || iskeletler.some(Boolean);
  let sonuc = veri ? puanla(maske, mw, mh, mk, iskeletler, mroi, digerleri, mroi ? null : sil) : oyuncular.map((o) => ({ durum: 'yok', puan: 0, carpismalar: [], etiket: o.bas, neden: 'fotoğraf verisi yok' }));
  // güvence: kişi siluetleri bir oyuncuyu kaçırdıysa (iskeleti var ama hücresi yok) iskelete göre bölmeye dönülür
  if (sil && !mroi && sonuc.some((x, i) => iskeletler[i] && x.durum === 'yok')) {
    sonuc = puanla(maske, mw, mh, mk, iskeletler, mroi, digerleri, null); sonSil.yedek = true; siluetYedekSay++;
  }
  // oyuncunun olağan görünen alanı (kenarda yarım görünen ama büyük oyuncuyu kadraj dışı saymamak için)
  sonuc.forEach((x, i) => { if (iskeletler[i] && x.durum !== 'kadraj' && x.durum !== 'yok' && x.hucre > 0) { const o = oyuncular[i]; o.tipikHucre = o.tipikHucre ? o.tipikHucre * 0.7 + x.hucre * 0.3 : x.hucre; } });
  if (r && r.seg && bolumModu()) fotoSahne(k, b.t0 / 1000, r.seg);   // kişiler fotoğraf karesinin kendi maskesiyle
  kapatSonuc(r);
  sonuc.forEach((x, i) => {
    const o = oyuncular[i];
    o.puan += x.puan;
    if (x.puan > 0) o.kacis++;
    if (x.carpismalar.length) o.carpma++;
    if (!['yok', 'kadraj', 'arkada'].includes(x.durum)) o.enIyi = Math.max(o.enIyi, x.puan);
    if (x.durum === 'kadraj') o.kadraj = (o.kadraj || 0) + 1;
    x.toplam = o.puan;
  });
  sonSil.hucre = sonuc.map((x) => x.hucre); sonSil.iz = puanIz; sonSil.merkez = oyuncular.map((o) => o.merkez && [Math.round(o.merkez.x), Math.round(o.merkez.y), Math.round(b.t0 - o.gorulme)]);
  turSonucu = sonuc; sonucGelis = now;
  defterTur(b, r, ozetler, at, sonuc, now);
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
/** Kişinin çevresine çerçeve: renkliyse numaralı (oyuncu), değilse gri kesik. */
function cerceveCiz(c, z, renk, no) {
  const pay = H * 0.025, k = z.kutu;
  const x = k.x0 - pay, y = k.y0 - pay, w = k.x1 - k.x0 + pay * 2, h = Math.min(H - y, k.y1 - k.y0 + pay * 2);
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, H * 0.03);
  if (renk) {
    c.lineWidth = Math.max(5, H * 0.012); c.strokeStyle = 'rgba(11,16,32,0.6)'; c.stroke();
    c.lineWidth = Math.max(3, H * 0.007); c.strokeStyle = renk; c.stroke(); c.restore();
    if (no) etiketCiz(c, x + w / 2, sinir(y - H * 0.045, H * 0.05, H * 0.9), renk, NO_YAZI[no], 1);
  } else {
    CIZGI_DESEN[0] = H * 0.02; CIZGI_DESEN[1] = H * 0.014; c.setLineDash(CIZGI_DESEN);
    c.lineWidth = Math.max(2, H * 0.004); c.strokeStyle = 'rgba(241,245,249,0.45)'; c.stroke();
    c.setLineDash(BOS_CIZGI); c.restore();
  }
}
function oyuncuEtiketleri(c, now) {
  const tek = oyuncular.length === 1;   // tek oyuncuda başın üstünde numara gösterilmez
  if (durum === 'kayit') {   // kayıt: tek kişi varsa sıradaki oyuncunun renginde, kalabalıksa gri
    const tekKisi = sonOzetler.length === 1;
    for (const z of sonOzetler) if (z.kutu) cerceveCiz(c, z, tekKisi ? oyuncular[kayitSira].renk : null, tekKisi ? kayitSira + 1 : 0);
    return;
  }
  if (durum === 'kurulum' || durum === 'basliyor') {
    // kim oyuncu sayılıyor: seçilenler numaralı renkli çerçeve (soldan sağa; geri sayımın sonunda bu sırayla verilir),
    // sayılmayanlar ince gri kesik çerçeve
    const sec = seciliSirali();
    for (const z of sonOzetler) {
      if (!z.kutu) continue;
      const i = kurulumEsleme ? (kurulumEsleme.has(z.id) ? kurulumEsleme.get(z.id) : -1) : sec.indexOf(z), pay = H * 0.025, k = z.kutu;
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
const ETIKET = { uzak: 'uzağa kaçtı', yakin: 'son anda kaçtı', carpti: 'çarptı', ucuna: 'ucuna değdi', yok: 'görünmedi', kadraj: 'kadraj dışı', arkada: 'arkada kaldı' };
/** Sonuç kutusu: büyük puan, altında "N. oyuncu …", en altta küçük "toplam N". */
function yaziKutusu(c, bas, ana, alt, alt2, renk, cerceve, olcek, resim = null) {
  const fh = H * 0.065 * olcek, ah = H * 0.03 * olcek, th = H * 0.026 * olcek;
  const rv = resim && resim.complete && resim.naturalWidth > 0;
  c.font = `700 ${Math.round(fh)}px "Space Grotesk", sans-serif`;
  const w1 = c.measureText(ana).width;
  c.font = `600 ${Math.round(ah)}px Inter, sans-serif`;
  const w2 = c.measureText(alt).width;
  c.font = `600 ${Math.round(th)}px Inter, sans-serif`;
  const w3 = alt2 ? c.measureText(alt2).width : 0;
  const h = fh + ah + (alt2 ? th + H * 0.012 : 0) + H * 0.035;
  const rw = rv ? h * 0.8 : 0;   // oyuncunun kayıttaki küçük resmi (solda)
  const w = Math.max(w1, w2, w3) + H * 0.05 + rw;
  const ust = H * 0.13;
  // başın üstüne koy; yer yoksa yüzü kapatmasın diye başın yanına
  let x = bas.x, y = bas.y - H * 0.05 - h / 2;
  if (y - h / 2 < ust) { y = bas.y + h * 0.35; x = bas.x + (bas.x < W / 2 ? 1 : -1) * (w / 2 + H * 0.11); }
  x = sinir(x, w / 2 + 6, W - w / 2 - 6); y = sinir(y, h / 2 + ust, H - h / 2 - H * 0.03);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.45)'; c.shadowBlur = H * 0.03;
  c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, H * 0.022); c.fillStyle = 'rgba(11,16,32,0.92)'; c.fill();
  c.shadowBlur = 0; c.lineWidth = Math.max(2, H * 0.005); c.strokeStyle = cerceve; c.stroke();
  if (rv) {
    const rx = x - w / 2 + H * 0.012, ry = y - h / 2 + h * 0.1, rh = h * 0.8;
    c.save(); c.beginPath(); c.roundRect(rx, ry, rw - H * 0.006, rh, H * 0.014); c.clip();
    c.drawImage(resim, rx, ry, rw - H * 0.006, rh); c.restore();
    x += rw / 2;   // yazılar resmin sağında ortalanır
  }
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
      r.yazi = (r.durum === 'yok' || r.durum === 'arkada') ? '0' : r.puan > 0 ? `+${r.puan}` : `−${Math.abs(r.puan)}`;
      r.altYazi = `${o.no}. oyuncu ${ETIKET[r.durum]}`; r.toplamYazi = `toplam ${r.toplam != null ? r.toplam : o.puan}`;
    }
    const olcek = sabit ? 1 : (a < 1 ? 0.6 + 0.4 * a + Math.sin(a * Math.PI) * 0.15 : 1);
    const renk = r.puan > 0 ? '#5EEAD4' : r.puan < 0 ? '#FDBA74' : '#CBD5E1';
    c.save(); c.globalAlpha = a;
    yaziKutusu(c, r.etiket, r.yazi, r.altYazi, r.toplamYazi, renk, o.renk, olcek, o.resim);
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
/** Sayaç turda kalan saniyeyi sayar (5 sn'lik turda 5-4-3-2-1; tur kısaldıkça daha az sayı). */
const SN_YAZI = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
function sayacGuncelle(now) {
  const t = now - turBasi, kalan = Math.max(0, TUR_MS - t);
  const sn = sinir(Math.ceil(kalan / 1000), 1, 9);
  if (sn !== sonTik) {
    sonTik = sn; SAYAC.sayi.textContent = SN_YAZI[sn]; SAYAC.kutu.classList.toggle('son', sn === 1);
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
    else if (durum === 'kayit') kayitGuncelle(now);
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
      if (TUR_MS - (now - turBasi) <= SERI_MS) { try { seriKare(now, false); } catch (e) { /* seri olmazsa tek kare */ } }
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
  if (oyunSonu) parca.push(`foto ${fotoSure.say ? Math.round(fotoSure.top / fotoSure.say) : '–'} ms · kaçan ${fotoYedekSay} · siluet yedeği ${siluetYedekSay}`);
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
  defterBitir(false);
  let yer = 0, onceki = null;
  const seviyeFarkli = oyuncular.some((o) => (o.seviye || ayar.zorluk) !== ayar.zorluk);   // oyuncuya özel seviye varsa satırda yazılır
  $('sira').innerHTML = sirali.map((o, i) => {
    if (o.puan !== onceki) { yer = i + 1; onceki = o.puan; }
    return `<div class="sira-satir ${yer === 1 && N > 1 ? 'bir' : ''}"><span class="yer">${yer}.</span>${o.foto ? `<img class="sira-resim" src="${o.foto}" alt="" style="border-color:${o.renk}">` : ''}<span class="no" style="background:${o.renk}">${o.no}</span>
      <span class="ad">${o.no}. oyuncu<small>${seviyeFarkli ? `${ZORLUK[o.seviye || ayar.zorluk].ad} · ` : ''}${o.kacis} kaçış · ${o.carpma} çarpma${o.enIyi > -Infinity ? ` · en iyi tur ${o.enIyi > 0 ? '+' : ''}${o.enIyi}` : ''}</small></span>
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
  if (Defter.aktif) defterBitir(true);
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
      <li><b class="n">2</b><span>Oyundan önce herkes tek tek kameranın karşısına geçip kıpırdamadan durur: numaranız giysinizden ve boyunuzdan tanınır.</span></li>
      <li><b class="n">3</b><span>BAŞLAT'a basın, 2-3 adım geri çekilin. Herkes boydan görünsün.</span></li>
      <li><b class="n">4</b><span>Engeller her turda başka yere düşer. Sayaç bitmeden kırmızı halkadan kaçın; turlar gittikçe hızlanır.</span></li>
      <li><b class="n">5</b><span>Süre bitince fotoğraf çekilir, puanlar o fotoğrafa göre verilir.</span></li>
      <li><b class="n">6</b><span>Zorluk menüden seçilir: 1 en yavaş (küçük çocuklar için), 5 en hızlı. Kayıtta her oyuncuya ayrı seviye verilebilir: kolay seviyedeki oyuncuya küçük engel, hafif ceza.</span></li>
    </ul>
    <div class="pd-yeri" style="display:flex;flex-direction:column;gap:10px"><div class="puan-tablo">
      <span>Engelden çok uzağa kaçış</span><b class="arti">+80'e kadar</b>
      <span>Son anda kaçış</span><b class="arti">+5'ten başlar</b>
      <span>Engelin ucuna değme</span><b class="eksi">−10</b>
      <span>Engelin ortasına çarpma</span><b class="eksi">−50'ye kadar</b>
      <span>Kameradan çıkma (kadraj dışı)</span><b class="eksi">−100</b>
    </div>
    <p style="font-size:12px">Birden fazla engele çarpan, her biri için ayrı puan kaybeder.${Tel && Tel.surum ? ` · Sürüm ${Tel.surum()}` : ''}</p>
    <ul class="yardim-liste kucuk-liste">
      <li><b class="n">7</b><span>Arka plan: Düz kamera en akıcısı; Bölüm resmi arkanızı bölümün resmine çevirir.</span></li>
      <li><b class="n">8</b><span>${Tel ? 'Durdurmak için telefonun geri tuşuna basın.' : 'Durdurmak için ekrana dokunun.'}</span></li>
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
  fpsNot.textContent = a.fps === 60 && b.fpsEnFazla && b.fpsEnFazla < 60 ? `Bu kamera en çok ${b.fpsEnFazla} kare verebiliyor.` : a.fps === 30 ? '60 kare seçilirse fotoğraflar daha net çıkar (hareket bulanıklığı azalır).' : 'Fotoğraflar daha net çıkar.';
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


// ------------------------------------------------------------ Kayıtlar (yapımcı için)
// Son oyunlar cihazda (IndexedDB) tutulur: ayarlar, hız satırı, kamera, kayıt bilgisi; her turda küçültülmüş sonuç fotoğrafı
// ve puanın nasıl verildiği (kim kime eşlendi ve neden, maske/vücut noktası sayıları, süreler, hangi kural "görünmedi" ya da
// "kadraj dışı" dedi), yakalanan hatalar. En çok 5 oyun ve ~14 MB. "Gönder" hepsini TEK bir HTML dosyası yapar ve paylaşır.
const Defter = (() => {
  const DB = 'engeldenKacKayitlar', DEPO = 'oyunlar', EN_COK_OYUN = 5, EN_COK_BAYT = 14e6, EN_COK_FOTO = 30;
  let db = null, aktif = null, yazZaman = 0;
  const genel = [];   // oyun dışındaki hatalar (menüde kamera açılamadı gibi)
  const ac = () => (db ? Promise.resolve(db) : new Promise((ok, no) => {
    if (typeof indexedDB === 'undefined') { no(new Error('depo yok')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(DEPO, { keyPath: 'id' });
    r.onsuccess = () => { db = r.result; ok(db); };
    r.onerror = () => no(r.error);
  }));
  const islem = (kip, fn) => ac().then((d) => new Promise((ok, no) => {
    const tx = d.transaction(DEPO, kip), r = fn(tx.objectStore(DEPO));
    tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error);
  }));
  const boyut = (k) => { let b = 4000; for (const x of k.turlar || []) b += 1500 + (x.foto ? x.foto.length : 0) + (x.ham ? x.ham.length : 0); return b; };
  const hepsi = () => islem('readonly', (s) => s.getAll()).then((a) => (a || []).sort((x, y) => y.id - x.id)).catch(() => []);
  async function budama() {
    const a = await hepsi(); let top = 0; const sil = [];
    a.forEach((k, i) => { top += k.boyut || 0; if (i >= EN_COK_OYUN || (i > 0 && top > EN_COK_BAYT)) sil.push(k.id); });
    if (sil.length) await islem('readwrite', (s) => { for (const id of sil) s.delete(id); }).catch(() => {});
  }
  function yaz(hemen) {
    if (!aktif) return;
    clearTimeout(yazZaman);
    const k = aktif, f = () => { k.boyut = boyut(k); islem('readwrite', (s) => s.put(k)).then(budama).catch(() => {}); };
    if (hemen) f(); else yazZaman = setTimeout(f, 600);
  }
  return {
    hepsi,
    temizle: () => islem('readwrite', (s) => s.clear()),
    get aktif() { return aktif; },
    basla(bilgi) { aktif = { id: Date.now(), tarih: new Date().toISOString(), surum: SURUM, ...bilgi, turlar: [], hatalar: genel.splice(0) }; yaz(true); },
    tur(x) {
      if (!aktif) return;
      if (aktif.turlar.filter((y) => y.foto).length >= EN_COK_FOTO) { delete x.foto; delete x.ham; }
      aktif.turlar.push(x); yaz();
    },
    hata(m) {
      const h = { t: new Date().toISOString().slice(11, 19), m: String(m).slice(0, 300) };
      const l = aktif ? aktif.hatalar : genel;
      if (l.length < 60 && !(l.length && l[l.length - 1].m === h.m)) l.push(h);
      if (aktif) yaz();
    },
    bitir(ek) { if (!aktif) return; Object.assign(aktif, ek); yaz(true); aktif = null; },
  };
})();
const kacis = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const yuvarla = (v, b = 3) => (typeof v === 'number' ? +v.toFixed(b) : v);
/** Bir imzanın okunabilir özeti (renk çizelgesi yuvarlanmış). */
const imzaOzet = (a) => (a ? { olcek: yuvarla(a.olcek), omuzOlcek: yuvarla(a.omuzOlcek), ayakta: !!a.ayakta, boy: yuvarla(a.boy), tam: !!a.tam, govde: a.govde && a.govde.map((v) => yuvarla(v, 2)), bacak: a.bacak && a.bacak.map((v) => yuvarla(v, 2)) } : null);
const [dfT, dfC] = yeniTuval();
/** Sonuç fotoğrafının küçük kopyası (etiketleriyle) ve etiketsiz ham kare: kayıt dosyası için JPEG. */
function defterResim(etiketli, gen, kalite) {
  try {
    const h = Math.round(gen * H / W);
    dfT.width = gen; dfT.height = h;
    dfC.save(); dfC.scale(gen / W, h / H);
    dfC.drawImage(fotoT, 0, 0);
    if (etiketli) sonucKatmani(dfC, 9999, true);
    dfC.restore();
    return dfT.toDataURL('image/jpeg', kalite);
  } catch (e) { return ''; }
}
function defterOyunBasla() {
  try {
    Defter.basla({
      ayar: { sure: ayar.sure, oyuncu: ayar.oyuncu, zorluk: ayar.zorluk, zorlukAd: Z.ad, bolum: bolum.id, arkaPlan: ayar.arkaPlan },
      kamera: { ...kameraBilgi, ayar: { ...ka() }, video: [video.videoWidth, video.videoHeight] },
      tuval: [W, H], cihaz: navigator.userAgent, uygulama: Tel && Tel.surum ? Tel.surum() : 'tarayıcı',
      algi: { isci: algi.isciAcik, gpu: algi.gpu, model: algi.model },
      kayit: oyuncular.map((o) => ({ no: o.no, seviye: o.seviye, kayitli: !!o.imza, imza: imzaOzet(o.imza) })),
      ayirt: { renk: yuvarla(renkAyirt), boy: yuvarla(boyAyirt), benzer: benzerCiftler.map((c) => c.map((i) => i + 1)) },
      kayitAtlandi,
    });
  } catch (e) { /* kayıt tutulamazsa oyun yine oynanır */ }
}
function defterTur(b, r, ozetler, at, sonuc, now) {
  try {
    const nk = (n) => n && n.map((p) => [Math.round(p.x), Math.round(p.y), yuvarla(p.v, 2)]);
    Defter.tur({
      tur: turNo, T: TUR_MS, R: Math.round(SONUC_MS),
      fotoMs: b.gonder ? Math.round(now - b.gonder) : null, sinir: Math.round(b.sinir), seritSure: b.butce, seritBakilan: r ? r.ikinci : null, bakilan: r && r.bakilan, aramaSebep: aramaBilgi && aramaBilgi.sebep,
      model: algi.model, maske: !!(r && r.seg), sonucGelmedi: !r, kisiSayisi: ozetler.length, kaynak: r && r.kaynak,
      kisiler: ozetler.map((z) => ({ merkez: [Math.round(z.merkez.x), Math.round(z.merkez.y)], kutu: z.kutu && [z.kutu.x0, z.kutu.y0, z.kutu.x1, z.kutu.y1].map(Math.round), imza: imzaOzet(z.imza) })),
      esleme: at.slice(), gerekce: sonEslesme, puanIz: puanIz && JSON.parse(JSON.stringify(puanIz)), siluetYedek: !!(sonSil && sonSil.yedek),
      seri: turKayit[turNo - 1] && turKayit[turNo - 1].seri,
      sonuclar: sonuc.map((x, i) => ({ oyuncu: i + 1, durum: x.durum, yazi: ETIKET[x.durum], puan: x.puan, toplam: x.toplam, neden: x.neden || '', hucre: x.hucre, etiket: x.etiket && [Math.round(x.etiket.x), Math.round(x.etiket.y)] })),
      oyuncuYer: oyuncular.map((o) => o.merkez && [Math.round(o.merkez.x), Math.round(o.merkez.y), Math.round(now - o.gorulme)]),
      engeller: engeller.map((e) => [Math.round(e.x), Math.round(e.y), Math.round(e.r), e.hedef]),
      foto: defterResim(true, 560, 0.7), ham: defterResim(false, 400, 0.6),
    });
  } catch (e) { hataYaz('kayıt: ' + e.message); }
}
function defterBitir(yarida) {
  Defter.bitir({
    yarida: !!yarida, hizSatiri: hizSatiri(true), turKayit: turKayit.map((x) => ({ ...x })),
    puanlar: oyuncular.map((o) => ({ no: o.no, puan: o.puan, kacis: o.kacis, carpma: o.carpma, kadraj: o.kadraj || 0, seviye: o.seviye })),
    foto: { ortMs: fotoSure.say ? Math.round(fotoSure.top / fotoSure.say) : null, kacan: fotoYedekSay, siluetYedek: siluetYedekSay },
    isinma: { sureler: isinma.sureler.map(Math.round), karar: fotoModelKarar, sebep: modelGecSebep },
  });
}
/** Tek dosya: bilgisayarda açılır; okunur özet + her turun fotoğrafı + makine için tüm veri (JSON). */
function raporHtml(oyunlar) {
  const satir = (k, v) => `<tr><th>${kacis(k)}</th><td>${kacis(v)}</td></tr>`;
  let h = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Engelden Kaç · kayıtlar</title>
<style>body{font:14px/1.5 system-ui,sans-serif;background:#0B1020;color:#E2E8F0;margin:0;padding:16px}h1{font-size:22px}h2{font-size:18px;margin:28px 0 8px;color:#67E8F9}
table{border-collapse:collapse;margin:6px 0}th,td{border:1px solid #1E293B;padding:3px 8px;text-align:left;vertical-align:top}th{color:#94A3B8;font-weight:600}
.tur{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0;padding:10px;border:1px solid #1E293B;border-radius:10px}.tur img{max-width:560px;width:100%;border-radius:8px}
.hiz{background:#0F172A;border:1px solid #155E75;border-radius:8px;padding:8px 10px;font-size:15px}.kotu{color:#FCA5A5}.iyi{color:#86EFAC}pre{white-space:pre-wrap;font-size:11px;color:#94A3B8}</style></head><body>
<h1>Engelden Kaç · kayıtlar (yapımcı için)</h1><p>Oluşturma: ${kacis(new Date().toLocaleString('tr-TR'))} · sürüm ${kacis(SURUM)} · ${oyunlar.length} oyun</p>`;
  for (const o of oyunlar) {
    const a = o.ayar || {};
    h += `<h2>${kacis(new Date(o.tarih).toLocaleString('tr-TR'))} · ${kacis(a.zorlukAd || '')} · ${a.oyuncu || '?'} oyuncu · ${kacis(a.arkaPlan || '')}${o.yarida ? ' · yarıda bırakıldı' : ''}</h2>`;
    h += `<div class="hiz">${kacis(o.hizSatiri || '(oyun bitmeden kaydedildi)')}</div><table>`;
    h += satir('Uygulama', o.uygulama) + satir('Kamera', JSON.stringify(o.kamera)) + satir('Ekran', (o.tuval || []).join('×')) + satir('Algılama', JSON.stringify(o.algi));
    h += satir('Kayıt', (o.kayit || []).map((k) => `${k.no}. oyuncu: ${k.kayitli ? 'kayıtlı' : 'kayıtsız'}, seviye ${k.seviye}, büyüklük ${k.imza ? k.imza.olcek + ' / omuz ' + k.imza.omuzOlcek : '-'}`).join(' · '));
    h += satir('Ayırt edicilik', JSON.stringify(o.ayirt)) + satir('Puanlar', JSON.stringify(o.puanlar)) + satir('Fotoğraf', JSON.stringify(o.foto)) + '</table>';
    if (o.hatalar && o.hatalar.length) h += `<p class="kotu">Hatalar: ${o.hatalar.map((x) => kacis(x.t + ' ' + x.m)).join('<br>')}</p>`;
    for (const r of o.turlar || []) {
      h += `<div class="tur">${r.foto ? `<img src="${r.foto}" alt="">` : ''}<div><b>Tur ${r.tur}</b> · süre ${r.T} ms · fotoğraf işi ${r.fotoMs == null ? 'gelmedi' : r.fotoMs + ' ms'} (sınır ${r.sinir}) · model ${kacis(r.model)} · kişi ${r.kisiSayisi} (ikinci bakış: ${r.seritBakilan || 0} bölge, süre ${r.seritSure == null ? '-' : r.seritSure} ms)<table><tr><th>Oyuncu</th><th>Sonuç</th><th>Neden</th><th>Alan</th><th>Eşleşen kişi</th><th>Gerekçe</th></tr>`;
      for (const x of r.sonuclar || []) {
        const i = x.oyuncu - 1, e = r.esleme ? r.esleme[i] : -1;
        h += `<tr><td>${x.oyuncu}</td><td class="${x.durum === 'kadraj' || x.durum === 'yok' ? 'kotu' : 'iyi'}">${kacis(x.yazi)} ${x.puan > 0 ? '+' : ''}${x.puan}</td><td>${kacis(x.neden)}</td><td>${x.hucre}</td><td>${e >= 0 ? '#' + e + (r.kaynak ? ' (' + r.kaynak[e] + ')' : '') : '-'}</td><td>${kacis(JSON.stringify(r.gerekce ? r.gerekce[i] : null))}</td></tr>`;
      }
      h += `</table><pre>${kacis(JSON.stringify({ puanIz: r.puanIz, kisiler: r.kisiler, oyuncuYer: r.oyuncuYer, engeller: r.engeller, seri: r.seri }))}</pre></div>${r.ham ? `<img src="${r.ham}" alt="" style="max-width:400px">` : ''}</div>`;
    }
  }
  const veri = oyunlar.map((o) => ({ ...o, turlar: (o.turlar || []).map((r) => { const { foto, ham, ...g } = r; return g; }) }));
  h += `<h2>Tüm veri</h2><script type="application/json" id="veri">${JSON.stringify(veri).replace(/</g, '\\u003c')}</script><p>Bu dosyadaki ham veri "veri" adlı JSON bölümündedir.</p></body></html>`;
  return h;
}
let gonderiliyor = false;
async function kayitlariGonder() {
  if (gonderiliyor) return;
  const oyunlar = await Defter.hepsi();
  if (!oyunlar.length) { ortaBildir('Gönderilecek kayıt yok', 'Önce bir oyun oynayın.'); return; }
  gonderiliyor = true;
  pencere({ baslik: 'Kayıtlar hazırlanıyor', icerik: '<div class="gonder-pen"><div class="cubuk"><i id="gonderCubuk"></i></div><p id="gonderYazi" style="margin-top:10px">Dosya hazırlanıyor…</p></div>', zorunlu: true });
  const bar = (v, y) => { const c = $('gonderCubuk'); if (c) c.style.width = `${Math.round(v * 100)}%`; if (y && $('gonderYazi')) $('gonderYazi').textContent = y; };
  const bekle = () => new Promise((ok) => setTimeout(ok, 30));
  try {
    await bekle();
    const html = raporHtml(oyunlar);
    const t = new Date(), iki = (n) => String(n).padStart(2, '0');
    const ad = `EngeldenKac_kayitlar_${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}_${iki(t.getHours())}${iki(t.getMinutes())}.html`;
    const mb = (html.length / 1048576).toFixed(1);
    bar(0.1, `Dosya hazır (${mb} MB). Paylaşıma aktarılıyor…`);
    if (Tel && Tel.dosyaBasla) {
      let s = Tel.dosyaBasla(ad);
      if (s !== 'ok') throw new Error(s);
      const P_ = 256 * 1024;
      for (let i = 0; i < html.length; i += P_) {
        s = Tel.dosyaEkle(html.slice(i, i + P_));
        if (s !== 'ok') throw new Error(s);
        bar(0.1 + 0.85 * Math.min(1, (i + P_) / html.length), `Aktarılıyor… %${Math.round(Math.min(1, (i + P_) / html.length) * 100)}`);
        await bekle();
      }
      s = Tel.dosyaPaylas('Engelden Kaç kayıtları');
      if (s !== 'ok') throw new Error(s);
      bar(1, 'Paylaşım penceresi açılıyor…'); await bekle();
      pencereKapat(true);
      ortaBildir('Paylaşım penceresi açıldı', 'WhatsApp\'ı seçip yapımcıya gönderin.', 4000);
    } else {
      const dosya = new File([html], ad, { type: 'text/html' });
      bar(0.9, 'Paylaşım penceresi açılıyor…'); await bekle();
      pencereKapat(true);
      if (navigator.canShare && navigator.canShare({ files: [dosya] })) {
        try { await navigator.share({ files: [dosya], title: 'Engelden Kaç kayıtları' }); } catch (e) { if (e && e.name !== 'AbortError') throw e; }
      } else {
        const u = URL.createObjectURL(dosya), a = document.createElement('a');
        a.href = u; a.download = ad; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(u), 60000);
        ortaBildir('Dosya indirildi', ad, 4000);
      }
    }
  } catch (e) {
    pencereKapat(true);
    hataYaz('gönder: ' + ((e && e.message) || e));
    ortaBildir('Gönderilemedi', 'Tekrar deneyin.', 4000);
  } finally { gonderiliyor = false; }
}
window.paylasimHata = () => ortaBildir('Paylaşım açılamadı', 'Tekrar deneyin.', 4000);
let kayitlarAcik = false;
async function kayitlarAc() {
  kayitlarAcik = true; $('kayitlarEkran').classList.add('acik');
  const oyunlar = await Defter.hepsi();
  $('klHiz').textContent = (oyunlar[0] && oyunlar[0].hizSatiri) || sonOyunYazi || hizSatiri(false);
  if (!oyunlar.length) { $('klListe').innerHTML = '<div class="kl-bos">Henüz kayıt yok. Bir oyun oynayınca burada görünür.</div>'; return; }
  let boy = 0; for (const o of oyunlar) boy += o.boyut || 0;
  $('klListe').innerHTML = oyunlar.map((o) => {
    const a = o.ayar || {}, tur = (o.turlar || []).length;
    const kotu = (o.turlar || []).reduce((s, r) => s + (r.sonuclar || []).filter((x) => x.durum === 'kadraj' || x.durum === 'yok').length, 0);
    const resim = (o.turlar || []).filter((r) => r.foto).slice(0, 8).map((r) => `<img src="${r.foto}" alt="">`).join('');
    return `<div class="kl-oyun"><b>${kacis(new Date(o.tarih).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))}</b><span>${tur} tur</span>
      <small>${kacis(a.zorlukAd || '')} · ${a.oyuncu || '?'} oyuncu · ${a.arkaPlan === 'bolum' ? 'Bölüm resmi' : 'Düz kamera'}${o.yarida ? ' · yarıda bırakıldı' : ''} · görünmedi/kadraj dışı: ${kotu}${o.hatalar && o.hatalar.length ? ' · hata: ' + o.hatalar.length : ''}</small>
      <div class="kl-resimler">${resim}</div></div>`;
  }).join('') + `<div class="kl-bos" style="padding:4px">Toplam yaklaşık ${(boy / 1048576).toFixed(1)} MB</div>`;
}
function kayitlarKapat() { kayitlarAcik = false; $('kayitlarEkran').classList.remove('acik'); }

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
  if (m) { hataSon = m; try { Defter.hata(m); } catch (e) { /* yok */ } }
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
  if (kayitlarAcik) { kayitlarKapat(); return true; }
  if (durum === 'kayit') { if (kayitTek) kurulumBaslat(); else menuyeDon(); return true; }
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
$('kayitSimdi').onclick = () => { Ses.dokun(); kayitSimdi(); };
$('kayitAtla').onclick = () => { Ses.dokun(); kayitAtlandi = true; kurulumBaslat(); };
$('kayitGeri').onclick = () => { Ses.dokun(); if (kayitTek) kurulumBaslat(); else menuyeDon(); };
$('kurAyna').onclick = () => { Ses.dokun(); kamAyarDegis('ayna', !ka().ayna); };
$('kurGecikme').querySelectorAll('button').forEach((b) => { b.onclick = () => { Ses.dokun(); ayar.gecikme = Number(b.dataset.v); ayarKaydet(); gecikmeYaz(); }; });
$('kaKapat').onclick = () => { Ses.dokun(); kamAyarKapat(); };
$('kayitlarDugme').onclick = () => { Ses.dokun(); kayitlarAc(); };
$('klKapat').onclick = () => { Ses.dokun(); kayitlarKapat(); };
$('klGonder').onclick = () => { Ses.dokun(); kayitlariGonder(); };
$('klSil').onclick = () => {
  Ses.dokun();
  pencere({ baslik: 'Kayıtlar silinsin mi?', yazi: 'Bu telefondaki bütün oyun kayıtları ve fotoğrafları silinir.', dugmeler: [
    { yazi: 'Vazgeç' },
    { yazi: 'Sil', tur: 'ana', is: () => Defter.temizle().then(() => { kayitlarAc(); ortaBildir('Kayıtlar silindi', '', 2200); }).catch(() => ortaBildir('Silinemedi', '', 2200)) },
  ] });
};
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
  kamAyarDegis: (a, v) => kamAyarDegis(a, v),
  get kayit() { return { durum, sira: kayitSira, mesaj: kayitMesaj, kayitli: kayitlar.map((k) => !!k), atlandi: kayitAtlandi, oyuncular: oyuncular.map((o) => ({ no: o.no, imza: !!o.imza, seviye: o.seviye, foto: !!o.foto, x: o.merkez && Math.round(o.merkez.x), adayId: o.adayId })) }; },
  kayitSimdi: () => kayitSimdi(),
  get seri() { return turKayit.map((t) => t.seri || null); }, get sil() { return sonSil; },
  get sonOz() { return sonOzetler.map((z) => z.imza && { x: Math.round(z.merkez.x), olcek: +(z.imza.olcek || 0).toFixed(2), omuz: +(z.imza.omuzOlcek || 0).toFixed(3), ayakta: z.imza.ayakta, tam: z.imza.tam }); },
  imzaMesafe, kayitlar, defter: () => Defter.hepsi(), get benzer() { return { ciftler: benzerCiftler, renk: renkAyirt, boy: boyAyirt }; },
  /** deneme: verilen oyuncu yerleriyle engel kur, kaçış yeri kontrolü (yalnızca test) */
  engelDene(seviye, oyuncuKutulari, n) {
    const eZ = Z, eo = oyuncular, et = turNo;
    Z = ZORLUK[seviye]; turNo = n;
    oyuncular = oyuncuKutulari.map((kt, i) => ({ no: i + 1, seviye, merkez: { x: (kt[0] + kt[2]) / 2, y: (kt[1] + kt[3]) / 2 }, bas: { x: (kt[0] + kt[2]) / 2, y: kt[1] + H * 0.04 }, kutu: { x0: kt[0], y0: kt[1], x1: kt[2], y1: kt[3] } }));
    engelleriKur();
    const sonuc = { engeller: engeller.map((e) => [Math.round(e.x), Math.round(e.y), Math.round(e.r), e.hedef]), A: gorAlan(), govde: oyuncular.map(oyuncuGovde) };
    Z = eZ; oyuncular = eo; turNo = et; engeller = [];
    return sonuc;
  },
  set engelZorla(v) { engelZorla = v; }, arkaDegistir: (v) => arkaDegistir(v),
  get yanCevir() { return $('yanCevir').classList.contains('acik'); },
  puanla, kapsa, kisiT, golgeT, fotoT, kaynakT, W: () => W, H: () => H,
};
