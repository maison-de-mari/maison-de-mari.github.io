"use client";

import { isCovered } from "@/lib/cover";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { cssColor, onTheme } from "@/lib/theme";
import { onTouchLight } from "@/lib/touch-light";

/**
 * Фон всего сайта — мягкий гипсовый барельеф на всю высоту страницы, в тон стены (как буквы MDM):
 * три снимка (розы и жасмин с бантом; лаванда и пионы; ирисы и плетистая роза с бабочкой) друг под другом,
 * без повторов. Снимки подготовлены заранее: освещение выровнено до ровной бумаги (128 ≈ «как бумага»),
 * сверху и снизу — плавный переход в ровную бумагу, поэтому стыков не видно.
 * От снимка берём форму, но тени вдвое мягче и теплее, мелкая фотофактура сглажена — гипс, а не фотография.
 * Цветы видны всегда; «живой» свет — лампа над стеной (всегда сверху, иначе выпуклое читается вдавленным):
 * с мышью идёт за курсором, на телефоне — за пальцем, наклоном и прокруткой. При «уменьшить движение» — свет стоит.
 * Рельеф едет с прокруткой медленнее страницы (параллакс). Кадры — только при прокрутке и пока лампа движется.
 */

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const SHEETS = ["/relief/r1.webp", "/relief/r2.webp", "/relief/r3.webp"];
const ASPECT = 2560 / 1440; // высота снимка к ширине
/** параллакс: бумага с рельефом едет медленнее страницы — кажется, что она глубже */
const DEPTH = 0.55;

const vertexShader = /* glsl */ `
void main() { gl_Position = vec4(position, 1.0); }`;

const fragmentShader = /* glsl */ `
precision highp float;
uniform sampler2D r0;
uniform sampler2D r1;
uniform sampler2D r2;
uniform vec2 res;      // экран, px
uniform vec2 page;     // ширина страницы рельефа, px
uniform float sheetH;  // высота одного снимка на странице, px
uniform float scroll;  // прокрутка, px
uniform vec3 paperC;   // цвет бумаги (светлая или тёмно-серая тема)
uniform float lift;    // на тёмной бумаге рельеф проявляем сильнее
uniform float dpr;     // плотность пикселей холста
uniform float soft;    // насколько смягчить тени снимка (1 — как есть)
uniform vec2 tx;       // размер текселя снимка
uniform vec2 lamp;     // лампа над стеной — точка экрана, px (выше курсора/экрана: свет сверху)
uniform float live;    // сила «живого» света: 0 — свет стоит
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// чуть размытая выборка (смещение мип-уровня) — сглаживает фотофактуру до гладкого гипса
float sheet(float i, vec2 uv){ return i < 0.5 ? texture2D(r0, uv, 0.8).r : i < 1.5 ? texture2D(r1, uv, 0.8).r : texture2D(r2, uv, 0.8).r; }
void main(){
  vec2 fc = gl_FragCoord.xy / dpr;               // в CSS-пикселях, как страница
  float sy = res.y - fc.y;                          // точка экрана, сверху вниз
  float py = scroll + sy;                           // точка страницы рельефа
  float i = mod(floor(py / sheetH), 3.0);
  vec2 uv = vec2(fc.x / page.x, fract(py / sheetH));
  float v = sheet(i, uv);
  float dr = 0.45 + v * 0.8 - 1.0;                  // отклонение от ровной бумаги
  dr = sign(dr) * max(abs(dr) - 0.025, 0.0);        // мелкое зерно стены снимка — в ровную стену
  if (dr > 0.0) dr *= 0.3;                          // гипс матовый: светлее стены почти не бывает — без бликов и свечения
  float ratio = 1.0 + dr * soft;
  if (live > 0.001) {
    // наклон лепестков и листьев — по перепадам яркости снимка (через 3 текселя, слабые гасим — стена гладкая)
    vec2 d = tx * 3.0;
    vec2 g = vec2(sheet(i, uv + vec2(d.x, 0.0)) - sheet(i, uv - vec2(d.x, 0.0)),
                  sheet(i, uv + vec2(0.0, d.y)) - sheet(i, uv - vec2(0.0, d.y)));
    g *= smoothstep(0.03, 0.12, length(g));
    vec3 n = normalize(vec3(-g * 4.0, 1.0));
    vec3 L = normalize(vec3(lamp.x - fc.x, lamp.y - sy, 420.0));
    float lit = clamp(dot(n, L) / L.z, 0.8, 1.04);  // матовый гипс: лампа даёт тень на дальней стороне, а не блеск
    ratio *= mix(1.0, lit, live);
  }
  vec3 col = paper(paperC, ratio);
  col -= 0.01 * (hash(floor(fc)) - 0.5);            // зерно бумаги
  gl_FragColor = vec4(col, 1.0);
}`.replace(
  "float hash(",
  // тени — тёплые, как у гипса на кремовой стене; блики — светлее бумаги
  `vec3 paper(vec3 p, float r){
  vec3 c = p * r;
  c *= mix(vec3(1.0), vec3(1.02, 1.0, 0.955), clamp((1.0 - r) * 5.0, 0.0, 1.0));
  return c + (r - 1.0) * lift;
}
float hash(`,
);

/** цвет токена (#rrggbb) → значения как есть, без перевода в линейное — шейдер выводит их напрямую */
const rgb = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};

export function ReliefPaper({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "low-power" });
    // телефон — до 2× (рельеф виден весь); компьютер — 1× (мягкий гипс, большой экран)
    const dpr = mouse ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    el.appendChild(renderer.domElement);

    const blank = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1);
    blank.needsUpdate = true;
    const uniforms = {
      r0: { value: blank as THREE.Texture },
      r1: { value: blank as THREE.Texture },
      r2: { value: blank as THREE.Texture },
      res: { value: new THREE.Vector2(1, 1) },
      page: { value: new THREE.Vector2(1, 1) },
      sheetH: { value: 1 },
      scroll: { value: 0 },
      paperC: { value: rgb(cssColor("--color-paper") || "#f1efea") },
      lift: { value: 0 },
      soft: { value: 0.36 },
      dpr: { value: dpr },
      tx: { value: new THREE.Vector2(1 / 2560, 1 / 4551) },
      lamp: { value: new THREE.Vector2(window.innerWidth * 0.3, -260) },
      live: { value: reduced ? 0 : 0.45 },
    };
    uniforms.lift.value = document.documentElement.dataset.theme === "dark" ? 0.09 : 0;
    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
    scene.add(new THREE.Mesh(geometry, material));

    let loaded = 0;
    const draw = () => {
      if (loaded < SHEETS.length) return; // пока снимки грузятся — ровная бумага (фон блока)
      uniforms.scroll.value = window.scrollY * DEPTH;
      renderer.render(scene, camera);
    };

    // снимки грузим, когда браузер освободится после первой отрисовки страницы
    const textures: THREE.Texture[] = [];
    const load = () => {
      const loader = new THREE.TextureLoader();
      // узкий экран (телефон): листы 1080 px — по ширине экрана хватает, а весят на треть меньше
      const small = window.innerWidth * (window.devicePixelRatio || 1) <= 1240;
      SHEETS.forEach((src, i) =>
        loader.load(BASE + (small ? src.replace("/relief/", "/relief/m/") : src), (t) => {
          t.flipY = false; // строки сверху вниз
          t.colorSpace = THREE.NoColorSpace; // значения как есть — это не цвет, а «во сколько раз темнее бумаги»
          t.minFilter = THREE.LinearMipmapLinearFilter;
          t.anisotropy = 4;
          textures.push(t);
          const im = t.image as { width?: number; height?: number } | undefined;
          if (im?.width && im?.height) uniforms.tx.value.set(1 / im.width, 1 / im.height);
          (uniforms[`r${i}` as "r0" | "r1" | "r2"].value as THREE.Texture) = t;
          loaded++;
          draw();
        }),
      );
    };
    const idleId = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(load, { timeout: 2500 }) : window.setTimeout(load, 600);

    const fit = () => {
      const pw = document.documentElement.clientWidth;
      uniforms.page.value.set(pw, 1);
      uniforms.sheetH.value = pw * ASPECT;
    };

    // лампа над стеной мягко догоняет цель (по времени — одинаково на 60 и 120 Гц); кадры — пока движется
    const want = new THREE.Vector2().copy(uniforms.lamp.value);
    let raf = 0;
    let prev = 0;
    const tick = (now: number) => {
      raf = 0;
      const dt = prev ? Math.min(0.05, (now - prev) / 1000) : 1 / 60;
      prev = now;
      const lp = uniforms.lamp.value;
      lp.lerp(want, 1 - Math.exp(-dt * 5));
      draw();
      if (lp.distanceTo(want) > 0.5 && !isCovered()) raf = requestAnimationFrame(tick);
      else prev = 0;
    };
    const aim = (x: number, y: number) => {
      want.set(x, y);
      if (!raf && !isCovered()) raf = requestAnimationFrame(tick);
    };
    // мышь: лампа висит выше курсора — свет на цветы вокруг него всегда падает сверху
    let lastClient = { x: -1, y: -1 };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || isCovered()) return;
      // браузер шлёт «движение» и при прокрутке колесом — курсор на месте, такие пропускаем
      if (e.clientX === lastClient.x && e.clientY === lastClient.y) return;
      lastClient = { x: e.clientX, y: e.clientY };
      aim(e.clientX, e.clientY - 320);
    };
    if (mouse && !reduced) window.addEventListener("pointermove", onPointer, { passive: true });
    // телефон: лампа над верхним краем экрана, влево-вправо — за пальцем, наклоном и прокруткой
    const offTouch = !mouse && !reduced ? onTouchLight((x) => aim(window.innerWidth * (0.5 + x * 0.7), -220)) : () => {};

    // прокрутка: перерисовать (рельеф едет со страницей)
    let sraf = 0;
    const onScroll = () => {
      if (raf || sraf) return;
      sraf = requestAnimationFrame(() => {
        sraf = 0;
        draw();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const resize = () => {
      renderer.setSize(el.clientWidth, el.clientHeight, false);
      uniforms.res.value.set(renderer.domElement.width / dpr, renderer.domElement.height / dpr);
      fit();
      draw();
    };
    // смена темы: бумага плавно перетекает в новый цвет
    let traf = 0;
    const offTheme = onTheme(() => {
      const from = uniforms.paperC.value.clone();
      const to = rgb(cssColor("--color-paper") || "#f1efea");
      const lift0 = uniforms.lift.value;
      const lift1 = document.documentElement.dataset.theme === "dark" ? 0.09 : 0;
      const t0 = performance.now();
      cancelAnimationFrame(traf);
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / 700);
        const e = k * k * (3 - 2 * k);
        uniforms.paperC.value.lerpVectors(from, to, e);
        uniforms.lift.value = lift0 + (lift1 - lift0) * e;
        draw();
        if (k < 1) traf = requestAnimationFrame(step);
      };
      traf = requestAnimationFrame(step);
    });

    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    return () => {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      window.clearTimeout(idleId);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(sraf);
      cancelAnimationFrame(traf);
      offTouch();
      ro.disconnect();
      offTheme();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      el.removeChild(renderer.domElement);
      renderer.dispose();
      geometry.dispose();
      material.dispose();
      blank.dispose();
      textures.forEach((t) => t.dispose());
    };
  }, []);

  return <div ref={ref} aria-hidden className={`overflow-hidden ${className}`} style={{ background: "var(--color-paper)" }} />;
}

export default ReliefPaper;
