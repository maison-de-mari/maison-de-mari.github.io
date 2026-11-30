"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { gsap } from "gsap";
import { isCovered, onCovered } from "@/lib/cover";
import { onTheme } from "@/lib/theme";
import { onTouchLight } from "@/lib/touch-light";
import { relief, type ReliefJob, type ReliefMap } from "./plaster-map";

/**
 * Подпись дома в конце каждой страницы — гипсовый барельеф «MDM» прямо в бумаге сайта:
 * три буквы выступают из стены (D лежит поверх обеих M), ниже — золотая сияющая надпись «MAISON DE MARI» (по ней изредка пробегает блик).
 * Карта высоты строится один раз из шрифта (Gilda Display) на процессоре: размытие даёт мягкие скруглённые края,
 * из неё — наклон поверхности и затенение в углублениях. Свет и короткие тени считает видеокарта.
 * Холст прозрачный: ровная стена не рисуется вовсе, видны только тени и блики — поэтому барельеф
 * сам подстраивается под светлую и тёмную бумагу и под рельеф фона.
 * Буквы по-настоящему выходят из стены: растёт высота рельефа (наклон граней, тени, затенение — вместе с ней);
 * когда подпись уходит из кадра — уходят обратно в стену, при возвращении выходят снова.
 * Свет — всегда сверху (снизу освещённый выпуклый рельеф глаз читает как вдавленный); с мышью он лишь
 * мягко смещается влево-вправо за курсором, как лампа над стеной. Кадры — только пока что-то движется.
 */

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position, 1.0); }`;

const fragmentShader = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D map;   // r,g — наклон; b — высота; a — затенение в углублениях
uniform vec2 texel;
uniform vec3 L;          // направление на свет (x вправо, y вниз, z к зрителю)
uniform float slope;     // насколько поднимается луч за шаг тени (в единицах высоты карты)
uniform float lift;      // 0 — буквы ушли в стену (ровная стена), 1 — вышли полностью
uniform float kS;        // сила теней
uniform float kH;        // сила бликов
uniform vec3 shadeC;     // цвет тени (тёплый)
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  vec2 tc = vec2(vUv.x, 1.0 - vUv.y);
  vec4 t = texture2D(map, tc);
  vec2 nxy = (floor(t.rg * 255.0 + 0.5) - 128.0) / 127.0;
  // наклон поверхности растёт вместе с высотой букв
  vec2 g = nxy / max(sqrt(max(0.0, 1.0 - dot(nxy, nxy))), 0.05);
  vec3 n = normalize(vec3(g * lift, 1.0));
  float s = max(dot(n, L), 0.0) / L.z;              // ровная стена = 1
  // короткая мягкая тень от букв: идём к свету и смотрим, не выше ли рельеф луча
  float h0 = t.b;
  float sh = 1.0;
  vec2 dir = normalize(L.xy) * texel * 2.0;
  for (int i = 1; i <= 14; i++) {
    float fi = float(i);
    float h = texture2D(map, tc + dir * fi).b;
    sh = min(sh, 1.0 - clamp(((h - h0) * lift - slope * fi) * 9.0, 0.0, 1.0) * (1.0 - fi / 18.0));
  }
  float ao = mix(1.0, t.a, lift);
  float v = s * mix(1.0, sh, 0.4) * ao;
  // гипсовое зерно — только на самом рельефе (ровная стена остаётся прозрачной), убирает ступеньки света
  v += (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.01 * min(1.0, abs(v - 1.0) * 40.0);
  float d = v - 1.0;
  if (d < 0.0) {
    float a = min(0.6, -d * kS);
    gl_FragColor = vec4(shadeC * a, a);
  } else {
    float a = min(0.3, d * kH); // гипс матовый — блик на грани лёгкий, без свечения
    gl_FragColor = vec4(vec3(a), a);
  }
}`;

/** маска (0…1) из того, что нарисовано на холсте */
function maskOf(draw: (c: CanvasRenderingContext2D) => void, w: number, h: number) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "#fff";
  draw(c);
  const px = c.getImageData(0, 0, w, h).data;
  const m = new Float32Array(w * h);
  for (let i = 0; i < m.length; i++) m[i] = px[i * 4 + 3] / 255;
  return m;
}

/** раскладка подписи на холсте w×h: где стоят буквы монограммы и каждая буква надписи */
function layout(w: number, h: number, family: string) {
  // монограмма занимает ширину холста с полями под тени
  const pad = w * 0.04;
  const probe = document.createElement("canvas").getContext("2d")!;
  const F = 100;
  probe.font = `400 ${F}px ${family}`;
  const wm = probe.measureText("M").width;
  const wd = probe.measureText("D").width;
  const cap = probe.measureText("M").actualBoundingBoxAscent || F * 0.7;
  // буквы заходят друг на друга: правая ножка первой M — спинка D, чаша D ложится на вторую M
  const ov1 = 0.37; // правая ножка M (754…824 из 1000) ложится ровно на ножку D (150…220)
  const ov2 = 0.21; // край чаши D (729) — на тонкой левой ножке второй M (160…185)
  const total = wm * 2 + wd - (ov1 + ov2) * F;
  const size = (F * (w - pad * 2)) / total;
  const k = size / F;
  const capH = cap * k;
  const base = h * 0.07 + capH;
  const x1 = pad;
  const x2 = x1 + (wm - ov1 * F) * k;
  const x3 = x2 + (wd - ov2 * F) * k;

  // надпись: буквы разнесены на всю ширину монограммы
  const wordCap = capH * 0.115;
  const wordFont = `400 ${wordCap / (cap / F)}px ${family}`;
  probe.font = wordFont;
  const widths = [...WORD].map((ch) => probe.measureText(ch).width);
  const sum = widths.reduce((a, x) => a + x, 0);
  const left = x1 + wm * 0.04 * k;
  const span = x3 + wm * k * 0.96 - left;
  const gap = (span - sum) / (WORD.length - 1);
  let x = left;
  const chars = [...WORD].map((ch, i) => {
    const at = x;
    x += widths[i] + gap;
    return { ch, x: at };
  });
  return { font: `400 ${size}px ${family}`, capH, base, x1, x2, x3, wordFont, wordCap, wordY: base + capH * 0.3 + wordCap, chars };
}
const WORD = "MAISON DE MARI";

/** маски букв монограммы для карты рельефа (тяжёлый расчёт самого рельефа — в воркере) */
function layoutJob(w: number, h: number, family: string): ReliefJob {
  const m = layout(w, h, family);
  const mBase = maskOf((c) => {
    c.font = m.font;
    c.fillText("M", m.x1, m.base);
    c.fillText("M", m.x3, m.base);
  }, w, h);
  const mTop = maskOf((c) => {
    c.font = m.font;
    c.fillText("D", m.x2, m.base);
  }, w, h);
  return { w, h, capH: m.capH, mBase, mTop };
}

/**
 * Надпись — отдельным чётким слоем в полном разрешении экрана: золото с тёплым ореолом (сияет на светлой и тёмной стене);
 * sweep 0…1 — где сейчас бежит блик (вне 0…1 — блика нет).
 */
type Word = ReturnType<typeof layout>;
function drawWord(cv: HTMLCanvasElement, m: Word, dark: boolean, sweep = -1) {
  const w = cv.width;
  const h = cv.height;
  const c = cv.getContext("2d")!;
  c.clearRect(0, 0, w, h);
  c.font = m.wordFont;
  const put = (ctx: CanvasRenderingContext2D) => m.chars.forEach(({ ch, x }) => ctx.fillText(ch, x, m.wordY));
  const top = m.wordY - m.wordCap;
  const gold = (ctx: CanvasRenderingContext2D) => {
    const g = ctx.createLinearGradient(0, top, 0, m.wordY);
    if (dark) {
      g.addColorStop(0, "#f1dba4");
      g.addColorStop(0.55, "#d4b072");
      g.addColorStop(1, "#a8823f");
    } else {
      g.addColorStop(0, "#d6b36f");
      g.addColorStop(0.55, "#a98338");
      g.addColorStop(1, "#7f5d24");
    }
    return g;
  };
  // ореол: тёплое свечение вокруг букв
  c.save();
  c.shadowColor = dark ? "rgba(236,200,128,0.62)" : "rgba(214,170,92,0.55)";
  c.shadowBlur = m.wordCap * (dark ? 0.9 : 0.7);
  c.fillStyle = gold(c);
  put(c);
  put(c); // второй проход — свечение плотнее
  c.restore();
  // сами буквы — чистое золото поверх ореола, с бликом
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  const l = layer.getContext("2d")!;
  l.font = m.wordFont;
  l.fillStyle = gold(l);
  put(l);
  if (sweep >= 0 && sweep <= 1) {
    // косая полоса света проходит слева направо
    const span = m.chars[m.chars.length - 1].x - m.chars[0].x + m.wordCap * 2;
    const x = m.chars[0].x - m.wordCap * 3 + (span + m.wordCap * 6) * sweep;
    const band = l.createLinearGradient(x - m.wordCap * 2, top, x + m.wordCap * 2, m.wordY + m.wordCap * 0.6);
    band.addColorStop(0, "rgba(255,250,235,0)");
    band.addColorStop(0.5, "rgba(255,250,235,0.95)");
    band.addColorStop(1, "rgba(255,250,235,0)");
    l.globalCompositeOperation = "source-atop";
    l.fillStyle = band;
    l.fillRect(0, top - m.wordCap, w, m.wordCap * 3);
  }
  c.drawImage(layer, 0, 0);
}

/** карта рельефа: в отдельном потоке; если воркеры недоступны — здесь же */
let worker: Worker | null | undefined;
let jobId = 0;
function computeRelief(job: ReliefJob): Promise<ReliefMap> {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL("./plaster-map.worker.ts", import.meta.url), { type: "module" });
    } catch {
      worker = null;
    }
  }
  const wk = worker;
  if (!wk) return Promise.resolve(relief(job));
  const id = ++jobId;
  return new Promise((resolve) => {
    const off = () => {
      window.clearTimeout(slow);
      wk.removeEventListener("message", done);
      wk.removeEventListener("error", fail);
    };
    const done = (e: MessageEvent<ReliefMap & { id: number }>) => {
      if (e.data.id !== id) return;
      off();
      resolve({ data: e.data.data, depth: e.data.depth });
    };
    // воркер не загрузился — считаем здесь (маски ещё у нас: отдаём воркеру копии)
    const fail = () => {
      off();
      worker = null;
      resolve(relief(job));
    };
    // молчит слишком долго (не загрузился) — тоже считаем здесь
    const slow = window.setTimeout(fail, 4000);
    wk.addEventListener("message", done);
    wk.addEventListener("error", fail);
    wk.postMessage({ id, ...job });
  });
}

const EL = 0.5; // рад ≈ 29° — скользящий свет
const AZ_REST = Math.atan2(-0.75, -0.66); // свет сверху слева, как на снимке
const AZ_SWAY = 0.95; // за курсором свет ходит от «сверху слева» до «сверху справа» (±54° от прямо сверху), но никогда не снизу

export function PlasterLogo({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !reduce;

    let renderer: THREE.WebGLRenderer | null = null;
    let tex: THREE.DataTexture | null = null;
    // надпись — свой холст в полном разрешении экрана, поверх барельефа
    const word = document.createElement("canvas");
    word.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0";
    let family = "serif";
    const isDark = () => document.documentElement.dataset.theme === "dark";
    let wordM: Word | null = null;
    const paintWord = () => {
      const r = Math.min(window.devicePixelRatio || 1, 3);
      word.width = Math.round(el.clientWidth * r);
      word.height = Math.round(el.clientHeight * r);
      wordM = layout(word.width, word.height, family);
      drawWord(word, wordM, isDark());
    };
    // блик по золоту: раз в ~7 с, ~1,3 с; только пока надпись видна и буквы вышли из стены
    let shineT = 0;
    let shineRaf = 0;
    const shine = () => {
      window.clearTimeout(shineT);
      if (reduce || disposed) return;
      shineT = window.setTimeout(() => {
        if (!wordM || !visible || isCovered() || state.lift < 0.95) return shine();
        const t0 = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - t0) / 1300);
          const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; // мягко в начале и в конце
          if (wordM) drawWord(word, wordM, isDark(), e);
          if (k < 1) shineRaf = requestAnimationFrame(step);
          else {
            if (wordM) drawWord(word, wordM, isDark());
            shine();
          }
        };
        shineRaf = requestAnimationFrame(step);
      }, 2600 + Math.random() * 4600);
    };
    let disposed = false;
    let visible = false;
    let raf = 0;
    let built = 0; // ширина, под которую построена карта
    let gen = 0; // номер построения: при смене размера прежнее бросаем
    let depthPx = 1;
    const state = { lift: 0, az: AZ_REST };
    const want = { az: AZ_REST };
    let ratio = 0; // какая доля подписи в кадре
    let out = true; // буквы в стене (или уходят в неё)

    const uniforms = {
      map: { value: null as THREE.Texture | null },
      texel: { value: new THREE.Vector2(1, 1) },
      L: { value: new THREE.Vector3(0, 0, 1) },
      slope: { value: 0 },
      lift: { value: 0 },
      kS: { value: 1 },
      kH: { value: 3 },
      shadeC: { value: new THREE.Vector3(0.24, 0.17, 0.1) },
    };
    const themeK = () => {
      const dark = document.documentElement.dataset.theme === "dark";
      uniforms.kS.value = dark ? 1.3 : 0.95;
      uniforms.kH.value = dark ? 0.4 : 1.2;
      uniforms.shadeC.value.set(...((dark ? [0.05, 0.045, 0.04] : [0.45, 0.4, 0.34]) as [number, number, number]));
    };
    themeK();

    const geometry = new THREE.PlaneGeometry(2, 2);
    // без смешивания: шейдер сам отдаёт цвет, уже умноженный на прозрачность (иначе блики станут серыми)
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, blending: THREE.NoBlending, depthTest: false, depthWrite: false });
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const camera = new THREE.Camera();

    const draw = () => {
      if (!renderer || !tex || disposed) return;
      const c = Math.cos(EL);
      uniforms.L.value.set(Math.cos(state.az) * c, Math.sin(state.az) * c, Math.sin(EL));
      // за шаг тени (2 текселя) луч поднимается на tan(угла) · 2 px; в единицах карты (1.6 высоты = 255)
      uniforms.slope.value = (Math.tan(EL) * 2) / (depthPx * 1.6);
      uniforms.lift.value = state.lift;
      renderer.render(scene, camera);
      // надпись проступает вместе с буквами (вырезана неглубоко — появляется во второй половине подъёма)
      word.style.opacity = String(Math.min(1, Math.max(0, state.lift * 1.6 - 0.4)));
    };

    // свет плавно догоняет курсор (по времени, а не по кадрам: на 60 и 120 Гц одинаково); кадры только пока он движется
    let prev = 0;
    const tick = (now: number) => {
      raf = 0;
      const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 1 / 60;
      prev = now;
      let d = want.az - state.az;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      state.az += d * (1 - Math.exp(-dt * 5));
      draw();
      if (Math.abs(d) > 0.002 && visible && !isCovered()) raf = requestAnimationFrame(tick);
      else prev = 0;
    };
    const kick = () => {
      if (!raf && visible && !isCovered()) raf = requestAnimationFrame(tick);
    };

    const build = async () => {
      const w = el.clientWidth;
      if (!w || disposed || w === built) return;
      built = w;
      family = getComputedStyle(document.documentElement).getPropertyValue("--font-gilda").trim() || "serif";
      try {
        await document.fonts.load(`400 100px ${family}`, "MDM");
      } catch {
        /* нет шрифта — возьмём запасной */
      }
      if (disposed) return;
      const q = Math.min(window.devicePixelRatio || 1, mouse ? 1.25 : 2);
      const W = Math.round(w * q);
      const H = Math.round(el.clientHeight * q);
      if (!renderer) {
        try {
          renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power", premultipliedAlpha: true });
        } catch {
          setFallback(true);
          return;
        }
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
        el.appendChild(renderer.domElement);
        el.appendChild(word);
      }
      const my = ++gen;
      const map = await computeRelief(layoutJob(W, H, family));
      if (disposed || my !== gen) return;
      const { data, depth } = map;
      depthPx = depth;
      tex?.dispose();
      tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      uniforms.map.value = tex;
      uniforms.texel.value.set(1 / W, 1 / H);
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      paintWord();
      shine();
      draw();
      rise();
    };

    // буквы выходят из стены — когда подпись заметно в кадре; tween перехватывает текущую высоту, если уход не закончился
    const rise = () => {
      if (!out || !tex || ratio < 0.35) return;
      out = false;
      gsap.to(state, { lift: 1, duration: reduce ? 0.6 : 2.4, ease: reduce ? "power1.out" : "power2.out", overwrite: true, onUpdate: draw });
    };
    // подпись уходит из кадра — буквы уходят обратно в стену (при «меньше движения» остаются)
    const sink = () => {
      if (out || reduce || ratio > 0.1) return;
      out = true;
      gsap.to(state, { lift: 0, duration: 0.9, ease: "power2.out", overwrite: true, onUpdate: draw });
    };

    // строим заранее, когда до подписи осталось немного прокрутки; проявляем, когда она в кадре
    const near = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          const id = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(() => build(), { timeout: 1200 }) : window.setTimeout(build, 200);
          void id;
          near.disconnect();
        }
      },
      { rootMargin: "900px 0px" },
    );
    near.observe(el);
    const seen = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        ratio = e.isIntersecting ? e.intersectionRatio : 0;
        rise();
        sink();
        if (visible) kick();
      },
      { threshold: [0, 0.1, 0.35] },
    );
    seen.observe(el);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !visible || !tex) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width * 0.6);
      const dy = (e.clientY - (r.top + r.height * 0.42)) / r.height;
      // свет над стеной идёт за курсором только по горизонтали; курсор далеко — возвращается в привычное положение
      if (Math.hypot(dx, dy) > 1.6) want.az = AZ_REST;
      else want.az = -Math.PI / 2 + Math.max(-1, Math.min(1, dx)) * AZ_SWAY;
      kick();
    };
    if (mouse) window.addEventListener("pointermove", onPointer, { passive: true });
    // телефон: свет над буквами ходит от пальца, наклона и прокрутки — так же, как над цветами фона
    const offTouch =
      !mouse && !reduce
        ? onTouchLight((x) => {
            want.az = -Math.PI / 2 + x * AZ_SWAY;
            kick();
          })
        : () => {};

    let rt = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(rt);
      rt = window.setTimeout(() => built && build(), 180);
    });
    ro.observe(el);
    const offTheme = onTheme(() => {
      themeK();
      if (tex) paintWord();
      draw();
    });
    const offCover = onCovered((c) => {
      if (!c) draw();
    });

    return () => {
      disposed = true;
      near.disconnect();
      seen.disconnect();
      ro.disconnect();
      offTheme();
      offCover();
      window.clearTimeout(rt);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(shineRaf);
      window.clearTimeout(shineT);
      gsap.killTweensOf(state);
      window.removeEventListener("pointermove", onPointer);
      offTouch();
      tex?.dispose();
      geometry.dispose();
      material.dispose();
      if (renderer) {
        el.removeChild(renderer.domElement);
        if (word.parentNode) el.removeChild(word);
        renderer.dispose();
        renderer.forceContextLoss();
      }
    };
  }, []);

  return (
    <div className={`overflow-x-clip px-4 pb-12 pt-6 sm:pb-16 ${className}`}>
      <p className="sr-only">Maison De Mari</p>
      <div ref={ref} aria-hidden className="relative mx-auto aspect-[2/1] w-full max-w-[980px]">
        {/* под монограммой — ровная стена: цветочный рельеф фона (на телефоне он виден всегда) мягко уходит в стороны */}
        <div className="pointer-events-none absolute -inset-x-[12%] -inset-y-[18%] bg-[radial-gradient(closest-side,var(--color-paper)_62%,transparent)]" />
        {fallback && (
          <p className="absolute inset-0 grid place-items-center font-[family-name:var(--font-gilda)] text-[clamp(4rem,18vw,11rem)] leading-none text-ink/10">MDM</p>
        )}
      </div>
    </div>
  );
}

export default PlasterLogo;
