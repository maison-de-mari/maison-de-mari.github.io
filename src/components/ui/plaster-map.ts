/**
 * Математика гипсового барельефа (plaster-logo.tsx): из масок букв — карта для шейдера.
 * Без DOM: считается в отдельном потоке (plaster-map.worker.ts), а если воркеров нет — в основном.
 */

export type ReliefJob = {
  w: number;
  h: number;
  capH: number; // высота заглавной буквы монограммы, px
  mBase: Float32Array; // обе M
  mTop: Float32Array; // D — лежит поверх
  mWord: Float32Array; // вырезанная надпись
};

export type ReliefMap = { data: Uint8Array; depth: number };

/** размытие «бегущим окном»: 3 прохода по строкам и столбцам — почти гауссово */
export function blur(src: Float32Array, w: number, h: number, r: number) {
  r = Math.max(1, Math.round(r));
  const a = src.slice();
  const b = new Float32Array(w * h);
  const norm = 1 / (2 * r + 1);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += a[o + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[o + x] = acc * norm;
        acc += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = acc * norm;
        acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return a;
}

/** карта: r,g — наклон поверхности; b — высота; a — затенение в углублениях */
export function relief({ w, h, capH, mBase, mTop, mWord }: ReliefJob): ReliefMap {
  // профиль: узкое размытие → ровная грань с узкой фаской; широкое — лёгкая выпуклость тела буквы
  const r1 = capH * 0.009;
  const r2 = capH * 0.035;
  const prof = (m: Float32Array) => {
    const a = blur(m, w, h, r1);
    const b = blur(m, w, h, r2);
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) {
      const e = Math.min(1, Math.max(0, (a[i] - 0.12) / 0.76));
      out[i] = e * e * (3 - 2 * e) * (0.88 + 0.12 * Math.min(1, b[i] * 1.4));
    }
    return out;
  };
  const hB = prof(mBase);
  const hT = prof(mTop);
  const hW = blur(mWord, w, h, Math.max(1, capH * 0.004));
  const H = new Float32Array(w * h);
  // D чуть выше и лежит поверх обеих M; надпись — неглубоко вырезана
  for (let i = 0; i < H.length; i++) H[i] = Math.max(hB[i], hT[i] * 1.12) - hW[i] * 0.16;

  // затенение в углублениях: где вокруг в среднем выше, чем здесь
  const around = blur(H, w, h, capH * 0.06);

  // наклон: высота 1 = глубина рельефа depth пикселей
  const depth = capH * 0.03;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = (H[y * w + Math.min(w - 1, x + 1)] - H[y * w + Math.max(0, x - 1)]) * 0.5 * depth;
      const dy = (H[Math.min(h - 1, y + 1) * w + x] - H[Math.max(0, y - 1) * w + x]) * 0.5 * depth;
      const l = Math.sqrt(dx * dx + dy * dy + 1);
      data[i * 4] = Math.round(128 - (dx / l) * 127);
      data[i * 4 + 1] = Math.round(128 - (dy / l) * 127);
      data[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, (H[i] + 0.4) / 1.6)) * 255);
      // дно вырезанных букв чуть темнее: надпись читается при любом направлении света (иначе косая черта N пропадает)
      data[i * 4 + 3] = Math.round(Math.max(0, 1 - Math.max(0, around[i] - H[i]) * 0.12 - hW[i] * 0.17) * 255);
    }
  }
  return { data, depth };
}
