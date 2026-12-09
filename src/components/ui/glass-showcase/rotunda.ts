import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * Зал витрины — круглая гипсовая ротонда, настоящая 3D-сцена вокруг стола (не картинка на фоне):
 * по кругу — арочные ниши с гипсовыми розами и пионами между каннелированными пилястрами с золотыми линиями
 * (одна бесшовная ниша, сгенерирована в Higgsfield и повторена по кругу), над ними — гладкая стена;
 * пол — мраморный медальон с латунными кольцами и лучами вокруг стола, дальше — мрамор плиткой.
 * Когда стол вращается или камера спускается внутрь витрины, зал виден со всех сторон.
 *
 * Стены рисуются только изнутри (BackSide): камера снаружи ротонды видит её дальнюю половину — ближняя
 * сторона «срезана», как у макета зала. Текстуры с запечённым светом — без освещения (MeshBasic), с лёгкой дымкой (fog).
 *
 * У пилястр на полу — гипсовые вазы с розами и пионами: 3D-модель с PBR-материалами (Higgsfield, Tripo H3.1),
 * упрощённая для сайта до ~45 тыс. треугольников (public/room/urn.glb, 1.7 МБ); грузится после витрины.
 */

const TAU = Math.PI * 2;
/** соотношение сторон ниши (ширина / высота) */
const BAY = 1536 / 2304;

export class Rotunda {
  readonly group = new THREE.Group();
  /** радиус ротонды */
  readonly Rw: number;
  private keep: { dispose(): void }[] = [];
  private wallTex: THREE.Texture;
  private wall: THREE.Mesh;
  private upper: THREE.Mesh;
  private mats: THREE.MeshBasicMaterial[] = [];
  private plain: THREE.MeshBasicMaterial;
  private pal = { t: 1, from: [] as THREE.Color[], to: [] as THREE.Color[] };
  readonly fog: THREE.Fog;
  private fogFrom = new THREE.Color();
  private fogTo = new THREE.Color();
  /** вазы у пилястр: модель, её материалы (тон темы), высота ниш и их число — по ним расставляются вазы */
  private urns = new THREE.Group();
  private urn: THREE.Object3D | null = null;
  private urnMats: THREE.MeshStandardMaterial[] = [];
  private tint = new THREE.Color("#ffffff");
  private tintFrom = new THREE.Color();
  private tintTo = new THREE.Color("#ffffff");
  private bays = 12;
  private hb = 1;
  private yFloor: number;
  private dead = false;

  constructor(opts: { Rw: number; Rm: number; yFloor: number; base: string; aniso: number; onLoad: () => void }) {
    const { Rw, Rm, yFloor } = opts;
    this.Rw = Rw;
    this.yFloor = yFloor;
    this.group.add(this.urns);
    const k = <T extends { dispose(): void }>(x: T) => (this.keep.push(x), x);
    const tex = (url: string) => {
      const t = k(new THREE.TextureLoader().load(`${opts.base}${url}`, opts.onLoad, undefined, opts.onLoad));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = opts.aniso;
      return t;
    };
    const mat = (p: THREE.MeshBasicMaterialParameters) => {
      const m = k(new THREE.MeshBasicMaterial({ toneMapped: false, ...p }));
      this.mats.push(m);
      return m;
    };
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => {
      const o = new THREE.Mesh(k(g), m);
      o.renderOrder = order;
      this.group.add(o);
      return o;
    };

    // пол: мрамор плиткой до горизонта (виден и перед срезанной стороной зала)
    const marble = tex("/room/marble.webp");
    marble.wrapS = marble.wrapT = THREE.RepeatWrapping;
    const Rf = Rw * 4;
    const tile = Rm * 0.9;
    marble.repeat.set((Rf * 2) / tile, (Rf * 2) / tile);
    mesh(new THREE.CircleGeometry(Rf, 96).rotateX(-Math.PI / 2).translate(0, yFloor - 0.006, 0), mat({ map: marble }));
    // медальон вокруг стола: края плавно растворяются в мраморе пола
    const fade = document.createElement("canvas");
    fade.width = fade.height = 256;
    const fx = fade.getContext("2d")!;
    const g = fx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.9, "#fff");
    g.addColorStop(1, "#000");
    fx.fillStyle = g;
    fx.fillRect(0, 0, 256, 256);
    mesh(
      new THREE.CircleGeometry(Rm, 160).rotateX(-Math.PI / 2).translate(0, yFloor - 0.003, 0),
      mat({ map: tex("/room/floor.webp"), alphaMap: k(new THREE.CanvasTexture(fade)), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
      -3,
    );

    // стены: ниши по кругу; высоту и число ниш подгоняет fit() под кадр
    this.wallTex = tex("/room/wall.webp");
    this.wallTex.wrapS = THREE.RepeatWrapping;
    this.wall = mesh(new THREE.CylinderGeometry(Rw, Rw, 1, 384, 1, true).translate(0, 0.5, 0), mat({ map: this.wallTex, side: THREE.BackSide }));
    this.wall.position.y = yFloor;
    // над карнизом — гладкая гипсовая стена до потолка
    this.plain = mat({ color: "#dcd2bf", side: THREE.BackSide });
    this.upper = mesh(new THREE.CylinderGeometry(Rw, Rw, 1, 192, 1, true).translate(0, 0.5, 0), this.plain);
    const ceil = mesh(new THREE.CircleGeometry(Rw, 96).rotateX(Math.PI / 2), this.plain);
    ceil.position.y = yFloor + Rw * 6;
    this.upper.scale.y = Rw * 6;
    this.fit(Rw * 0.8);

    this.fog = new THREE.Fog("#efe7da", Rw * 2, Rw * 8);
    this.fogTo.copy(this.fog.color);
  }

  /** высота ниш h (от пола до карниза): число ниш по кругу — чтобы ниша сохраняла пропорции */
  fit(h: number) {
    const n = Math.max(8, Math.min(28, Math.round((TAU * this.Rw) / (h * BAY))));
    // изнутри цилиндра картинка зеркальна — отрицательный повтор возвращает её как есть
    this.wallTex.repeat.set(-n, 1);
    this.wall.scale.y = h;
    this.upper.position.y = this.wall.position.y + h;
    this.bays = n;
    this.hb = h;
    this.placeUrns();
  }

  /** вазы с цветами (3D-модель) — грузятся отдельно, когда витрина уже на экране */
  loadUrns(url: string, onLoad: () => void) {
    this.loadGlb(url, (m) => {
      this.urn = m;
      this.placeUrns();
      onLoad();
    });
  }

  /**
   * Люстра над столом (3D-модель Higgsfield): центр — над столом, низ на высоте y, ширина w;
   * от неё вверх, к потолку, — тонкая золотая цепь. Люстра не вращается со столом.
   */
  loadChandelier(url: string, y: number, w: number, onLoad: () => void) {
    this.loadGlb(url, (m) => {
      const box = new THREE.Box3().setFromObject(m);
      const s = w / Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      m.scale.setScalar(s);
      m.position.y = y;
      this.group.add(m);
      const top = y + (box.max.y - box.min.y) * s;
      const chainM = new THREE.MeshStandardMaterial({ color: "#d2ad6a", metalness: 1, roughness: 0.25 });
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.006, w * 0.006, 1, 8).translate(0, 0.5, 0), chainM);
      chain.position.y = top - w * 0.02;
      chain.scale.y = this.yFloor + this.Rw * 6 - chain.position.y;
      this.keep.push(chain.geometry, chainM);
      this.group.add(chain);
      onLoad();
    });
  }

  /** модель GLB: низ — на y = 0, высота 1; материалы — в общий тон темы */
  private loadGlb(url: string, done: (m: THREE.Object3D) => void) {
    new GLTFLoader().load(url, (g) => {
      if (this.dead) return;
      const m = g.scene;
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.envMapIntensity = 1.3;
        mat.color.copy(this.tint);
        this.urnMats.push(mat);
        this.keep.push(mesh.geometry, mat);
        if (mat.map) this.keep.push(mat.map);
        if (mat.metalnessMap) this.keep.push(mat.metalnessMap);
      });
      const box = new THREE.Box3().setFromObject(m);
      const s = 1 / (box.max.y - box.min.y);
      m.scale.setScalar(s);
      m.position.y = -box.min.y * s;
      done(new THREE.Group().add(m));
    });
  }

  /** ваза — у каждой второй пилястры, лицом к столу, высотой ~0.4 ниши */
  private placeUrns() {
    if (!this.urn) return;
    this.urns.clear();
    const h = this.hb * 0.4;
    for (let k = 0; k < this.bays; k += 2) {
      const th = (k / this.bays) * TAU + TAU / this.bays;
      const u = this.urn.clone();
      u.scale.setScalar(h);
      u.position.set(Math.sin(th) * this.Rw * 0.9, this.yFloor, Math.cos(th) * this.Rw * 0.9);
      u.rotation.y = th + Math.PI;
      this.urns.add(u);
    }
  }

  /** дымка: начинается за столом, к дальней стене зала чуть светлеет */
  setFog(near: number, far: number) {
    this.fog.near = near;
    this.fog.far = far;
  }

  setDark(dark: boolean, instant = false) {
    const to = this.mats.map((m) => (m === this.plain ? new THREE.Color(dark ? "#3a3633" : "#dcd2bf") : new THREE.Color(dark ? "#5c5751" : "#ffffff")));
    this.fogTo.set(dark ? "#1c1a18" : "#efe7da");
    this.tintTo.set(dark ? "#5c5751" : "#ffffff");
    if (instant) {
      this.mats.forEach((m, i) => m.color.copy(to[i]));
      this.fog.color.copy(this.fogTo);
      this.tint.copy(this.tintTo);
      this.urnMats.forEach((x) => x.color.copy(this.tint));
      this.pal.t = 1;
      return;
    }
    this.fogFrom.copy(this.fog.color);
    this.tintFrom.copy(this.tint);
    this.pal = { t: 0, from: this.mats.map((m) => m.color.clone()), to };
  }

  get fading() {
    return this.pal.t < 1;
  }

  update(dt: number) {
    if (this.pal.t >= 1) return;
    this.pal.t = Math.min(1, this.pal.t + dt / 0.7);
    const e = this.pal.t * this.pal.t * (3 - 2 * this.pal.t);
    this.mats.forEach((m, i) => m.color.lerpColors(this.pal.from[i], this.pal.to[i], e));
    this.fog.color.lerpColors(this.fogFrom, this.fogTo, e);
    this.tint.lerpColors(this.tintFrom, this.tintTo, e);
    this.urnMats.forEach((x) => x.color.copy(this.tint));
  }

  dispose() {
    this.dead = true;
    this.keep.forEach((x) => x.dispose());
    this.group.clear();
  }
}
