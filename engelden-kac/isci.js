// Engelden Kaç — arka işçi: kişi maskesi ve vücut noktaları burada bulunur, ekran (sayfa) hiç beklemez.
// Klasik işçi (modül değil): algılama kütüphanesi kendi yükleyicisini importScripts ile açar, bu modül işçide çalışmaz.
// Kütüphane ve bizim kodumuz yine de import() ile buraya yüklenir.
let C = null, gecikme = 0, fotoGecikme = 0, ilkFotoGecikme = 0, kaliteliFotoGecikme = 0, kurulum = null;
const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
const yolla = (m, aktar) => self.postMessage(m, aktar || []);

async function kur(m) {
  const mod = await import('./algilama.js');
  C = new mod.Cekirdek();
  const bilgi = await C.kur(m);
  return bilgi;
}

function isYap(m) {
  const r = C.isle(m);   // m.imza: kimlik imzası da istensin mi
  const aktar = [];
  let seg = null;
  if (r.seg) {
    const alfa = r.seg.alfa.transferToImageBitmap(), golge = r.seg.golge.transferToImageBitmap();
    seg = { alfa, golge, ham: r.seg.ham, w: r.seg.w, h: r.seg.h, roi: r.seg.roi };
    aktar.push(alfa, golge, r.seg.ham.buffer);
  }
  let kare = null;
  if (m.geriVer) { kare = m.kare; aktar.push(kare); } else { try { m.kare.close(); } catch (e) { /* yok */ } }
  if (r.siluetler) for (const x of r.siluetler) if (x) aktar.push(x.veri.buffer);
  if (r.resimler) for (const x of r.resimler) if (x) aktar.push(x);
  return { cevap: { tur: 'sonuc', id: m.id, seg, poz: r.poz, siluetler: r.siluetler, imzalar: r.imzalar, resimler: r.resimler, kaynak: r.kaynak, ikinci: r.ikinci, bakilan: r.bakilan, segMs: r.segMs, pozMs: r.pozMs, hata: r.hata, model: r.model, gpu: r.gpu, kare }, aktar };
}

self.onmessage = async (e) => {
  const m = e.data;
  try {
    switch (m.tur) {
      case 'kur':
        kurulum = kur(m);
        try { yolla({ tur: 'hazir', bilgi: await kurulum }); } catch (er) { yolla({ tur: 'kurHata', mesaj: String((er && er.message) || er) }); }
        break;
      case 'is': {
        if (!C) { try { m.kare.close(); } catch (er) { /* yok */ } yolla({ tur: 'sonuc', id: m.id, hata: 'hazır değil' }); break; }
        const { cevap, aktar } = isYap(m);
        let g = m.foto ? fotoGecikme || gecikme : gecikme;
        if (m.foto && ilkFotoGecikme) { g += ilkFotoGecikme; ilkFotoGecikme = 0; }          // deneme: yalnızca bir kez
        if (m.foto && kaliteliFotoGecikme && C.model === 'kaliteli') g += kaliteliFotoGecikme;   // deneme: yavaş kaliteli model
        if (g) await bekle(g);
        yolla(cevap, aktar);
        break;
      }
      case 'model': {
        let ok = false, hata = '';
        try { ok = await C.modelDegistir(m.model); } catch (er) { hata = String((er && er.message) || er); }
        yolla({ tur: 'model', ok, hata, bilgi: C.bilgi() });
        break;
      }
      case 'kisi': if (C) await C.kisiSayisi(m.n); break;
      case 'sifirla': if (C) C.sifirla(); break;
      // --- yalnızca deneme için (tarayıcı testleri): bozulma ve gecikme taklidi
      case 'deneme':
        if (m.gecikme != null) gecikme = m.gecikme;
        if (m.fotoGecikme != null) fotoGecikme = m.fotoGecikme;
        if (m.ilkFotoGecikme != null) ilkFotoGecikme = m.ilkFotoGecikme;
        if (m.kaliteliFotoGecikme != null) kaliteliFotoGecikme = m.kaliteliFotoGecikme;
        if (m.coker) self.close();      // sessizce ölür: hiçbir olay gelmez, sayfa süre aşımından anlar
        if (m.hataAt) setTimeout(() => { throw new Error('deneme çökmesi'); }, 0);
        break;
      default: break;
    }
  } catch (er) {
    yolla({ tur: 'sonuc', id: m && m.id, hata: String((er && er.message) || er) });
  }
};
