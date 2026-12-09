import * as THREE from "three";

/**
 * Подиум витрины — круглая гипсовая тумба с ящиками (как на картинке зала vitrina.png):
 * глянцевая кремовая столешница со скруглённым краем, под ней золотой пояс; по кругу — два ряда ящиков
 * (филёнки с тонкой золотой окантовкой и золотыми ручками-шариками); внизу золотой пояс и цоколь, под тумбой мягкая тень.
 * Флаконы стоят на столешнице по кругу радиуса R (верх столешницы — y = 0).
 *
 * Снаружи то же устройство, что у прежнего водяного кольца (LivingRing), — витрина пользуется им так же:
 * точки на круге (place / at / theta), тема (setDark), «касания» (ripple, hit, push) — у тумбы воды нет, они ничего не делают.
 * Отражений нет — тумба легче водяного канала: не нужен второй кадр на каждый кадр витрины.
 */

const TAU = Math.PI * 2;

/** один столбец ящиков: цвет (с запечённой светотенью филёнок) и карта металла (золотые линии) */
function drawerColumn(W: number, H: number, rows: number) {
  const col = document.createElement("canvas");
  const met = document.createElement("canvas");
  col.width = met.width = W;
  col.height = met.height = H;
  const c = col.getContext("2d")!;
  const m = met.getContext("2d")!;
  c.fillStyle = "#f1e9de";
  c.fillRect(0, 0, W, H);
  m.fillStyle = "#000";
  m.fillRect(0, 0, W, H);
  const gap = Math.round(W * 0.035); // шов между ящиками
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const x0 = gap;
    const y0 = Math.round(r * rh + gap);
    const w = W - gap * 2;
    const h = Math.round(rh - gap * 2);
    // шов: тень снизу и справа от соседнего ящика, светлая кромка сверху
    c.fillStyle = "rgba(120,98,76,0.35)";
    c.fillRect(x0 - gap, y0 - gap, w + gap * 2, gap);
    c.fillRect(x0 - gap, y0 - gap, gap, h + gap * 2);
    c.fillStyle = "rgba(120,98,76,0.18)";
    c.fillRect(x0 - gap, y0 + h, w + gap * 2, gap);
    // лицо ящика: чуть светлее сверху (свет сверху), темнее у низа
    const g = c.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, "#f8f2ea");
    g.addColorStop(0.55, "#f2eadf");
    g.addColorStop(1, "#e6dccf");
    c.fillStyle = g;
    c.fillRect(x0, y0, w, h);
    // кромки рамки: светлая верхняя и левая, тёмная нижняя и правая
    const e = Math.max(2, Math.round(W * 0.012));
    c.fillStyle = "rgba(255,255,255,0.75)";
    c.fillRect(x0, y0, w, e);
    c.fillRect(x0, y0, e, h);
    c.fillStyle = "rgba(110,88,66,0.32)";
    c.fillRect(x0, y0 + h - e, w, e);
    c.fillRect(x0 + w - e, y0, e, h);
    // внутренняя филёнка: утопленная рамка (тень сверху, свет снизу)
    const p = Math.round(Math.min(w, h) * 0.13);
    c.strokeStyle = "rgba(110,88,66,0.28)";
    c.lineWidth = e;
    c.strokeRect(x0 + p, y0 + p, w - p * 2, h - p * 2);
    c.strokeStyle = "rgba(255,255,255,0.6)";
    c.strokeRect(x0 + p + e, y0 + p + e, w - p * 2 - e * 2, h - p * 2 - e * 2);
    // тонкая золотая окантовка лица ящика
    const gl = Math.max(2, Math.round(W * 0.009));
    const q = Math.round(p * 0.45);
    c.strokeStyle = "#c9a463";
    c.lineWidth = gl;
    c.strokeRect(x0 + q, y0 + q, w - q * 2, h - q * 2);
    m.strokeStyle = "#fff";
    m.lineWidth = gl;
    m.strokeRect(x0 + q, y0 + q, w - q * 2, h - q * 2);
  }
  return { col, met };
}

/** мягкая круглая тень под тумбой */
function shadowTexture() {
  const s = document.createElement("canvas");
  s.width = s.height = 256;
  const x = s.getContext("2d")!;
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgba(70,55,45,0.42)");
  g.addColorStop(0.72, "rgba(70,55,45,0.22)");
  g.addColorStop(1, "rgba(70,55,45,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(s);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DrawerPedestal {
  readonly group = new THREE.Group();
  /** «ряд флаконов» ± полоса — как края канала у прежнего кольца (по ним витрина кадрирует телефон) */
  readonly ri: number;
  readonly ro: number;
  time = 0;
  /** тумба всегда круглая: те же поля, что у раскрываемого кольца, только неизменные */
  readonly u = 0;
  readonly sigma = Math.PI;
  readonly phi = TAU;
  readonly rho: number;
  readonly zc = 0;
  private keep: { dispose(): void }[] = [];
  private plaster: THREE.MeshStandardMaterial;
  private top: THREE.MeshStandardMaterial;
  private body: THREE.MeshStandardMaterial;
  private shadow: THREE.MeshBasicMaterial;
  private pal = { t: 1, from: [] as THREE.Color[], to: [] as THREE.Color[] };

  constructor(opts: { R: number; half: number; touch: boolean; bh: number }) {
    const { R, half, bh } = opts;
    this.rho = R;
    this.ri = R - half;
    this.ro = R + half;
    const k = <T extends { dispose(): void }>(x: T) => (this.keep.push(x), x);
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, order = 0) => {
      const o = new THREE.Mesh(k(g), m);
      o.renderOrder = order;
      this.group.add(o);
      return o;
    };

    // размеры: столешница чуть шире ряда флаконов, корпус ящиков утоплен под неё, цоколь чуть шире корпуса
    const Rt = this.ro + 0.3; // край столешницы
    const slab = Math.max(0.22, bh * 0.085); // толщина столешницы
    const Rb = Rt - Math.max(0.16, bh * 0.05); // корпус с ящиками
    const Hd = bh * 0.62; // высота ряда ящиков (два ряда)
    const plinthH = Math.max(0.2, bh * 0.07);
    const yBody = -slab - 0.05; // верх корпуса
    const yFoot = yBody - Hd; // низ корпуса
    const yFloor = yFoot - 0.06 - plinthH;

    this.top = k(new THREE.MeshStandardMaterial({ color: "#f6f0e7", roughness: 0.2, metalness: 0, envMapIntensity: 1.35 }));
    this.plaster = k(new THREE.MeshStandardMaterial({ color: "#f3ece2", roughness: 0.55, envMapIntensity: 1.2 }));
    const goldM = k(new THREE.MeshStandardMaterial({ color: "#c9a463", metalness: 1, roughness: 0.26 }));

    // столешница: ровный круг сверху, скруглённый край вниз, нижняя грань — до корпуса
    const e = Math.min(0.08, slab * 0.4);
    const topProf = [
      new THREE.Vector2(0, -slab),
      new THREE.Vector2(Rb - 0.02, -slab),
      new THREE.Vector2(Rt - e * 0.6, -slab),
      new THREE.Vector2(Rt, -slab + e * 0.7),
      new THREE.Vector2(Rt, -e * 0.9),
      new THREE.Vector2(Rt - e * 0.25, -e * 0.25),
      new THREE.Vector2(Rt - e, 0),
      new THREE.Vector2(0, 0),
    ];
    // верх — отдельно, глянцевый; кромка и низ — матовый гипс
    mesh(new THREE.CircleGeometry(Rt - e, 192).rotateX(-Math.PI / 2), this.top);
    mesh(new THREE.LatheGeometry(topProf.slice(1, 7), 192), this.plaster);
    // нижняя грань столешницы (видна изнутри кольца камере не бывает, но закрывает корпус сверху)
    mesh(new THREE.RingGeometry(Rb - 0.05, Rt - e * 0.6, 192).rotateX(Math.PI / 2).translate(0, -slab, 0), this.plaster);

    // золотой пояс под столешницей и над цоколем, тонкая нить по кромке столешницы
    const ring = (r: number, y: number, t: number) => {
      const o = mesh(new THREE.TorusGeometry(r, t, 10, 256), goldM);
      o.rotation.x = Math.PI / 2;
      o.position.y = y;
    };
    ring(Rb + 0.012, yBody + 0.01, 0.03);
    ring(Rb + 0.012, yFoot - 0.02, 0.03);
    ring(Rt - e * 0.1, -slab * 0.5, 0.012);

    // корпус с ящиками: цилиндр, текстура — один столбец ящиков, повторённый по кругу
    const rows = 2;
    // ящики крупные, как на картинке зала: ширина ящика ≈ 1.9 высоты корпуса
    const C = Math.max(8, Math.round((TAU * Rb) / (Hd * 1.9)));
    const W = 256;
    const H = Math.round((W * Hd) / ((TAU * Rb) / C));
    const { col, met } = drawerColumn(W, H, rows);
    const ct = k(new THREE.CanvasTexture(col));
    ct.colorSpace = THREE.SRGBColorSpace;
    const mt = k(new THREE.CanvasTexture(met));
    for (const t of [ct, mt]) {
      t.wrapS = THREE.RepeatWrapping;
      t.repeat.set(C, 1);
      t.anisotropy = 8;
    }
    this.body = k(new THREE.MeshStandardMaterial({ map: ct, metalnessMap: mt, metalness: 1, roughness: 0.42, envMapIntensity: 1.15 }));
    const cyl = mesh(new THREE.CylinderGeometry(Rb, Rb, Hd, C * 8, 1, true), this.body);
    cyl.position.y = yBody - Hd / 2;
    // днище и крышка корпуса — чтобы сквозь открытый цилиндр ничего не просвечивало
    mesh(new THREE.CircleGeometry(Rb, 96).rotateX(Math.PI / 2).translate(0, yFloor, 0), this.plaster);

    // ручки ящиков — золотые шарики на ножке-розетке, по центру каждого ящика
    const kr = Math.min(0.09, ((TAU * Rb) / C) * 0.06);
    const knob = k(new THREE.SphereGeometry(kr, 14, 10));
    const knobs = new THREE.InstancedMesh(knob, goldM, C * rows);
    const d = new THREE.Object3D();
    let n = 0;
    for (let c = 0; c < C; c++) {
      const th = ((c + 0.5) / C) * TAU;
      for (let r = 0; r < rows; r++) {
        const y = yBody - (Hd / rows) * (r + 0.5);
        d.position.set(Math.sin(th) * (Rb + kr * 0.7), y, Math.cos(th) * (Rb + kr * 0.7));
        d.updateMatrix();
        knobs.setMatrixAt(n++, d.matrix);
      }
    }
    knobs.frustumCulled = false; // границы у экземпляров — по одной ручке в центре, иначе ручки пропадали бы
    this.group.add(knobs);

    // цоколь: чуть шире корпуса, скруглённый верх
    const pl = [
      new THREE.Vector2(Rb + 0.02, yFoot - 0.05),
      new THREE.Vector2(Rb + 0.07, yFoot - 0.07),
      new THREE.Vector2(Rb + 0.1, yFoot - 0.12),
      new THREE.Vector2(Rb + 0.1, yFloor + 0.02),
      new THREE.Vector2(Rb + 0.08, yFloor),
    ];
    mesh(new THREE.LatheGeometry(pl.reverse(), 192), this.plaster); // снизу вверх — нормали наружу

    // мягкая тень на полу
    this.shadow = k(new THREE.MeshBasicMaterial({ map: k(shadowTexture()), transparent: true, depthWrite: false, toneMapped: false }));
    const sh = mesh(new THREE.PlaneGeometry(1, 1), this.shadow, -1);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = yFloor - 0.01;
    sh.scale.set((Rb + 0.1) * 2.6, (Rb + 0.1) * 2.6, 1);
  }

  // ───────────────────────── тема

  private targets() {
    return [this.top.color, this.plaster.color, this.body.color, this.shadow.color];
  }

  /** светлая тема — кремовый гипс; тёмная — графитовый камень (золото остаётся золотом) */
  setDark(dark: boolean, instant = false) {
    const hex = dark ? ["#4a4642", "#45413d", "#5c5853", "#000000"] : ["#f6f0e7", "#f3ece2", "#ffffff", "#ffffff"];
    const to = hex.map((h) => new THREE.Color(h));
    const cur = this.targets();
    if (instant) {
      cur.forEach((c, i) => c.copy(to[i]));
      this.pal.t = 1;
      return;
    }
    this.pal = { t: 0, from: cur.map((c) => c.clone()), to };
  }

  get fading() {
    return this.pal.t < 1;
  }

  /* eslint-disable @typescript-eslint/no-unused-vars -- заглушки с тем же видом, что у прежнего кольца */
  /** у тумбы нет лепестков и воды — для совместимости с прежним кольцом */
  setPetals(_on: boolean) {}
  setShape(_u: number, _sigma: number) {}
  mirror(_root: THREE.Object3D): THREE.Mesh[] {
    return [];
  }
  setSize(_w: number, _h: number, _scale = 0.5) {}
  ripple(_x: number, _z: number, _amp: number) {}
  push(_x: number, _z: number, _vx: number, _vz: number) {}
  hit(_ray: THREE.Ray, _out: THREE.Vector3): THREE.Vector3 | null {
    return null;
  }
  renderReflection(_renderer: THREE.WebGLRenderer, _camera: THREE.Camera) {}
  /* eslint-enable @typescript-eslint/no-unused-vars */

  thetaOfS(s: number) {
    return (s - 0.5) * TAU;
  }

  /** угол на круге (кольцо всегда круглое — совпадает с исходным) */
  theta(a: number) {
    return a;
  }

  /** точка тумбы: угол th, отступ от ряда флаконов d, высота y (0 — столешница) */
  at(th: number, d: number, y: number, out: THREE.Vector3) {
    const r = this.rho + d;
    return out.set(Math.sin(th) * r, y, Math.cos(th) * r);
  }

  place(a: number, d: number, y: number, out: THREE.Vector3) {
    return this.at(a, d, y, out);
  }

  update(dt: number, _ringVel: number, pace = 1) {
    this.time += dt * pace;
    if (this.pal.t < 1) {
      this.pal.t = Math.min(1, this.pal.t + dt / 0.7);
      const e = this.pal.t * this.pal.t * (3 - 2 * this.pal.t);
      this.targets().forEach((c, i) => c.lerpColors(this.pal.from[i], this.pal.to[i], e));
    }
  }

  dispose() {
    this.keep.forEach((x) => x.dispose());
    this.group.clear();
  }
}
