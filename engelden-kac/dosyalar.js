// Engelden Kaç — algılayıcının dosyaları (sayfa da işçi de buradan okur).
// Kişi maskesi için iki model: "kaliteli" (çok sınıflı, kenarlar daha temiz) ve "hizli" (yatay, hafif).
// kaliteli modelde 0. maske arka plandır: kişi = 1 - arka plan.
export const MODELLER = {
  kaliteli: { yol: 'models/selfie_multiclass_256x256.tflite', boy: 16371837 },
  hizli: { yol: 'models/selfie_segmenter_landscape.tflite', boy: 250177 },
};
export const PARCALAR = [
  { ad: 'wasm', yol: 'wasm/vision_wasm_internal.wasm', boy: 14754812 },
  { ad: 'poz', yol: 'models/pose_landmarker_lite.task', boy: 5777746 },
];

export async function indir(yol, ilerle = () => {}) {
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
