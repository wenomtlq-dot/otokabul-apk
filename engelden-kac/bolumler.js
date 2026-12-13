// Engelden Kaç — bölümler: arka planlar, engeller, renkler, ortam sesi türü.
// Engeller ±50 birimlik kutuda çizilir (merkez 0,0); çağıran taraf ölçekler.

const OUT = '#1b1530';
const TAM = Math.PI * 2;

function daire(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAM); }
function elips(c, x, y, rx, ry, a = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAM); }
function doldur(c, renk) { c.fillStyle = renk; c.fill(); }
function cerceve(c, w = 3.5, renk = OUT) { c.lineWidth = w; c.strokeStyle = renk; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function dc(c, renk, w = 3.5) { doldur(c, renk); cerceve(c, w); }
function cokgen(c, noktalar) { c.beginPath(); noktalar.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
function yuvarlakDort(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function dogrusal(c, x0, y0, x1, y1, duraklar) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  duraklar.forEach(([o, r]) => g.addColorStop(o, r));
  return g;
}
function radyal(c, x, y, r0, r1, duraklar) {
  const g = c.createRadialGradient(x, y, r0, x, y, r1);
  duraklar.forEach(([o, r]) => g.addColorStop(o, r));
  return g;
}
// Tohumlu rastgele (arka plan her çizildiğinde aynı görünsün)
function tohum(s) {
  return function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gokyuzu(c, W, H, ust, alt, bitis = 1) {
  c.fillStyle = dogrusal(c, 0, 0, 0, H * bitis, [[0, ust], [1, alt]]);
  c.fillRect(0, 0, W, H);
}
function bulut(c, x, y, s, renk = 'rgba(255,255,255,0.92)') {
  c.fillStyle = renk;
  c.beginPath();
  c.ellipse(x, y, s * 1.3, s * 0.55, 0, 0, TAM);
  c.ellipse(x - s * 0.7, y + s * 0.1, s * 0.7, s * 0.45, 0, 0, TAM);
  c.ellipse(x + s * 0.2, y - s * 0.35, s * 0.75, s * 0.6, 0, 0, TAM);
  c.ellipse(x + s * 0.9, y + s * 0.05, s * 0.6, s * 0.4, 0, 0, TAM);
  c.fill();
}
function gunes(c, x, y, r, renk = '#FDE047') {
  c.fillStyle = radyal(c, x, y, r * 0.6, r * 3, [[0, 'rgba(253,224,71,0.55)'], [1, 'rgba(253,224,71,0)']]);
  daire(c, x, y, r * 3); c.fill();
  daire(c, x, y, r); doldur(c, renk);
}
function cam(c, x, y, h, rnd) {
  // çam ağacı + kar
  const w = h * 0.42;
  c.fillStyle = '#5B3A1E'; c.fillRect(x - h * 0.04, y - h * 0.12, h * 0.08, h * 0.14);
  for (let i = 0; i < 3; i++) {
    const yy = y - h * 0.1 - i * h * 0.26, ww = w * (1 - i * 0.22);
    cokgen(c, [[x, yy - h * 0.42], [x - ww, yy], [x + ww, yy]]);
    doldur(c, i % 2 ? '#166534' : '#14532D');
  }
}

// ------------------------------------------------------------ ortak engel: çarpı
const carpi = {
  ad: 'Çarpı', giris: 'belir',
  ciz(c, t) {
    daire(c, 0, 0, 46);
    c.fillStyle = 'rgba(239,68,68,0.16)'; c.fill();
    c.setLineDash([9, 7]); c.lineDashOffset = -t * 40;
    cerceve(c, 4, '#EF4444'); c.setLineDash([]);
    const a = 10, L = 36, k = Math.SQRT1_2;
    const p = [[a, -L], [a, -a], [L, -a], [L, a], [a, a], [a, L], [-a, L], [-a, a], [-L, a], [-L, -a], [-a, -a], [-a, -L]]
      .map(([x, y]) => [(x - y) * k, (x + y) * k]);
    cokgen(c, p);
    c.fillStyle = dogrusal(c, 0, -36, 0, 36, [[0, '#F87171'], [1, '#DC2626']]); c.fill();
    cerceve(c, 4);
  },
};

// ------------------------------------------------------------ 1. Sahil
const sahil = {
  id: 'sahil', ad: 'Sahil', renk: '#0EA5E9', ses: 'dalga',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#7DD3FC', '#E0F2FE', 0.45);
    gunes(c, W * 0.74, H * 0.16, H * 0.07);
    bulut(c, W * 0.18, H * 0.14, H * 0.06);
    bulut(c, W * 0.52, H * 0.09, H * 0.045);
    bulut(c, W * 0.9, H * 0.28, H * 0.04);
    c.fillStyle = dogrusal(c, 0, H * 0.4, 0, H * 0.68, [[0, '#38BDF8'], [1, '#0369A1']]);
    c.fillRect(0, H * 0.4, W, H * 0.3);
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(0, H * 0.4, W, H * 0.006);
    // kum
    c.beginPath(); c.moveTo(0, H * 0.7);
    for (let i = 0; i <= 8; i++) c.quadraticCurveTo(W * (i + 0.5) / 8, H * (i % 2 ? 0.66 : 0.72), W * (i + 1) / 8, H * 0.69);
    c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.66, 0, H, [[0, '#FDE7B5'], [1, '#F5C77E']]); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.65)';
    c.beginPath(); c.moveTo(0, H * 0.7);
    for (let i = 0; i <= 8; i++) c.quadraticCurveTo(W * (i + 0.5) / 8, H * (i % 2 ? 0.66 : 0.72), W * (i + 1) / 8, H * 0.69);
    c.lineTo(W, H * 0.705); c.lineTo(0, H * 0.715); c.fill();
    // palmiye (sol)
    const px = W * 0.05, py = H;
    c.beginPath(); c.moveTo(px - H * 0.02, py); c.quadraticCurveTo(px + H * 0.05, H * 0.6, px + H * 0.14, H * 0.3);
    c.lineTo(px + H * 0.17, H * 0.31); c.quadraticCurveTo(px + H * 0.09, H * 0.62, px + H * 0.04, py); c.closePath();
    dc(c, '#A16207', H * 0.006);
    const tx = px + H * 0.155, ty = H * 0.3;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.95 + i * 0.42, L = H * 0.2;
      c.beginPath(); c.moveTo(tx, ty);
      c.quadraticCurveTo(tx + Math.cos(a) * L * 0.6, ty + Math.sin(a) * L * 0.6 - H * 0.06, tx + Math.cos(a) * L, ty + Math.sin(a) * L + H * 0.05);
      c.quadraticCurveTo(tx + Math.cos(a) * L * 0.5, ty + Math.sin(a) * L * 0.5 - H * 0.01, tx, ty);
      dc(c, i % 2 ? '#16A34A' : '#15803D', H * 0.005);
    }
    // şemsiye (sağ)
    const sx = W * 0.92, sy = H * 0.62;
    c.fillStyle = '#E5E7EB'; c.fillRect(sx - H * 0.006, sy, H * 0.012, H * 0.3);
    c.beginPath(); c.moveTo(sx - H * 0.14, sy + H * 0.02); c.quadraticCurveTo(sx, sy - H * 0.16, sx + H * 0.14, sy + H * 0.02); c.closePath();
    c.fillStyle = '#F97316'; c.fill();
    c.save(); c.clip();
    c.fillStyle = '#fff';
    for (let i = -2; i <= 2; i += 2) { c.beginPath(); c.moveTo(sx, sy - H * 0.12); c.lineTo(sx + i * H * 0.035 - H * 0.02, sy + H * 0.04); c.lineTo(sx + i * H * 0.035 + H * 0.02, sy + H * 0.04); c.fill(); }
    c.restore();
  },
  anim(c, W, H, t) {
    c.strokeStyle = 'rgba(224,242,254,0.75)'; c.lineWidth = H * 0.006; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const y = H * (0.45 + i * 0.033), x0 = ((i * 0.37 + t * (0.03 + i * 0.004)) % 1.3 - 0.15) * W;
      c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + W * 0.12, y); c.stroke();
    }
  },
  engeller: [
    {
      ad: 'Yengeç', giris: 'belir',
      ciz(c, t) {
        const k = Math.sin(t * 9) * 0.25;
        c.beginPath();
        for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
          c.moveTo(s * 18, 10 + i * 6); c.lineTo(s * (34 + i * 3), 14 + i * 8); c.lineTo(s * (40 + i * 2), 26 + i * 7);
        }
        cerceve(c, 4.5, '#7C2D12');
        for (const s of [-1, 1]) {
          c.beginPath(); c.moveTo(s * 16, -2); c.quadraticCurveTo(s * 34, -8, s * 33, -22); cerceve(c, 5, '#7C2D12');
          c.save(); c.translate(s * 33, -30); c.rotate(s * k);
          c.beginPath(); c.arc(0, 0, 12, s > 0 ? -2.4 : -0.75, s > 0 ? 2.1 : 3.9); c.lineTo(0, 0); c.closePath(); dc(c, '#F97316');
          c.restore();
        }
        elips(c, 0, 10, 30, 19); c.fillStyle = dogrusal(c, 0, -9, 0, 29, [[0, '#FB923C'], [1, '#EA580C']]); c.fill(); cerceve(c);
        c.beginPath(); c.moveTo(-8, -6); c.lineTo(-10, -20); c.moveTo(8, -6); c.lineTo(10, -20); cerceve(c, 3.5, '#7C2D12');
        for (const s of [-1, 1]) { daire(c, s * 10, -22, 6.5); dc(c, '#fff', 3); daire(c, s * 10 + 1.5, -21, 2.6); doldur(c, OUT); }
        c.beginPath(); c.arc(0, 12, 8, 0.2, Math.PI - 0.2); cerceve(c, 3);
      },
    },
    {
      ad: 'Dalga', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(Math.sin(t * 3) * 0.05);
        const f = (x, y) => [(x - 85) * 0.58, (y - 62) * 0.62];
        c.beginPath();
        c.moveTo(...f(0, 110)); c.lineTo(...f(0, 52));
        c.bezierCurveTo(...f(24, 18), ...f(78, 4), ...f(118, 22));
        c.bezierCurveTo(...f(144, 34), ...f(152, 62), ...f(134, 76));
        c.bezierCurveTo(...f(120, 86), ...f(100, 78), ...f(102, 60));
        c.bezierCurveTo(...f(96, 84), ...f(124, 104), ...f(170, 110));
        c.closePath();
        c.fillStyle = dogrusal(c, 0, -40, 0, 32, [[0, '#0EA5E9'], [1, '#075985']]); c.fill(); cerceve(c);
        c.beginPath(); c.moveTo(...f(4, 50)); c.bezierCurveTo(...f(28, 20), ...f(78, 8), ...f(116, 24)); c.bezierCurveTo(...f(140, 35), ...f(146, 60), ...f(130, 72));
        cerceve(c, 6, '#F0F9FF');
        for (let i = 0; i < 4; i++) { daire(c, 12 + i * 9 + Math.sin(t * 6 + i) * 2, -38 - (i % 2) * 6, 3); doldur(c, '#E0F2FE'); }
      },
    },
    {
      ad: 'Plaj topu', giris: 'dus',
      ciz(c, t) {
        c.rotate(t * 2.2);
        const renk = ['#EF4444', '#FFFFFF', '#2563EB', '#FFFFFF', '#FACC15', '#FFFFFF'];
        for (let i = 0; i < 6; i++) {
          c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 36, i * TAM / 6, (i + 1) * TAM / 6); c.closePath(); doldur(c, renk[i]);
        }
        daire(c, 0, 0, 36); cerceve(c, 4);
        daire(c, 0, 0, 6); dc(c, '#fff', 3);
        c.rotate(-t * 2.2);
        elips(c, -12, -16, 9, 5, -0.6); doldur(c, 'rgba(255,255,255,0.55)');
      },
    },
    {
      ad: 'Martı', giris: 'uc',
      ciz(c, t) {
        const k = Math.sin(t * 11) * 9;
        c.beginPath(); c.moveTo(-46, 2 + k * 0.3); c.quadraticCurveTo(-24, -22 - k, -2, 2); c.quadraticCurveTo(22, -22 - k, 46, 2 + k * 0.3);
        cerceve(c, 12); cerceve(c, 6.5, '#fff');
        elips(c, 0, 6, 11, 7); dc(c, '#fff', 3);
        cokgen(c, [[10, 4], [20, 7], [10, 9]]); dc(c, '#F59E0B', 2.5);
        daire(c, 5, 3, 1.8); doldur(c, OUT);
      },
    },
  ],
};

// ------------------------------------------------------------ 2. Yarış pisti
const yaris = {
  id: 'yaris', ad: 'Yarış pisti', renk: '#F97316', ses: 'motor',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#60A5FA', '#DBEAFE', 0.35);
    bulut(c, W * 0.3, H * 0.1, H * 0.05); bulut(c, W * 0.8, H * 0.13, H * 0.045);
    // tribün
    c.fillStyle = '#475569'; c.fillRect(0, H * 0.22, W, H * 0.2);
    const r = tohum(7);
    const renk = ['#EF4444', '#FACC15', '#22D3EE', '#F472B6', '#A3E635', '#F8FAFC', '#FB923C'];
    for (let y = H * 0.24; y < H * 0.4; y += H * 0.03) for (let x = H * 0.02; x < W; x += H * 0.03) {
      daire(c, x + (r() - 0.5) * H * 0.01, y, H * 0.009); doldur(c, renk[(r() * renk.length) | 0]);
    }
    c.fillStyle = '#1E293B'; c.fillRect(0, H * 0.2, W, H * 0.025);
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#F97316' : '#F8FAFC'; c.fillRect(i * W / 8, H * 0.2, W / 8, H * 0.012); }
    // pist kenarı (kırmızı-beyaz)
    c.fillStyle = '#16A34A'; c.fillRect(0, H * 0.42, W, H * 0.05);
    const cy = H * 0.47;
    for (let x = 0; x < W; x += H * 0.08) { c.fillStyle = ((x / (H * 0.08)) | 0) % 2 ? '#fff' : '#DC2626'; c.fillRect(x, cy, H * 0.08, H * 0.03); }
    c.fillStyle = dogrusal(c, 0, H * 0.5, 0, H, [[0, '#4B5563'], [1, '#1F2937']]); c.fillRect(0, H * 0.5, W, H * 0.5);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (let x = W * 0.02; x < W; x += W * 0.12) c.fillRect(x, H * 0.74, W * 0.06, H * 0.012);
    // dama bayrağı çizgisi
    const dx = W * 0.8, kare = H * 0.035;
    for (let y = H * 0.5, i = 0; y < H; y += kare, i++) for (let j = 0; j < 2; j++) {
      c.fillStyle = (i + j) % 2 ? '#111827' : '#F9FAFB'; c.fillRect(dx + j * kare, y, kare, kare);
    }
    // lastik yığını (sol)
    for (let i = 0; i < 3; i++) { elips(c, W * 0.04, H * (0.62 - i * 0.05), H * 0.05, H * 0.022); dc(c, '#111827', H * 0.004); }
  },
  anim(c, W, H, t) {
    for (let i = 0; i < 3; i++) {
      const x = W * (0.15 + i * 0.32), y = H * 0.17, d = Math.sin(t * 5 + i) * H * 0.012;
      c.fillStyle = '#E5E7EB'; c.fillRect(x, y - H * 0.08, H * 0.006, H * 0.1);
      c.beginPath(); c.moveTo(x, y - H * 0.08); c.quadraticCurveTo(x + H * 0.04, y - H * 0.08 + d, x + H * 0.08, y - H * 0.075);
      c.lineTo(x + H * 0.08, y - H * 0.035); c.quadraticCurveTo(x + H * 0.04, y - H * 0.04 + d, x, y - H * 0.04); c.closePath();
      c.fillStyle = ['#EF4444', '#FACC15', '#22D3EE'][i]; c.fill();
    }
  },
  engeller: [
    {
      ad: 'Lastik', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(t * 4);
        daire(c, 0, 0, 38); dc(c, '#1F2937', 4);
        c.fillStyle = '#374151';
        for (let i = 0; i < 16; i++) { c.save(); c.rotate(i * TAM / 16); c.fillRect(-3, -38, 6, 8); c.restore(); }
        daire(c, 0, 0, 20); dc(c, '#9CA3AF', 3.5);
        daire(c, 0, 0, 7); dc(c, '#4B5563', 3);
        for (let i = 0; i < 5; i++) { const a = i * TAM / 5; daire(c, Math.cos(a) * 13, Math.sin(a) * 13, 2.4); doldur(c, '#374151'); }
      },
    },
    {
      ad: 'Trafik konisi', giris: 'dus',
      ciz(c) {
        yuvarlakDort(c, -32, 28, 64, 10, 3); dc(c, '#C2410C');
        cokgen(c, [[0, -44], [-24, 30], [24, 30]]);
        c.fillStyle = dogrusal(c, -24, 0, 24, 0, [[0, '#FB923C'], [0.5, '#F97316'], [1, '#EA580C']]); c.fill(); cerceve(c, 3.5);
        cokgen(c, [[-10.5, -14], [10.5, -14], [13.8, -2], [-13.8, -2]]); doldur(c, '#fff');
        cokgen(c, [[-17, 8], [17, 8], [20, 19], [-20, 19]]); doldur(c, '#fff');
        cokgen(c, [[0, -44], [-24, 30], [24, 30]]); cerceve(c, 3.5);
      },
    },
    {
      ad: 'Yağ birikintisi', giris: 'belir',
      ciz(c, t) {
        const n = 9;
        c.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = i * TAM / n, r = 34 + Math.sin(i * 2.3) * 8 + Math.sin(t * 3 + i) * 2;
          const x = Math.cos(a) * r * 1.2, y = Math.sin(a) * r * 0.8;
          if (i === 0) c.moveTo(x, y); else {
            const ap = (i - 0.5) * TAM / n, rp = r + 8;
            c.quadraticCurveTo(Math.cos(ap) * rp * 1.2, Math.sin(ap) * rp * 0.8, x, y);
          }
        }
        c.closePath();
        c.fillStyle = radyal(c, -10, -6, 4, 50, [[0, '#4C1D95'], [0.35, '#0F172A'], [0.7, '#134E4A'], [1, '#0B1020']]); c.fill(); cerceve(c, 3.5);
        elips(c, -14, -8, 12, 5, -0.3); doldur(c, 'rgba(167,139,250,0.55)');
        elips(c, 14, 8, 8, 3, 0.2); doldur(c, 'rgba(45,212,191,0.45)');
      },
    },
    {
      ad: 'Bariyer', giris: 'yuvarlan',
      ciz(c) {
        c.fillStyle = '#374151'; c.fillRect(-34, 18, 8, 20); c.fillRect(26, 18, 8, 20);
        yuvarlakDort(c, -44, -20, 88, 40, 6); doldur(c, '#fff');
        c.save(); c.clip();
        c.fillStyle = '#DC2626';
        for (let x = -70; x < 60; x += 22) { cokgen(c, [[x, 22], [x + 11, 22], [x + 41, -22], [x + 30, -22]]); c.fill(); }
        c.restore();
        yuvarlakDort(c, -44, -20, 88, 40, 6); cerceve(c, 4);
      },
    },
  ],
};

// ------------------------------------------------------------ 3. Uzay
const uzay = {
  id: 'uzay', ad: 'Uzay', renk: '#8B5CF6', ses: 'uzay',
  yildiz: null,
  arka(c, W, H) {
    gokyuzu(c, W, H, '#0B1020', '#1E1B4B');
    c.fillStyle = radyal(c, W * 0.3, H * 0.3, 0, H * 0.5, [[0, 'rgba(139,92,246,0.35)'], [1, 'rgba(139,92,246,0)']]); c.fillRect(0, 0, W, H);
    c.fillStyle = radyal(c, W * 0.78, H * 0.55, 0, H * 0.45, [[0, 'rgba(34,211,238,0.22)'], [1, 'rgba(34,211,238,0)']]); c.fillRect(0, 0, W, H);
    const r = tohum(3);
    for (let i = 0; i < 160; i++) { daire(c, r() * W, r() * H * 0.8, r() * H * 0.003 + H * 0.001); doldur(c, `rgba(226,232,240,${0.4 + r() * 0.6})`); }
    // gezegen
    const gx = W * 0.14, gy = H * 0.28, gr = H * 0.1;
    c.beginPath(); c.ellipse(gx, gy, gr * 1.8, gr * 0.42, -0.35, Math.PI, TAM); cerceve(c, H * 0.012, 'rgba(199,210,254,0.85)');
    c.fillStyle = radyal(c, gx - gr * 0.4, gy - gr * 0.4, gr * 0.1, gr * 1.1, [[0, '#A5B4FC'], [1, '#4338CA']]);
    daire(c, gx, gy, gr); c.fill();
    c.beginPath(); c.ellipse(gx, gy, gr * 1.8, gr * 0.42, -0.35, 0, Math.PI); cerceve(c, H * 0.012, 'rgba(199,210,254,0.85)');
    daire(c, W * 0.86, H * 0.14, H * 0.035); doldur(c, '#FDE68A');
    // ay yüzeyi
    c.beginPath(); c.moveTo(0, H * 0.82); c.bezierCurveTo(W * 0.3, H * 0.72, W * 0.7, H * 0.72, W, H * 0.8); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.72, 0, H, [[0, '#64748B'], [1, '#334155']]); c.fill();
    for (const [x, y, rr] of [[0.12, 0.9, 0.05], [0.38, 0.86, 0.035], [0.6, 0.92, 0.06], [0.85, 0.88, 0.04]]) {
      elips(c, W * x, H * y, H * rr, H * rr * 0.3); doldur(c, '#1E293B');
    }
  },
  anim(c, W, H, t) {
    for (let i = 0; i < 14; i++) {
      const x = ((i * 0.618) % 1) * W, y = ((i * 0.37) % 0.7) * H, a = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
      c.fillStyle = `rgba(255,255,255,${a})`;
      c.fillRect(x - H * 0.006, y - H * 0.001, H * 0.012, H * 0.002); c.fillRect(x - H * 0.001, y - H * 0.006, H * 0.002, H * 0.012);
    }
    const p = (t % 7) / 7;
    if (p < 0.12) {
      const x = W * (0.2 + p * 5), y = H * (0.05 + p * 2);
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = H * 0.004;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - W * 0.06, y - H * 0.04); c.stroke();
    }
  },
  engeller: [
    {
      ad: 'Göktaşı', giris: 'uc',
      ciz(c, t) {
        const f = (x, y) => [(x - 40) * 1.05, (y - 40) * 1.05];
        const s = 1 + Math.sin(t * 20) * 0.05;
        c.save(); c.scale(s, s);
        cokgen(c, [f(96, 2), f(42, 30), f(58, 48)]); doldur(c, '#F97316');
        cokgen(c, [f(86, 12), f(46, 34), f(56, 44)]); doldur(c, '#FDE047');
        c.restore();
        cokgen(c, [f(12, 42), f(22, 28), f(40, 24), f(54, 34), f(56, 50), f(44, 62), f(26, 64), f(14, 54)]);
        c.fillStyle = dogrusal(c, -20, -15, 15, 25, [[0, '#D6D3D1'], [1, '#78716C']]); c.fill(); cerceve(c, 3.5, '#44403C');
        for (const [x, y, r] of [[26, 44, 4.5], [40, 54, 3.5], [40, 35, 3]]) { daire(c, ...f(x, y), r); doldur(c, '#57534E'); }
      },
    },
    {
      ad: 'Uydu', giris: 'uc',
      ciz(c, t) {
        c.rotate(Math.sin(t * 1.5) * 0.3);
        const f = (x, y) => [(x - 52) * 0.85, (y - 26) * 0.85];
        c.beginPath(); c.moveTo(...f(32, 26)); c.lineTo(...f(72, 26)); c.moveTo(...f(52, 14)); c.lineTo(...f(52, 2)); cerceve(c, 3, '#CBD5E1');
        daire(c, ...f(52, 2), 3); doldur(c, Math.sin(t * 6) > 0 ? '#F97316' : '#FDBA74');
        for (const x of [2, 72]) {
          c.beginPath(); c.rect(...f(x, 14), 26 * 0.85, 24 * 0.85); dc(c, '#2563EB', 2.5);
          c.beginPath(); c.moveTo(...f(x + 13, 14)); c.lineTo(...f(x + 13, 38)); c.moveTo(...f(x, 26)); c.lineTo(...f(x + 26, 26)); cerceve(c, 1.5, '#93C5FD');
        }
        yuvarlakDort(c, ...f(40, 12), 24 * 0.85, 28 * 0.85, 5); dc(c, '#E2E8F0', 3);
        daire(c, ...f(52, 26), 5); doldur(c, '#0B1020');
      },
    },
    {
      ad: 'Uçan daire', giris: 'uc',
      ciz(c, t) {
        c.translate(0, Math.sin(t * 4) * 3);
        c.fillStyle = 'rgba(167,243,208,0.25)';
        cokgen(c, [[-12, 12], [12, 12], [30, 48], [-30, 48]]); c.fill();
        elips(c, 0, -8, 18, 16); c.fillStyle = dogrusal(c, 0, -24, 0, 4, [[0, '#CFFAFE'], [1, '#22D3EE']]); c.fill(); cerceve(c, 3);
        elips(c, 0, 6, 44, 13); dc(c, '#94A3B8', 3.5);
        elips(c, 0, 2, 44, 8); doldur(c, '#CBD5E1');
        for (let i = 0; i < 5; i++) { daire(c, -30 + i * 15, 9, 3.2); doldur(c, (Math.floor(t * 6) + i) % 2 ? '#FACC15' : '#F472B6'); }
      },
    },
  ],
};

// ------------------------------------------------------------ 4. Dinozor çağı
const dinozor = {
  id: 'dinozor', ad: 'Dinozor çağı', renk: '#65A30D', ses: 'dinozor',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#FB923C', '#FEF3C7', 0.6);
    gunes(c, W * 0.2, H * 0.2, H * 0.06, '#FEF08A');
    // uzak dağlar
    c.fillStyle = '#C2410C';
    cokgen(c, [[0, H * 0.55], [W * 0.15, H * 0.36], [W * 0.3, H * 0.52], [W * 0.45, H * 0.4], [W * 0.6, H * 0.55], [0, H * 0.55]]); c.globalAlpha = 0.45; c.fill(); c.globalAlpha = 1;
    // yanardağ
    const vx = W * 0.78;
    cokgen(c, [[vx - W * 0.22, H * 0.62], [vx - W * 0.04, H * 0.2], [vx + W * 0.04, H * 0.2], [vx + W * 0.22, H * 0.62]]);
    c.fillStyle = dogrusal(c, 0, H * 0.2, 0, H * 0.62, [[0, '#57534E'], [1, '#292524']]); c.fill();
    cokgen(c, [[vx - W * 0.04, H * 0.2], [vx + W * 0.04, H * 0.2], [vx + W * 0.02, H * 0.3], [vx - W * 0.01, H * 0.26], [vx - W * 0.03, H * 0.33]]); doldur(c, '#F97316');
    // zemin
    c.beginPath(); c.moveTo(0, H * 0.6); c.bezierCurveTo(W * 0.3, H * 0.56, W * 0.6, H * 0.64, W, H * 0.58); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.56, 0, H, [[0, '#84CC16'], [1, '#3F6212']]); c.fill();
    // eğrelti otları
    const r = tohum(11);
    for (let i = 0; i < 9; i++) {
      const x = r() * W, y = H * (0.62 + r() * 0.08), s = H * (0.06 + r() * 0.05);
      for (let k = -3; k <= 3; k++) {
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * s * 0.25, y - s * 0.8, x + k * s * 0.45, y - s * (1 - Math.abs(k) * 0.1));
        cerceve(c, H * 0.006, k % 2 ? '#4D7C0F' : '#365314');
      }
    }
    // pterodaktil siluetleri
    for (const [x, y, s] of [[0.42, 0.14, 0.03], [0.5, 0.2, 0.022]]) {
      c.beginPath(); c.moveTo(W * x - H * s * 2, H * y); c.quadraticCurveTo(W * x - H * s, H * y - H * s, W * x, H * y + H * s * 0.3);
      c.quadraticCurveTo(W * x + H * s, H * y - H * s, W * x + H * s * 2, H * y); cerceve(c, H * 0.006, '#7C2D12');
    }
  },
  anim(c, W, H, t) {
    for (let i = 0; i < 4; i++) {
      const p = ((t * 0.12 + i / 4) % 1);
      daire(c, W * 0.78 + Math.sin(p * 6 + i) * W * 0.02, H * (0.18 - p * 0.18), H * (0.03 + p * 0.05));
      doldur(c, `rgba(120,113,108,${0.55 * (1 - p)})`);
    }
  },
  engeller: [
    {
      ad: 'Yuvarlanan kaya', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(t * 3);
        cokgen(c, [[-38, -8], [-26, -32], [2, -40], [30, -28], [40, 0], [32, 28], [4, 40], [-26, 32]]);
        c.fillStyle = radyal(c, -12, -14, 4, 50, [[0, '#A8A29E'], [1, '#57534E']]); c.fill(); cerceve(c, 4);
        c.beginPath(); c.moveTo(-10, -20); c.lineTo(0, -6); c.lineTo(-6, 8); c.moveTo(14, 10); c.lineTo(24, 18); cerceve(c, 3, '#44403C');
        daire(c, 16, -14, 4); doldur(c, '#78716C');
      },
    },
    {
      ad: 'Lav', giris: 'dus',
      ciz(c, t) {
        c.fillStyle = radyal(c, 0, 0, 10, 50, [[0, 'rgba(251,146,60,0.5)'], [1, 'rgba(251,146,60,0)']]); daire(c, 0, 0, 50); c.fill();
        c.beginPath();
        for (let i = 0; i <= 12; i++) {
          const a = i * TAM / 12, r = 32 + Math.sin(i * 3 + t * 5) * 4;
          i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath(); c.fillStyle = radyal(c, -6, -6, 3, 36, [[0, '#FEF08A'], [0.45, '#F97316'], [1, '#B91C1C']]); c.fill(); cerceve(c, 3.5, '#7F1D1D');
        for (const [x, y, r] of [[-14, 10, 7], [12, -14, 6], [16, 14, 5]]) { elips(c, x, y, r, r * 0.7); doldur(c, 'rgba(68,20,10,0.75)'); }
        daire(c, -4 + Math.sin(t * 4) * 6, -24 - ((t * 30) % 14), 3); doldur(c, '#FDE047');
      },
    },
    {
      ad: 'Dinozor kuyruğu', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(Math.sin(t * 4) * 0.18);
        c.beginPath();
        c.moveTo(-46, -16); c.bezierCurveTo(-10, -26, 20, -20, 46, -2); c.bezierCurveTo(22, -2, -8, 8, -46, 18); c.closePath();
        c.fillStyle = dogrusal(c, 0, -20, 0, 18, [[0, '#84CC16'], [1, '#4D7C0F']]); c.fill(); cerceve(c, 3.5);
        for (let i = 0; i < 5; i++) {
          const x = -36 + i * 16, y = -18 + i * 3.2 + (i > 2 ? (i - 2) * 2 : 0);
          cokgen(c, [[x - 6, y + 2], [x, y - 12 + i * 1.4], [x + 6, y + 3]]); dc(c, '#F97316', 3);
        }
        for (let i = 0; i < 4; i++) { daire(c, -30 + i * 15, 2 - i * 1.5, 2.5); doldur(c, '#365314'); }
      },
    },
  ],
};

// ------------------------------------------------------------ 5. Korsan gemisi
const korsan = {
  id: 'korsan', ad: 'Korsan gemisi', renk: '#B45309', ses: 'korsan',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#F59E0B', '#FDE68A', 0.42);
    gunes(c, W * 0.5, H * 0.38, H * 0.08, '#FEF3C7');
    c.fillStyle = dogrusal(c, 0, H * 0.38, 0, H * 0.5, [[0, '#0E7490'], [1, '#164E63']]); c.fillRect(0, H * 0.38, W, H * 0.14);
    bulut(c, W * 0.25, H * 0.12, H * 0.05, 'rgba(255,247,237,0.9)'); bulut(c, W * 0.65, H * 0.08, H * 0.04, 'rgba(255,247,237,0.9)');
    // direk ve yelken (sağ)
    const mx = W * 0.85;
    c.fillStyle = '#78350F'; c.fillRect(mx - H * 0.02, 0, H * 0.04, H * 0.55);
    c.beginPath(); c.moveTo(mx - W * 0.12, H * 0.06); c.quadraticCurveTo(mx, H * 0.18, mx + W * 0.12, H * 0.06);
    c.lineTo(mx + W * 0.11, H * 0.4); c.quadraticCurveTo(mx, H * 0.47, mx - W * 0.11, H * 0.4); c.closePath();
    c.fillStyle = dogrusal(c, mx - W * 0.12, 0, mx + W * 0.12, 0, [[0, '#FEF3C7'], [1, '#FDE68A']]); c.fill(); cerceve(c, H * 0.005, '#78350F');
    // kuru kafa bayrağı
    c.fillStyle = '#111827'; c.fillRect(mx + H * 0.02, H * 0.0, H * 0.12, H * 0.07);
    daire(c, mx + H * 0.08, H * 0.03, H * 0.016); doldur(c, '#F9FAFB');
    c.beginPath(); c.moveTo(mx + H * 0.055, H * 0.05); c.lineTo(mx + H * 0.105, H * 0.065); c.moveTo(mx + H * 0.105, H * 0.05); c.lineTo(mx + H * 0.055, H * 0.065); cerceve(c, H * 0.006, '#F9FAFB');
    // korkuluk
    c.fillStyle = '#92400E'; c.fillRect(0, H * 0.5, W, H * 0.035);
    for (let x = H * 0.03; x < W; x += H * 0.09) { c.fillStyle = '#78350F'; c.fillRect(x, H * 0.535, H * 0.025, H * 0.09); }
    c.fillStyle = '#92400E'; c.fillRect(0, H * 0.62, W, H * 0.025);
    // güverte
    c.fillStyle = dogrusal(c, 0, H * 0.64, 0, H, [[0, '#B45309'], [1, '#78350F']]); c.fillRect(0, H * 0.645, W, H * 0.36);
    c.strokeStyle = 'rgba(69,26,3,0.55)'; c.lineWidth = H * 0.004;
    for (let y = H * 0.7; y < H; y += H * 0.06) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const r = tohum(5);
    for (let y = H * 0.645; y < H; y += H * 0.06) for (let i = 0; i < 4; i++) {
      const x = r() * W; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + H * 0.06); c.stroke();
    }
  },
  anim(c, W, H, t) {
    c.fillStyle = 'rgba(254,243,199,0.7)';
    for (let i = 0; i < 8; i++) {
      const x = ((i * 0.13 + t * 0.02) % 1) * W * 0.75, y = H * (0.4 + (i % 4) * 0.025);
      c.fillRect(x, y, W * 0.03 * (0.6 + 0.4 * Math.sin(t * 3 + i)), H * 0.004);
    }
  },
  engeller: [
    {
      ad: 'Gülle', giris: 'uc',
      ciz(c, t) {
        for (let i = 0; i < 3; i++) { daire(c, 30 + i * 9, -26 - i * 7, 7 + i * 2); doldur(c, `rgba(148,163,184,${0.55 - i * 0.15})`); }
        daire(c, 0, 0, 32); c.fillStyle = radyal(c, -10, -10, 2, 36, [[0, '#6B7280'], [1, '#111827']]); c.fill(); cerceve(c, 3.5);
        elips(c, -11, -12, 8, 5, -0.7); doldur(c, 'rgba(255,255,255,0.35)');
        c.beginPath(); c.moveTo(18, -24); c.quadraticCurveTo(26, -34, 24, -40); cerceve(c, 3, '#A16207');
        const k = 4 + Math.sin(t * 25) * 2;
        for (let i = 0; i < 6; i++) { const a = i * TAM / 6 + t * 5; c.beginPath(); c.moveTo(24, -41); c.lineTo(24 + Math.cos(a) * k * 1.6, -41 + Math.sin(a) * k * 1.6); cerceve(c, 2.5, '#FACC15'); }
      },
    },
    {
      ad: 'Fıçı', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(Math.sin(t * 3) * 0.12);
        c.beginPath(); c.moveTo(-26, -38); c.quadraticCurveTo(-38, 0, -26, 38); c.lineTo(26, 38); c.quadraticCurveTo(38, 0, 26, -38); c.closePath();
        c.fillStyle = dogrusal(c, -34, 0, 34, 0, [[0, '#92400E'], [0.5, '#D97706'], [1, '#92400E']]); c.fill(); cerceve(c, 3.5);
        c.beginPath(); for (const x of [-12, 0, 12]) { c.moveTo(x, -38); c.quadraticCurveTo(x * 1.35, 0, x, 38); } cerceve(c, 2, 'rgba(69,26,3,0.6)');
        for (const y of [-22, 22]) { c.beginPath(); c.moveTo(-31, y); c.quadraticCurveTo(0, y + (y < 0 ? -4 : 4), 31, y); cerceve(c, 6, '#475569'); }
      },
    },
    {
      ad: 'Çapa', giris: 'dus',
      ciz(c) {
        c.lineCap = 'round';
        daire(c, 0, -34, 8); cerceve(c, 11); cerceve(c, 6, '#94A3B8');
        c.beginPath(); c.moveTo(0, -26); c.lineTo(0, 36); c.moveTo(-18, -16); c.lineTo(18, -16); cerceve(c, 12); cerceve(c, 7, '#94A3B8');
        c.beginPath(); c.moveTo(-34, 10); c.quadraticCurveTo(-30, 38, 0, 40); c.quadraticCurveTo(30, 38, 34, 10); cerceve(c, 12); cerceve(c, 7, '#94A3B8');
        for (const s of [-1, 1]) { cokgen(c, [[s * 34, 2], [s * 42, 16], [s * 28, 14]]); dc(c, '#94A3B8', 3); }
      },
    },
    {
      ad: 'Sallanan halat', giris: 'dus',
      ciz(c, t) {
        c.rotate(Math.sin(t * 3) * 0.25);
        c.beginPath(); c.moveTo(0, -50); c.lineTo(0, -14); cerceve(c, 9); cerceve(c, 5, '#D6A55A');
        c.beginPath();
        for (let i = 0; i < 60; i++) { const a = i * 0.32, r = 3 + i * 0.5; const x = Math.cos(a) * r, y = 8 + Math.sin(a) * r * 0.85; i ? c.lineTo(x, y) : c.moveTo(x, y); }
        cerceve(c, 9); cerceve(c, 5, '#D6A55A');
      },
    },
  ],
};

// ------------------------------------------------------------ 6. Orman
const orman = {
  id: 'orman', ad: 'Orman', renk: '#16A34A', ses: 'orman',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#BBF7D0', '#4ADE80');
    const r = tohum(21);
    for (let i = 0; i < 14; i++) {
      const x = r() * W, w = H * (0.03 + r() * 0.05);
      c.fillStyle = `rgba(20,83,45,${0.25 + r() * 0.3})`; c.fillRect(x, 0, w, H * 0.7);
    }
    for (let i = 0; i < 40; i++) { daire(c, r() * W, r() * H * 0.35, H * (0.06 + r() * 0.08)); doldur(c, ['#166534', '#15803D', '#14532D', '#22C55E'][(r() * 4) | 0]); }
    for (const x of [0.06, 0.3, 0.62, 0.9]) {
      const w = H * 0.07;
      c.fillStyle = dogrusal(c, W * x - w, 0, W * x + w, 0, [[0, '#451A03'], [0.5, '#78350F'], [1, '#451A03']]);
      c.fillRect(W * x - w / 2, H * 0.1, w, H * 0.6);
    }
    for (let i = 0; i < 22; i++) { daire(c, r() * W, r() * H * 0.18, H * (0.07 + r() * 0.06)); doldur(c, ['#15803D', '#166534', '#16A34A'][(r() * 3) | 0]); }
    c.fillStyle = 'rgba(254,249,195,0.18)';
    for (let i = 0; i < 4; i++) { cokgen(c, [[W * (0.2 + i * 0.2), 0], [W * (0.26 + i * 0.2), 0], [W * (0.12 + i * 0.2), H * 0.7], [W * (0.04 + i * 0.2), H * 0.7]]); c.fill(); }
    c.beginPath(); c.moveTo(0, H * 0.66); c.bezierCurveTo(W * 0.3, H * 0.62, W * 0.7, H * 0.7, W, H * 0.64); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.62, 0, H, [[0, '#65A30D'], [1, '#365314']]); c.fill();
    for (let i = 0; i < 70; i++) {
      const x = r() * W, y = H * (0.68 + r() * 0.3);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - H * 0.008, y - H * 0.03); c.moveTo(x, y); c.lineTo(x + H * 0.008, y - H * 0.028); cerceve(c, H * 0.003, '#3F6212');
    }
    for (const [x, y] of [[0.15, 0.8], [0.47, 0.9], [0.78, 0.82]]) { daire(c, W * x, H * y, H * 0.012); doldur(c, '#F472B6'); daire(c, W * x, H * y, H * 0.005); doldur(c, '#FDE047'); }
  },
  anim(c, W, H, t) {
    for (let i = 0; i < 7; i++) {
      const p = (t * 0.07 + i * 0.143) % 1, x = W * ((i * 0.31) % 1) + Math.sin(t * 1.5 + i) * W * 0.03, y = p * H * 0.9;
      c.save(); c.translate(x, y); c.rotate(t * 2 + i);
      elips(c, 0, 0, H * 0.012, H * 0.006); doldur(c, i % 2 ? '#CA8A04' : '#65A30D'); c.restore();
    }
  },
  engeller: [
    {
      ad: 'Düşen kütük', giris: 'dus',
      ciz(c, t) {
        c.rotate(-0.25 + Math.sin(t * 2) * 0.08);
        yuvarlakDort(c, -40, -18, 72, 36, 6);
        c.fillStyle = dogrusal(c, 0, -18, 0, 18, [[0, '#A16207'], [1, '#713F12']]); c.fill(); cerceve(c, 3.5);
        c.beginPath(); c.moveTo(-30, -8); c.lineTo(-6, -6); c.moveTo(-20, 6); c.lineTo(10, 8); c.moveTo(0, -12); c.lineTo(18, -10); cerceve(c, 2.5, 'rgba(69,26,3,0.7)');
        elips(c, 32, 0, 11, 18); dc(c, '#FCD34D', 3.5);
        elips(c, 32, 0, 6, 10); cerceve(c, 2, '#B45309'); elips(c, 32, 0, 2, 4); doldur(c, '#B45309');
      },
    },
    {
      ad: 'Arı kovanı', giris: 'dus',
      ciz(c, t) {
        c.beginPath(); c.moveTo(0, -50); c.lineTo(0, -36); cerceve(c, 3, '#78350F');
        const bant = [[-16, -36, 32], [-24, -24, 48], [-28, -10, 56], [-26, 4, 52], [-20, 18, 40]];
        bant.forEach(([x, y, w], i) => { yuvarlakDort(c, x, y, w, 15, 7); dc(c, i % 2 ? '#F59E0B' : '#FBBF24', 3); });
        elips(c, 0, 12, 6, 5); doldur(c, '#451A03');
        for (let i = 0; i < 3; i++) {
          const a = t * 4 + i * TAM / 3, x = Math.cos(a) * 40, y = Math.sin(a) * 22 - 4;
          elips(c, x, y - 5, 4, 3); doldur(c, 'rgba(255,255,255,0.8)');
          elips(c, x, y, 6, 4); dc(c, '#FACC15', 2);
          c.beginPath(); c.moveTo(x - 1, y - 4); c.lineTo(x - 1, y + 4); c.moveTo(x + 2.5, y - 3.5); c.lineTo(x + 2.5, y + 3.5); cerceve(c, 2, OUT);
        }
      },
    },
    {
      ad: 'Dikenli çalı', giris: 'belir',
      ciz(c) {
        for (let i = 0; i < 14; i++) {
          const a = i * TAM / 14, x = Math.cos(a) * 34, y = Math.sin(a) * 26 + 4;
          cokgen(c, [[x * 0.8 - 4, y * 0.8], [x * 1.3, y * 1.3], [x * 0.8 + 4, y * 0.8 + 3]]); dc(c, '#365314', 2.5);
        }
        for (const [x, y, r] of [[-18, 6, 18], [14, 8, 20], [0, -10, 20], [-4, 16, 16]]) { daire(c, x, y, r); doldur(c, '#15803D'); }
        for (const [x, y, r] of [[-18, 6, 18], [14, 8, 20], [0, -10, 20]]) { c.beginPath(); c.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9); cerceve(c, 3); }
        for (const [x, y] of [[-12, -4], [10, -2], [4, 14], [-20, 14], [20, 16]]) { daire(c, x, y, 4); dc(c, '#DC2626', 2); }
      },
    },
  ],
};

// ------------------------------------------------------------ 7. Deniz altı
const denizalti = {
  id: 'denizalti', ad: 'Deniz altı', renk: '#06B6D4', ses: 'denizalti',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#22D3EE', '#0C4A6E');
    c.fillStyle = 'rgba(224,242,254,0.12)';
    for (let i = 0; i < 5; i++) { cokgen(c, [[W * (0.1 + i * 0.2), 0], [W * (0.16 + i * 0.2), 0], [W * (0.24 + i * 0.2), H * 0.8], [W * (0.12 + i * 0.2), H * 0.8]]); c.fill(); }
    c.beginPath(); c.moveTo(0, H * 0.8); c.bezierCurveTo(W * 0.3, H * 0.75, W * 0.6, H * 0.84, W, H * 0.78); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.75, 0, H, [[0, '#FDE68A'], [1, '#D97706']]); c.fill();
    for (const [x, s] of [[0.08, 1], [0.94, 0.9]]) {
      elips(c, W * x, H * 0.86, H * 0.1 * s, H * 0.06 * s); doldur(c, '#475569');
    }
    const r = tohum(9);
    for (let i = 0; i < 6; i++) {
      const x = W * (0.03 + r() * 0.94), y = H * 0.85;
      for (let k = 0; k < 4; k++) { daire(c, x + (k - 1.5) * H * 0.022, y - H * (0.04 + (k % 2) * 0.03), H * 0.02); doldur(c, ['#F472B6', '#FB923C', '#F43F5E'][i % 3]); }
    }
  },
  anim(c, W, H, t) {
    for (let i = 0; i < 6; i++) {
      const x = W * (0.05 + i * 0.18), y0 = H * 0.86;
      c.beginPath(); c.moveTo(x, y0);
      for (let k = 1; k <= 6; k++) c.lineTo(x + Math.sin(t * 1.6 + k * 0.7 + i) * H * 0.02 * k / 3, y0 - k * H * 0.045);
      cerceve(c, H * 0.012, i % 2 ? '#15803D' : '#22C55E');
    }
    for (let i = 0; i < 10; i++) {
      const p = (t * 0.1 + i * 0.1) % 1, x = W * ((i * 0.43) % 1) + Math.sin(t * 2 + i) * W * 0.01;
      daire(c, x, H * (0.9 - p * 0.9), H * (0.006 + (i % 3) * 0.004)); cerceve(c, H * 0.003, 'rgba(224,242,254,0.8)');
    }
  },
  engeller: [
    {
      ad: 'Denizanası', giris: 'belir',
      ciz(c, t) {
        c.translate(0, Math.sin(t * 3) * 4);
        for (let i = 0; i < 5; i++) {
          const x = -20 + i * 10; c.beginPath(); c.moveTo(x, 0);
          for (let k = 1; k <= 6; k++) c.lineTo(x + Math.sin(t * 5 + k + i) * 4, k * 7.5);
          cerceve(c, 3, '#E879F9');
        }
        c.beginPath(); c.moveTo(-32, 2); c.bezierCurveTo(-32, -42, 32, -42, 32, 2);
        for (let x = 32; x > -32; x -= 16) c.quadraticCurveTo(x - 8, 11, x - 16, 2);
        c.closePath();
        c.fillStyle = dogrusal(c, 0, -34, 0, 4, [[0, 'rgba(244,114,182,0.95)'], [1, 'rgba(192,38,211,0.85)']]); c.fill(); cerceve(c, 3);
        elips(c, -12, -20, 8, 4, -0.5); doldur(c, 'rgba(255,255,255,0.45)');
        for (const s of [-1, 1]) { daire(c, s * 9, -10, 3); doldur(c, OUT); }
      },
    },
    {
      ad: 'Köpek balığı', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(Math.sin(t * 4) * 0.06);
        c.beginPath(); c.moveTo(-34, -2); c.lineTo(-50, -18); c.lineTo(-46, 0); c.lineTo(-50, 18); c.closePath(); dc(c, '#64748B', 3);
        c.beginPath(); c.moveTo(-36, 0); c.bezierCurveTo(-20, -24, 26, -22, 46, 0); c.bezierCurveTo(26, 18, -20, 18, -36, 0); c.closePath();
        c.fillStyle = dogrusal(c, 0, -18, 0, 14, [[0, '#94A3B8'], [0.55, '#64748B'], [0.56, '#F1F5F9'], [1, '#E2E8F0']]); c.fill(); cerceve(c, 3.5);
        cokgen(c, [[-4, -16], [6, -38], [14, -14]]); dc(c, '#64748B', 3);
        c.beginPath(); c.moveTo(22, 6); c.lineTo(40, 4); cerceve(c, 2.5);
        for (let i = 0; i < 4; i++) { cokgen(c, [[24 + i * 4, 5], [26 + i * 4, 9], [28 + i * 4, 5]]); doldur(c, '#fff'); }
        daire(c, 28, -6, 3.4); doldur(c, OUT);
        for (const x of [12, 16, 20]) { c.beginPath(); c.moveTo(x, -4); c.lineTo(x - 2, 4); cerceve(c, 1.8, '#475569'); }
      },
    },
    {
      ad: 'Kirpi balığı', giris: 'belir',
      ciz(c, t) {
        const s = 1 + Math.sin(t * 4) * 0.05; c.scale(s, s);
        for (let i = 0; i < 18; i++) {
          const a = i * TAM / 18; c.beginPath(); c.moveTo(Math.cos(a) * 28, Math.sin(a) * 28); c.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); cerceve(c, 3, '#A16207');
        }
        daire(c, 0, 0, 32); c.fillStyle = radyal(c, -8, -10, 4, 36, [[0, '#FEF08A'], [1, '#EAB308']]); c.fill(); cerceve(c, 3.5);
        elips(c, 0, 14, 20, 12); doldur(c, '#FEF9C3');
        for (const x of [-11, 11]) { daire(c, x, -8, 8); dc(c, '#fff', 2.5); daire(c, x + 2, -7, 3.5); doldur(c, OUT); }
        elips(c, 0, 10, 5, 4); dc(c, '#FB7185', 2.5);
        for (const s2 of [-1, 1]) { elips(c, s2 * 32, 6, 7, 4, s2 * 0.5); dc(c, '#F59E0B', 2.5); }
      },
    },
  ],
};

// ------------------------------------------------------------ 8. Kış
const kis = {
  id: 'kis', ad: 'Kış', renk: '#60A5FA', ses: 'kis',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#93C5FD', '#EFF6FF', 0.6);
    c.fillStyle = '#DBEAFE';
    c.beginPath(); c.moveTo(0, H * 0.5); c.bezierCurveTo(W * 0.2, H * 0.3, W * 0.35, H * 0.35, W * 0.5, H * 0.48); c.bezierCurveTo(W * 0.65, H * 0.32, W * 0.85, H * 0.3, W, H * 0.45); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    const r = tohum(4);
    for (let i = 0; i < 9; i++) cam(c, r() * W, H * (0.5 + r() * 0.08), H * (0.16 + r() * 0.1), r);
    c.beginPath(); c.moveTo(0, H * 0.62); c.bezierCurveTo(W * 0.3, H * 0.56, W * 0.7, H * 0.66, W, H * 0.6); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.56, 0, H, [[0, '#FFFFFF'], [1, '#E0F2FE']]); c.fill();
    c.strokeStyle = 'rgba(147,197,253,0.6)'; c.lineWidth = H * 0.004;
    for (let i = 0; i < 6; i++) { c.beginPath(); const x = r() * W, y = H * (0.7 + r() * 0.25); c.moveTo(x, y); c.quadraticCurveTo(x + W * 0.05, y - H * 0.01, x + W * 0.1, y); c.stroke(); }
    // kardan adam
    const kx = W * 0.92, ky = H * 0.8;
    daire(c, kx, ky, H * 0.07); dc(c, '#fff', H * 0.004); daire(c, kx, ky - H * 0.1, H * 0.05); dc(c, '#fff', H * 0.004);
    daire(c, kx, ky - H * 0.17, H * 0.035); dc(c, '#fff', H * 0.004);
    cokgen(c, [[kx, ky - H * 0.17], [kx - H * 0.05, ky - H * 0.165], [kx, ky - H * 0.158]]); doldur(c, '#F97316');
    c.fillStyle = '#DC2626'; c.fillRect(kx - H * 0.04, ky - H * 0.145, H * 0.08, H * 0.015);
    for (const s of [-1, 1]) { daire(c, kx + s * H * 0.012, ky - H * 0.18, H * 0.005); doldur(c, OUT); }
  },
  anim(c, W, H, t) {
    c.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 40; i++) {
      const p = (t * (0.05 + (i % 5) * 0.01) + i * 0.0731) % 1;
      const x = ((i * 0.6180339) % 1) * W + Math.sin(t + i) * W * 0.01;
      daire(c, x, p * H, H * (0.003 + (i % 3) * 0.002)); c.fill();
    }
  },
  engeller: [
    {
      ad: 'Kartopu', giris: 'uc',
      ciz(c, t) {
        c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 3; c.lineCap = 'round';
        for (const y of [-14, 0, 14]) { c.beginPath(); c.moveTo(38, y); c.lineTo(50, y); c.stroke(); }
        c.rotate(t * 3);
        c.beginPath();
        for (let i = 0; i <= 10; i++) { const a = i * TAM / 10, r = 32 + (i % 2) * 3; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
        c.closePath(); c.fillStyle = radyal(c, -10, -10, 4, 38, [[0, '#FFFFFF'], [1, '#BFDBFE']]); c.fill(); cerceve(c, 3.5, '#1E3A8A');
        for (const [x, y] of [[8, 10], [-12, 12], [12, -14]]) { daire(c, x, y, 3); doldur(c, 'rgba(147,197,253,0.7)'); }
      },
    },
    {
      ad: 'Buz sarkıtı', giris: 'dus',
      ciz(c) {
        yuvarlakDort(c, -42, -44, 84, 14, 6); dc(c, '#F8FAFC', 3);
        for (const [x, w, h] of [[-26, 16, 70], [-4, 20, 88], [20, 14, 62]]) {
          cokgen(c, [[x - w / 2, -32], [x + w / 2, -32], [x, -32 + h]]);
          c.fillStyle = dogrusal(c, x - w / 2, 0, x + w / 2, 0, [[0, '#BAE6FD'], [0.5, '#F0F9FF'], [1, '#7DD3FC']]); c.fill(); cerceve(c, 3, '#0369A1');
        }
      },
    },
    {
      ad: 'Kızak', giris: 'yuvarlan',
      ciz(c) {
        c.beginPath(); c.moveTo(-44, 22); c.lineTo(34, 22); c.quadraticCurveTo(48, 22, 46, 8); cerceve(c, 9); cerceve(c, 5, '#94A3B8');
        for (const x of [-26, 20]) { c.fillStyle = '#475569'; c.fillRect(x - 2, 4, 5, 18); }
        yuvarlakDort(c, -40, -12, 76, 18, 5); c.fillStyle = dogrusal(c, 0, -12, 0, 6, [[0, '#F87171'], [1, '#B91C1C']]); c.fill(); cerceve(c, 3.5);
        c.beginPath(); for (const x of [-22, -4, 14]) { c.moveTo(x, -10); c.lineTo(x, 4); } cerceve(c, 2, 'rgba(127,29,29,0.6)');
      },
    },
  ],
};

// ------------------------------------------------------------ 9. Çiftlik
const ciftlik = {
  id: 'ciftlik', ad: 'Çiftlik', renk: '#DC2626', ses: 'ciftlik',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#7DD3FC', '#E0F2FE', 0.5);
    gunes(c, W * 0.85, H * 0.15, H * 0.06);
    bulut(c, W * 0.3, H * 0.12, H * 0.05); bulut(c, W * 0.6, H * 0.2, H * 0.04);
    c.fillStyle = '#86EFAC';
    c.beginPath(); c.moveTo(0, H * 0.5); c.bezierCurveTo(W * 0.25, H * 0.38, W * 0.5, H * 0.46, W * 0.7, H * 0.42); c.bezierCurveTo(W * 0.85, H * 0.4, W * 0.95, H * 0.44, W, H * 0.46); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    // ahır
    const ax = W * 0.03, aw = W * 0.18, ay = H * 0.3, ah = H * 0.3;
    cokgen(c, [[ax - H * 0.01, ay + ah * 0.35], [ax + aw / 2, ay], [ax + aw + H * 0.01, ay + ah * 0.35]]); dc(c, '#7F1D1D', H * 0.005);
    c.fillStyle = '#DC2626'; c.fillRect(ax, ay + ah * 0.33, aw, ah * 0.67); c.strokeStyle = OUT; c.lineWidth = H * 0.005; c.strokeRect(ax, ay + ah * 0.33, aw, ah * 0.67);
    c.fillStyle = '#FFF7ED'; c.fillRect(ax + aw * 0.3, ay + ah * 0.55, aw * 0.4, ah * 0.45);
    c.beginPath(); c.moveTo(ax + aw * 0.3, ay + ah * 0.55); c.lineTo(ax + aw * 0.7, ay + ah); c.moveTo(ax + aw * 0.7, ay + ah * 0.55); c.lineTo(ax + aw * 0.3, ay + ah); cerceve(c, H * 0.006, '#DC2626');
    c.fillStyle = '#FFF7ED'; c.fillRect(ax + aw * 0.4, ay + ah * 0.38, aw * 0.2, ah * 0.1);
    // tarla
    c.beginPath(); c.moveTo(0, H * 0.62); c.bezierCurveTo(W * 0.3, H * 0.58, W * 0.7, H * 0.66, W, H * 0.6); c.lineTo(W, H); c.lineTo(0, H); c.closePath();
    c.fillStyle = dogrusal(c, 0, H * 0.58, 0, H, [[0, '#4ADE80'], [1, '#15803D']]); c.fill();
    // çit
    c.fillStyle = '#FEF3C7';
    for (let x = W * 0.25; x < W; x += H * 0.1) { c.fillRect(x, H * 0.5, H * 0.022, H * 0.12); }
    c.fillRect(W * 0.25, H * 0.53, W * 0.75, H * 0.016); c.fillRect(W * 0.25, H * 0.58, W * 0.75, H * 0.016);
    // saman balyaları (sağ)
    for (const [x, y] of [[0.88, 0.8], [0.95, 0.83]]) { daire(c, W * x, H * y, H * 0.06); dc(c, '#FACC15', H * 0.004); daire(c, W * x, H * y, H * 0.03); cerceve(c, H * 0.003, '#CA8A04'); }
  },
  anim(c, W, H, t) {
    // yel değirmeni
    const x = W * 0.5, y = H * 0.32;
    c.fillStyle = '#E5E7EB'; cokgen(c, [[x - H * 0.025, y], [x + H * 0.025, y], [x + H * 0.04, H * 0.47], [x - H * 0.04, H * 0.47]]); c.fill();
    for (let i = 0; i < 4; i++) {
      const a = t * 1.2 + i * Math.PI / 2;
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#F8FAFC'; c.fillRect(-H * 0.012, -H * 0.12, H * 0.024, H * 0.11); c.restore();
    }
    daire(c, x, y, H * 0.012); doldur(c, '#64748B');
  },
  engeller: [
    {
      ad: 'Kızgın horoz', giris: 'belir',
      ciz(c, t) {
        c.translate(0, -Math.abs(Math.sin(t * 6)) * 6);
        for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-22, -4, 16 + i * 6, Math.PI * 0.85, Math.PI * 1.45); cerceve(c, 6, ['#16A34A', '#2563EB', '#0F766E'][i]); }
        c.beginPath(); c.moveTo(-6, 34); c.lineTo(-8, 44); c.moveTo(8, 34); c.lineTo(10, 44); cerceve(c, 4, '#F59E0B');
        elips(c, 0, 14, 24, 22); c.fillStyle = dogrusal(c, 0, -8, 0, 36, [[0, '#FB923C'], [1, '#B45309']]); c.fill(); cerceve(c, 3.5);
        daire(c, 14, -14, 14); dc(c, '#FFF7ED', 3.5);
        c.beginPath(); c.moveTo(6, -26); c.arc(10, -30, 5, Math.PI, 0); c.arc(18, -30, 5, Math.PI, 0); c.arc(25, -27, 4, Math.PI, 0.4); c.lineTo(20, -24); c.closePath(); dc(c, '#DC2626', 3);
        cokgen(c, [[26, -14], [38, -10], [26, -6]]); dc(c, '#F59E0B', 2.5);
        elips(c, 26, 0, 4, 6); dc(c, '#DC2626', 2.5);
        daire(c, 17, -16, 3); doldur(c, OUT);
        c.beginPath(); c.moveTo(11, -24); c.lineTo(22, -19); cerceve(c, 3);
      },
    },
    {
      ad: 'Saman balyası', giris: 'yuvarlan',
      ciz(c, t) {
        c.rotate(t * 3);
        daire(c, 0, 0, 36); c.fillStyle = radyal(c, 0, 0, 4, 36, [[0, '#FDE047'], [1, '#EAB308']]); c.fill(); cerceve(c, 3.5);
        for (let r = 8; r < 34; r += 7) { c.beginPath(); c.arc(0, 0, r, r * 0.1, TAM - 0.6); cerceve(c, 2, '#A16207'); }
      },
    },
    {
      ad: 'Çamur', giris: 'belir',
      ciz(c, t) {
        c.beginPath();
        for (let i = 0; i <= 10; i++) {
          const a = i * TAM / 10, r = 32 + Math.sin(i * 2.7) * 7;
          i ? c.quadraticCurveTo(Math.cos(a - 0.3) * (r + 9) * 1.2, Math.sin(a - 0.3) * (r + 9) * 0.75, Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.75) : c.moveTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 0.75);
        }
        c.closePath(); c.fillStyle = radyal(c, -6, -4, 4, 46, [[0, '#92400E'], [1, '#451A03']]); c.fill(); cerceve(c, 3.5);
        for (let i = 0; i < 3; i++) { const p = (t * 0.8 + i / 3) % 1; daire(c, -14 + i * 14, 2 - i * 4, 3 + p * 4); cerceve(c, 2, `rgba(254,215,170,${1 - p})`); }
        for (const [x, y, r] of [[-30, -22, 4], [36, -16, 3], [26, 22, 3.5]]) { daire(c, x, y, r); doldur(c, '#78350F'); }
      },
    },
  ],
};

// ------------------------------------------------------------ 10. Şantiye
const santiye = {
  id: 'santiye', ad: 'Şantiye', renk: '#EAB308', ses: 'santiye',
  arka(c, W, H) {
    gokyuzu(c, W, H, '#BAE6FD', '#F1F5F9', 0.6);
    // yarım bina iskeleti
    c.fillStyle = '#CBD5E1'; c.fillRect(W * 0.08, H * 0.12, W * 0.3, H * 0.5);
    c.strokeStyle = '#64748B'; c.lineWidth = H * 0.006;
    for (let x = W * 0.08; x <= W * 0.38 + 1; x += W * 0.06) { c.beginPath(); c.moveTo(x, H * 0.12); c.lineTo(x, H * 0.62); c.stroke(); }
    for (let y = H * 0.12; y <= H * 0.62 + 1; y += H * 0.1) { c.beginPath(); c.moveTo(W * 0.08, y); c.lineTo(W * 0.38, y); c.stroke(); }
    c.fillStyle = 'rgba(59,130,246,0.35)';
    for (let i = 0; i < 4; i++) c.fillRect(W * (0.09 + i * 0.06), H * 0.43, W * 0.04, H * 0.07);
    // vinç
    const vx = W * 0.72;
    c.strokeStyle = '#CA8A04'; c.lineWidth = H * 0.008;
    c.strokeRect(vx - H * 0.025, H * 0.08, H * 0.05, H * 0.55);
    for (let y = H * 0.08; y < H * 0.62; y += H * 0.05) { c.beginPath(); c.moveTo(vx - H * 0.025, y); c.lineTo(vx + H * 0.025, y + H * 0.05); c.stroke(); }
    c.fillStyle = '#EAB308'; c.fillRect(vx - W * 0.3, H * 0.07, W * 0.4, H * 0.035);
    c.fillStyle = '#334155'; c.fillRect(vx + W * 0.06, H * 0.105, H * 0.06, H * 0.05);
    c.fillStyle = '#FACC15'; c.fillRect(vx - H * 0.035, H * 0.1, H * 0.07, H * 0.06);
    // zemin
    c.fillStyle = dogrusal(c, 0, H * 0.62, 0, H, [[0, '#A16207'], [1, '#713F12']]); c.fillRect(0, H * 0.62, W, H * 0.38);
    const r = tohum(17);
    for (let i = 0; i < 40; i++) { elips(c, r() * W, H * (0.66 + r() * 0.32), H * 0.008, H * 0.004); doldur(c, 'rgba(69,26,3,0.5)'); }
    // kum yığını
    c.beginPath(); c.moveTo(W * 0.42, H * 0.66); c.quadraticCurveTo(W * 0.5, H * 0.5, W * 0.58, H * 0.66); c.closePath(); doldur(c, '#D6A55A');
    // şerit bariyer (altta)
    const by = H * 0.93;
    c.fillStyle = '#111827'; c.fillRect(0, by, W, H * 0.04);
    c.save(); c.beginPath(); c.rect(0, by, W, H * 0.04); c.clip(); c.fillStyle = '#FACC15';
    for (let x = -H * 0.04; x < W; x += H * 0.08) { cokgen(c, [[x, by + H * 0.04], [x + H * 0.04, by + H * 0.04], [x + H * 0.08, by], [x + H * 0.04, by]]); c.fill(); }
    c.restore();
  },
  anim(c, W, H, t) {
    const x = W * 0.48 + Math.sin(t * 0.8) * W * 0.03, y0 = H * 0.105;
    c.beginPath(); c.moveTo(x, y0); c.lineTo(x, H * 0.3); cerceve(c, H * 0.004, '#334155');
    c.fillStyle = '#F59E0B'; c.fillRect(x - H * 0.02, H * 0.3, H * 0.04, H * 0.03);
  },
  engeller: [
    {
      ad: 'Vinç kancası', giris: 'dus',
      ciz(c, t) {
        c.rotate(Math.sin(t * 2.5) * 0.15);
        c.beginPath(); c.moveTo(-4, -50); c.lineTo(-4, -26); c.moveTo(4, -50); c.lineTo(4, -26); cerceve(c, 3, '#334155');
        yuvarlakDort(c, -16, -28, 32, 22, 4); c.fillStyle = dogrusal(c, 0, -28, 0, -6, [[0, '#FACC15'], [1, '#CA8A04']]); c.fill(); cerceve(c, 3.5);
        c.fillStyle = OUT; for (let i = 0; i < 3; i++) c.fillRect(-12 + i * 9, -24, 5, 14);
        c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 14); c.arc(-12, 14, 12, 0, Math.PI * 0.95); cerceve(c, 11); cerceve(c, 6, '#94A3B8');
        cokgen(c, [[-24, 14], [-28, 4], [-20, 10]]); dc(c, '#94A3B8', 2.5);
      },
    },
    {
      ad: 'Tuğla', giris: 'dus',
      ciz(c, t) {
        c.rotate(Math.sin(t * 2) * 0.1);
        const tug = [[-38, 8], [0, 8], [-19, -12], [19, -12], [-38, -32], [0, -32]];
        for (const [x, y] of tug) {
          yuvarlakDort(c, x, y, 36, 18, 2); c.fillStyle = dogrusal(c, 0, y, 0, y + 18, [[0, '#F87171'], [1, '#B91C1C']]); c.fill(); cerceve(c, 3);
          daire(c, x + 10, y + 9, 2.3); doldur(c, '#7F1D1D'); daire(c, x + 26, y + 9, 2.3); doldur(c, '#7F1D1D');
        }
      },
    },
    {
      ad: 'El arabası', giris: 'yuvarlan',
      ciz(c, t) {
        c.beginPath(); c.moveTo(10, -2); c.lineTo(46, -22); cerceve(c, 6); cerceve(c, 3, '#475569');
        c.beginPath(); c.moveTo(-14, 6); c.lineTo(-10, 30); c.moveTo(14, 6); c.lineTo(10, 30); cerceve(c, 5); cerceve(c, 2.5, '#475569');
        cokgen(c, [[-44, -24], [26, -24], [16, 6], [-30, 8]]); c.fillStyle = dogrusal(c, 0, -24, 0, 8, [[0, '#22C55E'], [1, '#15803D']]); c.fill(); cerceve(c, 3.5);
        c.beginPath(); c.moveTo(-44, -24); c.quadraticCurveTo(-10, -36, 26, -24); doldur(c, '#A8A29E'); cerceve(c, 3);
        c.save(); c.translate(-34, 26); c.rotate(t * 5);
        daire(c, 0, 0, 12); dc(c, '#1F2937', 3.5); daire(c, 0, 0, 4); doldur(c, '#9CA3AF');
        c.beginPath(); c.moveTo(-8, 0); c.lineTo(8, 0); c.moveTo(0, -8); c.lineTo(0, 8); cerceve(c, 2, '#6B7280'); c.restore();
      },
    },
  ],
};

// ------------------------------------------------------------ 11. Oyuncak odası
const oyuncak = {
  id: 'oyuncak', ad: 'Oyuncak odası', renk: '#F472B6', ses: 'oyuncak',
  arka(c, W, H) {
    // duvar
    c.fillStyle = dogrusal(c, 0, 0, 0, H * 0.7, [[0, '#F5D0FE'], [1, '#FBCFE8']]); c.fillRect(0, 0, W, H * 0.7);
    // duvar kâğıdı: küçük noktalar ve yıldızlar
    const r = tohum(23);
    for (let y = H * 0.05, sira = 0; y < H * 0.66; y += H * 0.085, sira++) {
      for (let x = (sira % 2) * W * 0.035; x < W; x += W * 0.07) {
        if (r() < 0.5) { daire(c, x, y, H * 0.007); doldur(c, 'rgba(255,255,255,0.7)'); }
        else {
          c.save(); c.translate(x, y); c.beginPath();
          for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 0.006 : 0.014) * H; i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
          c.closePath(); doldur(c, 'rgba(255,255,255,0.55)'); c.restore();
        }
      }
    }
    // pencere
    const px = W * 0.6, py = H * 0.1, pw = W * 0.24, ph = H * 0.36;
    c.fillStyle = dogrusal(c, 0, py, 0, py + ph, [[0, '#7DD3FC'], [1, '#E0F2FE']]); c.fillRect(px, py, pw, ph);
    bulut(c, px + pw * 0.32, py + ph * 0.32, H * 0.035);
    gunes(c, px + pw * 0.8, py + ph * 0.2, H * 0.025);
    c.strokeStyle = '#FFFFFF'; c.lineWidth = H * 0.014; c.strokeRect(px, py, pw, ph);
    c.beginPath(); c.moveTo(px + pw / 2, py); c.lineTo(px + pw / 2, py + ph); c.moveTo(px, py + ph / 2); c.lineTo(px + pw, py + ph / 2); c.lineWidth = H * 0.009; c.stroke();
    c.fillStyle = '#FFFFFF'; c.fillRect(px - W * 0.01, py + ph, pw + W * 0.02, H * 0.018);
    // perdeler
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? px - W * 0.035 : px + pw + W * 0.035;
      c.beginPath(); c.moveTo(x0, py - H * 0.04); c.lineTo(x0 - s * W * 0.06, py - H * 0.04);
      for (let i = 0; i <= 6; i++) c.lineTo(x0 - s * (W * 0.05 + Math.sin(i * 1.4) * W * 0.008), py - H * 0.04 + i * H * 0.075);
      c.lineTo(x0, py + H * 0.41); c.closePath();
      dc(c, '#99F6E4', H * 0.004);
    }
    c.fillStyle = '#A78BFA'; c.fillRect(px - W * 0.06, py - H * 0.055, pw + W * 0.12, H * 0.016);
    // raf
    const rx = W * 0.07, ry = H * 0.34, rw = W * 0.3;
    c.fillStyle = '#FDE68A'; c.fillRect(rx, ry, rw, H * 0.022);
    c.fillStyle = '#D97706'; c.fillRect(rx, ry + H * 0.022, rw, H * 0.006);
    for (const x of [rx + rw * 0.12, rx + rw * 0.88]) { cokgen(c, [[x - H * 0.01, ry + H * 0.028], [x + H * 0.01, ry + H * 0.028], [x - H * 0.01, ry + H * 0.07]]); doldur(c, '#D97706'); }
    const kitap = ['#F87171', '#60A5FA', '#34D399', '#FBBF24', '#A78BFA'];
    for (let i = 0; i < 5; i++) { const h = H * (0.09 + (i % 3) * 0.015); c.fillStyle = kitap[i]; c.fillRect(rx + rw * 0.06 + i * W * 0.016, ry - h, W * 0.013, h); }
    yuvarlakDort(c, rx + rw * 0.45, ry - H * 0.07, W * 0.06, H * 0.07, H * 0.008); dc(c, '#93C5FD', H * 0.004);
    daire(c, rx + rw * 0.45 + W * 0.03, ry - H * 0.035, H * 0.016); doldur(c, '#FDE68A');
    // saksı ve bitki
    const sx = rx + rw * 0.8;
    cokgen(c, [[sx - H * 0.025, ry - H * 0.05], [sx + H * 0.025, ry - H * 0.05], [sx + H * 0.018, ry], [sx - H * 0.018, ry]]); dc(c, '#FB923C', H * 0.004);
    for (const a of [-0.6, 0, 0.6]) { elips(c, sx + Math.sin(a) * H * 0.03, ry - H * 0.08, H * 0.012, H * 0.03, a); doldur(c, '#22C55E'); }
    // süpürgelik ve zemin
    c.fillStyle = '#FFFFFF'; c.fillRect(0, H * 0.68, W, H * 0.025);
    c.fillStyle = dogrusal(c, 0, H * 0.705, 0, H, [[0, '#F7D2A6'], [1, '#E0A872']]); c.fillRect(0, H * 0.705, W, H * 0.3);
    c.strokeStyle = 'rgba(146,64,14,0.22)'; c.lineWidth = H * 0.003;
    for (let i = 1; i < 6; i++) { const y = H * 0.705 + i * H * 0.06; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    for (let i = 0; i < 14; i++) { const y = H * 0.705 + (i % 5) * H * 0.06, x = r() * W; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + H * 0.06); c.stroke(); }
    // halı (iç içe halkalar)
    const hk = ['#C4B5FD', '#FBCFE8', '#A5F3FC', '#FDE68A', '#F9A8D4'];
    hk.forEach((k, i) => { elips(c, W * 0.47, H * 0.87, W * (0.3 - i * 0.05), H * (0.1 - i * 0.017)); doldur(c, k); });
    // oyuncak sandığı (sağ altta)
    const bx = W * 0.86, by = H * 0.66;
    yuvarlakDort(c, bx, by, W * 0.12, H * 0.16, H * 0.012); dc(c, '#60A5FA', H * 0.005);
    yuvarlakDort(c, bx - W * 0.005, by - H * 0.03, W * 0.13, H * 0.04, H * 0.01); dc(c, '#3B82F6', H * 0.005);
    daire(c, bx + W * 0.06, by + H * 0.07, H * 0.022); doldur(c, '#FDE68A');
  },
  anim(c, W, H, t) {
    // tavandan sarkan küçük yıldızlı süs
    const x0 = W * 0.47, a = Math.sin(t * 0.9) * 0.12;
    c.save(); c.translate(x0, 0); c.rotate(a);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, H * 0.1); cerceve(c, H * 0.003, '#A78BFA');
    c.beginPath(); c.moveTo(-W * 0.06, H * 0.1); c.lineTo(W * 0.06, H * 0.1); cerceve(c, H * 0.004, '#A78BFA');
    [['#FBBF24', -0.06, 0.07], ['#F472B6', 0, 0.1], ['#38BDF8', 0.06, 0.06]].forEach(([k, dx, uz], i) => {
      const x = W * dx, y = H * (0.1 + uz);
      c.beginPath(); c.moveTo(x, H * 0.1); c.lineTo(x, y - H * 0.02); cerceve(c, H * 0.002, '#A78BFA');
      c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.6 + i) * 0.4); c.beginPath();
      for (let j = 0; j < 10; j++) { const b = -Math.PI / 2 + j * Math.PI / 5, rr = (j % 2 ? 0.01 : 0.024) * H; j ? c.lineTo(Math.cos(b) * rr, Math.sin(b) * rr) : c.moveTo(Math.cos(b) * rr, Math.sin(b) * rr); }
      c.closePath(); dc(c, k, H * 0.003); c.restore();
    });
    c.restore();
  },
  engeller: [
    {
      ad: 'Blok kule', giris: 'dus',
      ciz(c, t) {
        c.rotate(Math.sin(t * 2.2) * 0.06);
        const bloklar = [[-30, 14, '#F87171'], [2, 14, '#60A5FA'], [-16, -14, '#FBBF24'], [-10, -42, '#34D399']];
        for (const [x, y, k] of bloklar) {
          yuvarlakDort(c, x, y, 30, 28, 4); doldur(c, k);
          c.fillStyle = dogrusal(c, 0, y, 0, y + 28, [[0, 'rgba(255,255,255,0.15)'], [1, 'rgba(0,0,0,0.15)']]); c.fill(); cerceve(c, 3.5);
          yuvarlakDort(c, x + 6, y + 6, 18, 16, 3); doldur(c, 'rgba(255,255,255,0.35)');
        }
      },
    },
    {
      ad: 'Oyuncak tren', giris: 'yuvarlan',
      ciz(c, t) {
        // vagon + lokomotif, yüzü yok, sade
        yuvarlakDort(c, -48, -6, 34, 24, 4); dc(c, '#FBBF24');
        yuvarlakDort(c, -10, -12, 26, 30, 4); dc(c, '#EF4444');
        yuvarlakDort(c, -7, -30, 20, 18, 3); dc(c, '#3B82F6');
        yuvarlakDort(c, -4, -27, 14, 10, 2); doldur(c, '#E0F2FE');
        yuvarlakDort(c, 14, -2, 30, 20, 9); dc(c, '#22C55E');
        c.fillStyle = OUT; c.fillRect(28, -18, 9, 16); cerceve(c, 2);
        yuvarlakDort(c, 26, -22, 13, 6, 2); dc(c, '#475569', 2.5);
        cokgen(c, [[44, 18], [50, 18], [44, 8]]); dc(c, '#FBBF24', 2.5);
        c.beginPath(); c.moveTo(-14, 10); c.lineTo(-10, 10); cerceve(c, 4);
        const duman = (t * 1.5) % 1;
        daire(c, 33 - duman * 10, -30 - duman * 16, 4 + duman * 5); doldur(c, `rgba(255,255,255,${0.8 - duman * 0.6})`);
        for (const x of [-40, -22, -1, 22, 38]) {
          c.save(); c.translate(x, 20); c.rotate(t * 6);
          daire(c, 0, 0, 7.5); dc(c, '#1F2937', 3); c.beginPath(); c.moveTo(-5, 0); c.lineTo(5, 0); cerceve(c, 2, '#F8FAFC');
          c.restore();
        }
      },
    },
    {
      ad: 'Topaç', giris: 'belir',
      ciz(c, t) {
        c.rotate(Math.sin(t * 5) * 0.12);
        c.beginPath(); c.moveTo(0, -46); c.lineTo(0, -30); cerceve(c, 7); cerceve(c, 4, '#A78BFA');
        c.beginPath(); c.moveTo(-40, -8); c.quadraticCurveTo(0, -48, 40, -8); c.lineTo(3, 42); c.lineTo(-3, 42); c.closePath();
        c.save(); c.clip();
        const renkler = ['#F472B6', '#FDE68A', '#38BDF8', '#A3E635'];
        const kay = (t * 60) % 20;
        for (let i = -3; i < 6; i++) { c.fillStyle = renkler[(i + 8) % 4]; c.fillRect(-50 + i * 20 + kay, -50, 20, 100); }
        c.restore();
        c.beginPath(); c.moveTo(-40, -8); c.quadraticCurveTo(0, -48, 40, -8); c.lineTo(3, 42); c.lineTo(-3, 42); c.closePath(); cerceve(c, 3.5);
        c.beginPath(); c.moveTo(-40, -8); c.quadraticCurveTo(0, 4, 40, -8); cerceve(c, 3);
      },
    },
    {
      ad: 'Zıp zıp top', giris: 'dus',
      ciz(c, t) {
        const z = Math.abs(Math.sin(t * 4)), sx = 1 + (1 - z) * 0.08, sy = 1 - (1 - z) * 0.08;
        c.scale(sx, sy);
        daire(c, 0, 0, 40); c.fillStyle = '#F87171'; c.fill();
        c.save(); c.clip();
        c.fillStyle = '#FDE68A'; c.fillRect(-50, -12, 100, 24);
        c.fillStyle = '#60A5FA'; daire(c, 0, 0, 12); c.fill();
        c.restore();
        daire(c, 0, 0, 40); cerceve(c, 3.5);
        elips(c, -14, -20, 10, 6, -0.6); doldur(c, 'rgba(255,255,255,0.6)');
      },
    },
  ],
};

// ------------------------------------------------------------ 12. Lunapark
const lunapark = {
  id: 'lunapark', ad: 'Lunapark', renk: '#A855F7', ses: 'lunapark',
  arka(c, W, H) {
    // akşam gökyüzü
    c.fillStyle = dogrusal(c, 0, 0, 0, H * 0.7, [[0, '#1E1B4B'], [0.55, '#6D28D9'], [1, '#FB923C']]); c.fillRect(0, 0, W, H);
    const r = tohum(31);
    for (let i = 0; i < 40; i++) { daire(c, r() * W, r() * H * 0.35, H * (0.002 + r() * 0.003)); doldur(c, 'rgba(255,255,255,0.8)'); }
    // dönme dolap (siluet)
    const dx = W * 0.7, dy = H * 0.38, R = H * 0.28;
    c.strokeStyle = '#2E1065'; c.lineWidth = H * 0.012; c.lineCap = 'round';
    c.beginPath(); c.moveTo(dx - R * 0.55, H * 0.7); c.lineTo(dx, dy); c.lineTo(dx + R * 0.55, H * 0.7); c.stroke();
    c.lineWidth = H * 0.008; daire(c, dx, dy, R); c.stroke(); daire(c, dx, dy, R * 0.82); c.lineWidth = H * 0.004; c.stroke();
    for (let i = 0; i < 12; i++) { const a = i * TAM / 12; c.beginPath(); c.moveTo(dx, dy); c.lineTo(dx + Math.cos(a) * R, dy + Math.sin(a) * R); c.lineWidth = H * 0.003; c.stroke(); }
    daire(c, dx, dy, H * 0.02); doldur(c, '#FDE68A');
    const kab = ['#F472B6', '#38BDF8', '#FBBF24', '#34D399'];
    for (let i = 0; i < 12; i++) {
      const a = i * TAM / 12 + 0.13, x = dx + Math.cos(a) * R, y = dy + Math.sin(a) * R;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + H * 0.02); c.strokeStyle = '#2E1065'; c.lineWidth = H * 0.003; c.stroke();
      yuvarlakDort(c, x - H * 0.022, y + H * 0.018, H * 0.044, H * 0.032, H * 0.008); doldur(c, kab[i % 4]);
      daire(c, x, y, H * 0.006); doldur(c, '#FEF9C3');
    }
    // zemin
    c.fillStyle = dogrusal(c, 0, H * 0.68, 0, H, [[0, '#3B2B5E'], [1, '#1E1533']]); c.fillRect(0, H * 0.68, W, H * 0.32);
    for (let i = 0; i < 18; i++) { elips(c, r() * W, H * (0.74 + r() * 0.24), W * 0.03, H * 0.006); doldur(c, 'rgba(251,191,36,0.12)'); }
    // çadırlar
    const cadir = (x, w, h, k1, k2) => {
      const y = H * 0.7;
      c.fillStyle = k1; c.fillRect(x - w / 2, y - h * 0.55, w, h * 0.55);
      c.save(); c.beginPath(); c.rect(x - w / 2, y - h * 0.55, w, h * 0.55); c.clip(); c.fillStyle = k2;
      for (let i = 0; i < 8; i += 2) c.fillRect(x - w / 2 + i * w / 8, y - h * 0.55, w / 8, h * 0.55);
      c.restore();
      c.fillStyle = 'rgba(30,21,51,0.75)'; c.beginPath(); c.moveTo(x - w * 0.12, y); c.lineTo(x, y - h * 0.4); c.lineTo(x + w * 0.12, y); c.fill();
      c.beginPath(); c.moveTo(x - w * 0.58, y - h * 0.5); c.quadraticCurveTo(x - w * 0.2, y - h * 0.75, x, y - h); c.quadraticCurveTo(x + w * 0.2, y - h * 0.75, x + w * 0.58, y - h * 0.5); c.closePath();
      c.fillStyle = k2; c.fill();
      c.save(); c.clip(); c.fillStyle = k1;
      for (let i = -4; i <= 4; i += 2) { c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + i * w * 0.08, y - h * 0.45); c.lineTo(x + (i + 1) * w * 0.08, y - h * 0.45); c.fill(); }
      c.restore();
      c.beginPath(); c.moveTo(x, y - h); c.lineTo(x, y - h * 1.18); c.strokeStyle = '#F8FAFC'; c.lineWidth = H * 0.004; c.stroke();
      cokgen(c, [[x, y - h * 1.18], [x + w * 0.12, y - h * 1.13], [x, y - h * 1.08]]); doldur(c, '#FDE047');
    };
    cadir(W * 0.16, W * 0.2, H * 0.32, '#EF4444', '#FFF1F2');
    cadir(W * 0.42, W * 0.15, H * 0.24, '#2563EB', '#FDE68A');
    cadir(W * 0.93, W * 0.13, H * 0.22, '#16A34A', '#F0FDF4');
  },
  anim(c, W, H, t) {
    // üstte asılı ampuller ve flamalar
    const ip = (x) => H * 0.05 + Math.sin(Math.PI * x / W) * H * 0.07;
    c.beginPath(); for (let x = 0; x <= W; x += W / 40) { x ? c.lineTo(x, ip(x)) : c.moveTo(x, ip(x)); }
    c.strokeStyle = '#111827'; c.lineWidth = H * 0.003; c.stroke();
    const renk = ['#FDE047', '#F472B6', '#38BDF8', '#4ADE80'];
    for (let i = 0; i < 24; i++) {
      const x = (i + 0.5) * W / 24, y = ip(x) + H * 0.012;
      const yan = (Math.floor(t * 3) + i) % 3 !== 0;
      if (i % 2) {
        cokgen(c, [[x - W * 0.012, ip(x - W * 0.012)], [x + W * 0.012, ip(x + W * 0.012)], [x, y + H * 0.035]]); doldur(c, renk[(i >> 1) % 4]);
      } else {
        if (yan) { daire(c, x, y, H * 0.022); doldur(c, 'rgba(253,224,71,0.25)'); }
        daire(c, x, y, H * 0.009); doldur(c, yan ? '#FEF9C3' : '#A16207');
      }
    }
  },
  engeller: [
    {
      ad: 'Çarpışan araba', giris: 'yuvarlan',
      ciz(c, t) {
        c.beginPath(); c.moveTo(18, -14); c.lineTo(26, -48); cerceve(c, 4, '#94A3B8');
        if (Math.sin(t * 20) > 0) { daire(c, 26, -48, 4); doldur(c, '#FDE047'); }
        yuvarlakDort(c, -46, 0, 92, 22, 11); dc(c, '#1F2937');
        c.beginPath(); c.moveTo(-40, 4); c.quadraticCurveTo(-36, -26, -8, -26); c.lineTo(22, -26); c.quadraticCurveTo(40, -24, 40, 4); c.closePath();
        c.fillStyle = dogrusal(c, 0, -26, 0, 4, [[0, '#2DD4BF'], [1, '#0F766E']]); c.fill(); cerceve(c, 3.5);
        yuvarlakDort(c, -18, -20, 26, 16, 5); dc(c, '#F1F5F9', 3);
        daire(c, -30, -4, 5); doldur(c, '#FDE68A');
      },
    },
    {
      ad: 'Balon demeti', giris: 'uc',
      ciz(c, t) {
        const balon = [[-20, -20, '#F87171'], [16, -26, '#60A5FA'], [-2, -40, '#FBBF24'], [24, 4, '#A78BFA']];
        c.beginPath();
        for (const [x, y] of balon) { c.moveTo(x + Math.sin(t * 2 + x) * 2, y + 16); c.quadraticCurveTo(x * 0.3, 26, 0, 44); }
        cerceve(c, 2.2, '#475569');
        balon.forEach(([x, y, k], i) => {
          const bx = x + Math.sin(t * 2 + i) * 2.5;
          elips(c, bx, y, 15, 18); dc(c, k, 3);
          cokgen(c, [[bx - 3, y + 19], [bx + 3, y + 19], [bx, y + 15]]); dc(c, k, 2);
          elips(c, bx - 5, y - 7, 3.5, 6, -0.5); doldur(c, 'rgba(255,255,255,0.6)');
        });
      },
    },
    {
      ad: 'Pamuk şeker', giris: 'belir',
      ciz(c, t) {
        c.rotate(Math.sin(t * 3) * 0.08);
        c.beginPath(); c.moveTo(0, 10); c.lineTo(0, 48); cerceve(c, 7); cerceve(c, 4, '#FEF3C7');
        c.beginPath();
        for (const [x, y, rr] of [[-18, -6, 18], [14, -8, 19], [0, -22, 20], [-6, 6, 16], [12, 8, 14], [-22, -24, 12], [22, -26, 12]]) { c.moveTo(x + rr, y); c.arc(x, y, rr, 0, TAM); }
        cerceve(c, 7);   // önce kalın kontur, sonra dolgu: yalnızca dış çizgi kalır
        c.fillStyle = radyal(c, -6, -18, 4, 40, [[0, '#FCE7F3'], [1, '#F472B6']]); c.fill();
        c.beginPath(); c.moveTo(-14, -14); c.quadraticCurveTo(-4, -24, 8, -14); c.moveTo(-4, 0); c.quadraticCurveTo(6, -6, 14, 0); cerceve(c, 2, 'rgba(255,255,255,0.7)');
      },
    },
    {
      ad: 'Lolipop', giris: 'dus',
      ciz(c, t) {
        c.beginPath(); c.moveTo(0, 18); c.lineTo(0, 50); cerceve(c, 7); cerceve(c, 4, '#F8FAFC');
        c.save(); c.translate(0, -8); c.rotate(t * 1.5);
        daire(c, 0, 0, 34); doldur(c, '#FDF2F8');
        c.beginPath();
        for (let i = 0; i < 70; i++) { const a = i * 0.28, rr = i * 0.48; i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(0, 0); }
        cerceve(c, 7, '#EC4899');
        c.restore();
        daire(c, 0, -8, 34); cerceve(c, 3.5);
      },
    },
  ],
};

export const BOLUMLER = [sahil, yaris, uzay, dinozor, korsan, orman, denizalti, kis, ciftlik, santiye, oyuncak, lunapark];
for (const b of BOLUMLER) b.tumEngeller = [...b.engeller, carpi];
export const CARPI = carpi;

/** Bölümün arka planını verilen boyutta yeni bir tuvale çizer. */
export function arkaPlanTuvali(b, W, H) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(W)); cv.height = Math.max(1, Math.round(H));
  const c = cv.getContext('2d');
  b.arka(c, cv.width, cv.height);
  return cv;
}

/** Engeli (x,y) merkezli, r yarıçaplı olarak çizer. */
export function engelCiz(c, tur, x, y, r, t, aci = 0) {
  c.save();
  c.translate(x, y);
  if (aci) c.rotate(aci);
  c.scale(r / 50, r / 50);
  tur.ciz(c, t);
  c.restore();
}
