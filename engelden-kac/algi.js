// Engelden Kaç — algılayıcı yöneticisi (sayfa tarafı).
// Asıl iş arka işçide (isci.js) yapılır: sayfa yalnızca çizer, hiç beklemez.
// İşçi açılamazsa (15 sn), çökerse ya da arka arkaya 3 iş süre aşarsa o oturum için aynı kod sayfanın kendisinde
// çalıştırılır (eski yol). Oyun her iki durumda da aynı arayüzü kullanır: is(kare, seçenek) → Promise<sonuç | null>.
import { MODELLER, PARCALAR, indir } from './dosyalar.js';

const ISCI_KURULUM_MS = 15000;
const ust = (a, b) => (a == null ? b : a * 0.8 + b * 0.2);
const kapat = (bm) => { try { if (bm && bm.close) bm.close(); } catch (e) { /* zaten kapalı */ } };

export class Algi {
  /** sec: { isci: true|false, isciYol, filtre, olay(tur, yazi) } */
  constructor(sec = {}) {
    this.isciIzin = sec.isci !== false;
    this.isciYol = sec.isciYol || 'isci.js';
    this.filtreIzin = sec.filtre !== false;
    this.olay = sec.olay || (() => {});
    this.isci = null; this.isciAcik = false; this.C = null;
    this.hazir = false; this.model = 'kaliteli'; this.gpu = { seg: false, poz: false }; this.filtre = false;
    this.fotoYolda = new Set(); this.bekleyen = new Map(); this.sira = 0; this.asimSay = 0; this.tamamSay = 0; this.sebep = '';
    this.segMs = null; this.pozMs = null; this.isMs = null;
    this.istatistikSifirla();
  }

  istatistikSifirla() { this.ist = { seg: 0, poz: 0, foto: 0, segMsTop: 0, pozMsTop: 0, bas: performance.now() }; }

  /** ilerle(oran 0..1, adim) */
  async yukle(ilerle, model = 'kaliteli') {
    if (!MODELLER[model]) model = 'kaliteli';
    const liste = [...PARCALAR, { ad: 'seg', yol: MODELLER[model].yol, boy: MODELLER[model].boy }];
    const toplam = liste.reduce((a, p) => a + p.boy, 0);
    const inen = {};
    const bildir = () => ilerle(0.85 * Object.values(inen).reduce((a, b) => a + b, 0) / toplam, 'indir');
    const [wasm, poz, seg] = await Promise.all(liste.map((p) => indir(p.yol, (n) => { inen[p.ad] = Math.min(n, p.boy); bildir(); })));
    ilerle(0.86, 'kur');
    if (!this.wasmUrl) this.wasmUrl = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
    this.loaderUrl = new URL('wasm/vision_wasm_internal.js', location.href).href;
    this.kok = new URL('.', location.href).href;
    if (this.isciIzin) {
      try {
        await this._isciKur(model, seg, poz);
        ilerle(1, 'kur');
        return;
      } catch (e) {
        this.sebep = `işçi açılamadı: ${(e && e.message) || e}`;
        this.olay('isci', this.sebep);
      }
    } else this.sebep = 'işçi kapalı (deneme)';
    await this._sayfaKur(model, seg, poz);
    ilerle(1, 'kur');
  }

  _kurAyar(model, seg, poz) {
    return { wasmUrl: this.wasmUrl, loaderUrl: this.loaderUrl, kok: this.kok, segBuf: seg, pozBuf: poz, model, kisi: this.kisi || 3, filtre: this.filtreIzin };
  }

  _isciKur(model, seg, poz) {
    return new Promise((ok, red) => {
      let bitti = false, w;
      const son = (hata, bilgi) => {
        if (bitti) return;
        bitti = true; clearTimeout(z);
        if (hata) { try { w && w.terminate(); } catch (e) { /* yok */ } red(hata); return; }
        this.isci = w; this.isciAcik = true; this._bilgiAl(bilgi); this.hazir = true;
        w.onerror = (e) => { e.preventDefault && e.preventDefault(); this._sayfayaGec(`işçi hatası: ${(e && e.message) || 'bilinmiyor'}`); };
        w.onmessageerror = () => this._sayfayaGec('işçi mesaj hatası');
        w.onmessage = (e) => this._mesaj(e.data);
        ok();
      };
      const z = setTimeout(() => son(new Error('15 sn içinde açılmadı')), ISCI_KURULUM_MS);
      try { w = new Worker(this.isciYol); } catch (e) { son(e); return; }
      w.onerror = (e) => { e.preventDefault && e.preventDefault(); son(new Error((e && e.message) || 'işçi dosyası açılamadı')); };
      w.onmessage = (e) => {
        const m = e.data;
        if (m.tur === 'hazir') son(null, m.bilgi);
        else if (m.tur === 'kurHata') son(new Error(m.mesaj));
      };
      // kopya gönderilir: işçi açılamazsa aynı dosyalarla sayfada kurulur
      w.postMessage({ tur: 'kur', ...this._kurAyar(model, seg, poz) });
    });
  }

  async _sayfaKur(model, seg, poz) {
    const { Cekirdek } = await import('./algilama.js');
    if (!seg) seg = await indir(MODELLER[model].yol);
    if (!poz) poz = await indir(PARCALAR[1].yol);
    const C = new Cekirdek();
    const bilgi = await C.kur(this._kurAyar(model, seg, poz));
    this.C = C; this.isciAcik = false; this._bilgiAl(bilgi); this.hazir = true;
  }

  _bilgiAl(b) { if (!b) return; this.model = b.model; this.gpu = b.gpu; this.filtre = b.filtre; this.filtreMs = b.filtreMs; }

  /** İşçi bozuldu: o oturum için sayfanın kendisine geçilir, oyun sürer. */
  _sayfayaGec(sebep) {
    if (!this.isciAcik || this._geciliyor) return;
    this._geciliyor = true; this.isciAcik = false; this.hazir = false; this.sebep = sebep;
    this.olay('isci', `${sebep} → sayfada devam`);
    try { this.isci.terminate(); } catch (e) { /* yok */ }
    this.isci = null;
    for (const [, b] of this.bekleyen) { clearTimeout(b.z); b.ok(null); }
    this.bekleyen.clear(); this.fotoYolda.clear();
    if (this._modelBekle) { const mb = this._modelBekle; this._modelBekle = null; mb(false); }
    this._sayfaKur(this.model).then(() => this.olay('sayfaHazir', 'sayfadaki yol hazır')).catch((e) => this.olay('isci', `sayfada da açılamadı: ${(e && e.message) || e}`)).finally(() => { this._geciliyor = false; });
  }

  _mesaj(m) {
    if (m.tur === 'model') { const b = this._modelBekle; this._modelBekle = null; this._bilgiAl(m.bilgi); if (b) b(m.ok); return; }
    if (m.tur !== 'sonuc') return;
    this.fotoYolda.delete(m.id);   // süresi geçmiş olsa da işçi bu işi bitirdi
    const b = this.bekleyen.get(m.id);
    if (!b) {   // süresi geçmiş iş: atılır
      if (m.seg) { kapat(m.seg.alfa); kapat(m.seg.golge); }
      kapat(m.kare); return;
    }
    clearTimeout(b.z); this.bekleyen.delete(m.id); this.asimSay = 0; this.tamamSay++;
    b.ok(this._sonucIsle(m, b.foto, b.isinma));
  }

  /** İşçide hâlâ süren (süresi geçmiş olanlar dahil) fotoğraf işi var mı? Model bu sırada değiştirilmez. */
  fotoIsiSuruyor() { return this.fotoYolda.size > 0; }

  _sonucIsle(r, foto, isinma) {
    if (r.gpu) this.gpu = r.gpu;
    if (r.model) this.model = r.model;
    if (isinma) {   // ısınma işi: istatistiğe girmez ama süre aşımı hesabına girer (yavaş modelde boşuna süre aşımı olmasın)
      this.isMs = ust(this.isMs, (r.segMs || 0) + (r.pozMs || 0));
      return r;
    }
    if (foto) this.ist.foto++;
    else if (r.seg) { this.ist.seg++; this.ist.segMsTop += r.segMs; this.segMs = ust(this.segMs, r.segMs); }
    if (r.poz && !foto) { this.ist.poz++; this.ist.pozMsTop += r.pozMs; this.pozMs = ust(this.pozMs, r.pozMs); }
    this.isMs = ust(this.isMs, (r.segMs || 0) + (r.pozMs || 0));
    if (r.hata) this.olay('hata', r.hata);
    return r;
  }

  _asim() {
    this.asimSay++;
    this.olay('hata', `iş süre aşımı (${this.asimSay})`);
    if (this.asimSay >= 3) this._sayfayaGec('arka arkaya 3 iş süre aşımı');
  }

  /**
   * kare: ImageBitmap (sahibi artık burası). sec: { seg, poz, foto, roi, geriVer }
   * Dönen sonuç: { seg: {alfa, golge, ham, w, h, roi} | null, poz: [[{x,y,v}]] | null, segMs, pozMs, kare } ya da null.
   */
  is(kare, sec) {
    if (!this.hazir) { kapat(kare); return Promise.resolve(null); }
    const id = ++this.sira;
    if (!this.isciAcik) return this._sayfaIs(kare, sec);
    return new Promise((ok) => {
      // ilk işler ısınmadır (ekran kartı programları derlenir): onlara daha uzun süre tanınır
      const sure = this.tamamSay < 3 ? 10000 : Math.max(2500, 6 * (this.isMs || 0));
      const z = setTimeout(() => { if (this.bekleyen.delete(id)) { this._asim(); ok(null); } }, sure);
      this.bekleyen.set(id, { ok, z, foto: !!sec.foto && !sec.isinma, isinma: !!sec.isinma });
      if (sec.foto) this.fotoYolda.add(id);
      try {
        this.isci.postMessage({ tur: 'is', id, kare, seg: !!sec.seg, poz: !!sec.poz, foto: !!sec.foto, imza: !!sec.imza, resim: !!sec.resim, beklenen: sec.beklenen | 0, serit: sec.serit | 0, butce: sec.butce == null ? null : sec.butce, oncelik: sec.oncelik || [], roi: sec.roi || null, geriVer: !!sec.geriVer }, [kare]);
      } catch (e) {
        clearTimeout(z); this.bekleyen.delete(id); this.fotoYolda.delete(id); kapat(kare); ok(null);
        this._sayfayaGec(`gönderilemedi: ${(e && e.message) || e}`);
      }
    });
  }

  _sayfaIs(kare, sec) {
    return new Promise((ok) => setTimeout(() => {
      if (!this.C || !this.hazir) { kapat(kare); ok(null); return; }
      const r = this.C.isle({ kare, seg: sec.seg, poz: sec.poz, foto: sec.foto, imza: sec.imza, resim: sec.resim, beklenen: sec.beklenen | 0, serit: sec.serit | 0, butce: sec.butce == null ? null : sec.butce, oncelik: sec.oncelik || [], roi: sec.roi || null });
      r.kare = sec.geriVer ? kare : null;
      if (!sec.geriVer) kapat(kare);
      ok(this._sonucIsle(r, sec.foto && !sec.isinma, !!sec.isinma));
    }, 0));
  }

  async modelDegistir(model) {
    if (!this.hazir || model === this.model) return false;
    if (!this.isciAcik) {
      const ok = await this.C.modelDegistir(model);
      this._bilgiAl(this.C.bilgi());
      if (ok) { this.segMs = null; this.isMs = null; }
      return ok;
    }
    if (this._modelBekle) return false;
    return new Promise((ok) => {
      this._modelBekle = (v) => { if (v) { this.segMs = null; this.isMs = null; } ok(v); };
      this.isci.postMessage({ tur: 'model', model });
    });
  }

  kisiSayisi(n) {
    this.kisi = n;
    if (!this.hazir) return;
    if (this.isciAcik) this.isci.postMessage({ tur: 'kisi', n });
    else if (this.C) this.C.kisiSayisi(n);
  }

  sifirla() {
    if (!this.hazir) return;
    if (this.isciAcik) this.isci.postMessage({ tur: 'sifirla' });
    else if (this.C) this.C.sifirla();
  }

  /** Yalnızca tarayıcı testleri için: işçide gecikme / çökme taklidi. */
  deneme(m) { if (this.isci) this.isci.postMessage({ tur: 'deneme', ...m }); }
}
