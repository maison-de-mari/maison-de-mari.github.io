import * as THREE from "three";

/**
 * Стол-карусель витрины: круглый стол, который вместе с флаконами вращается на 360°.
 * Столешница — полированный кремовый мрамор с золотыми инкрустациями: кольцо по ряду флаконов и кольцо у края.
 * Каждый флакон стоит на своей подставке: низкая мраморная шайба с золотой кромкой и мягкой тенью на столе.
 * Под столешницей — гипсовый фриз с гирляндой роз и бантов (текстура Higgsfield, бесшовная), золотые пояса, цоколь.
 * Флаконы стоят на подставках по кругу радиуса R (верх подставки — y = 0).
 *
 * Снаружи то же устройство, что у прежнего подиума: точки на круге (place / at / theta), тема (setDark),
 * «касания» (ripple, hit, push) — у стола воды нет, они ничего не делают.
 */

const TAU = Math.PI * 2;

function radial(stops: [number, string][]) {
  const s = document.createElement("canvas");
  s.width = s.height = 256;
  const x = s.getContext("2d")!;
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(s);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class TurnTable {
  readonly group = new THREE.Group();
  /** то, что вращается вместе с кольцом (подставки следуют за флаконами сами) */
  private spinG = new THREE.Group();
  readonly ri: number;
  readonly ro: number;
  /** край столешницы и пол (низ цоколя) — по ним строится зал */
  readonly Rt: number;
  readonly yFloor: number;
  time = 0;
  readonly u = 0;
  readonly sigma = Math.PI;
  readonly phi = TAU;
  readonly rho: number;
  readonly zc = 0;
  private keep: { dispose(): void }[] = [];
  private stone: THREE.MeshStandardMaterial;
  private stand: THREE.MeshStandardMaterial;
  private frieze: THREE.MeshStandardMaterial;
  private plaster: THREE.MeshStandardMaterial;
  private shadow: THREE.MeshBasicMaterial;
  private dot: THREE.MeshBasicMaterial;
  private stands: THREE.InstancedMesh;
  private rims: THREE.InstancedMesh;
  private dots: THREE.InstancedMesh;
  private hs: number;
  private o = new THREE.Object3D();
  private pal = { t: 1, from: [] as THREE.Color[], to: [] as THREE.Color[] };

  constructor(opts: { R: number; half: number; bh: number; n: number; base: string; aniso: number; onLoad: () => void }) {
    const { R, half, bh, n } = opts;
    this.rho = R;
    this.ri = R - half;
    this.ro = R + half;
    const k = <T extends { dispose(): void }>(x: T) => (this.keep.push(x), x);
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = this.spinG, order = 0) => {
      const o = new THREE.Mesh(k(g), m);
      o.renderOrder = order;
      parent.add(o);
      return o;
    };
    this.group.add(this.spinG);

    const tex = (url: string, rx: number, ry: number) => {
      const t = k(new THREE.TextureLoader().load(`${opts.base}${url}`, opts.onLoad, undefined, opts.onLoad));
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = opts.aniso;
      return t;
    };

    // размеры: подставка hs, столешница slab, фриз Hd, цоколь
    const hs = (this.hs = Math.max(0.12, bh * 0.045));
    const Rt = (this.Rt = this.ro + 0.35);
    const slab = Math.max(0.24, bh * 0.08);
    const Rb = Rt - Math.max(0.2, bh * 0.06);
    const Hd = bh * 0.56;
    const plinthH = Math.max(0.22, bh * 0.075);
    const yTop = -hs;
    const yBody = yTop - slab - 0.04;
    const yFoot = yBody - Hd;
    const yFloor = (this.yFloor = yFoot - 0.08 - plinthH);

    // мрамор столешницы: плитка ~7 единиц
    const tile = 7;
    this.stone = k(
      new THREE.MeshStandardMaterial({ map: tex("/room/marble.webp", (Rt * 2) / tile, (Rt * 2) / tile), roughness: 0.22, metalness: 0, envMapIntensity: 0.85, fog: false }),
    );
    this.stand = k(new THREE.MeshStandardMaterial({ map: tex("/room/marble.webp", 0.35, 0.35), roughness: 0.12, envMapIntensity: 1.15, fog: false }));
    this.plaster = k(new THREE.MeshStandardMaterial({ color: "#efe6d8", roughness: 0.5, envMapIntensity: 1.1, fog: false }));
    const goldM = k(new THREE.MeshStandardMaterial({ color: "#d2ad6a", metalness: 1, roughness: 0.22, fog: false }));

    // столешница: мраморный круг, кромка вниз, золотой кант по краю
    const e = Math.min(0.08, slab * 0.35);
    mesh(new THREE.CircleGeometry(Rt - e, 192).rotateX(-Math.PI / 2).translate(0, yTop, 0), this.stone);
    const edge = [
      new THREE.Vector2(Rb - 0.02, yTop - slab),
      new THREE.Vector2(Rt - e * 0.6, yTop - slab),
      new THREE.Vector2(Rt, yTop - slab + e * 0.7),
      new THREE.Vector2(Rt, yTop - e * 0.9),
      new THREE.Vector2(Rt - e * 0.25, yTop - e * 0.25),
      new THREE.Vector2(Rt - e, yTop),
    ];
    mesh(new THREE.LatheGeometry(edge, 192), this.plaster);
    const torus = (r: number, y: number, t: number) => {
      const o = mesh(new THREE.TorusGeometry(r, t, 10, 256), goldM);
      o.rotation.x = Math.PI / 2;
      o.position.y = y;
    };
    torus(Rt - e * 0.15, yTop - e * 0.4, 0.035);
    torus(Rt + 0.005, yTop - slab * 0.62, 0.02);
    // латунные инкрустации в столешнице: по ряду флаконов (под подставками), у края и в середине.
    // Матовая латунь, не зеркальная: на плоском столе зеркальное золото отражает тёмные места окружения и выглядит пунктиром
    // поверх столешницы со сдвигом глубины — иначе на расстоянии кольца мерцают пунктиром (z-fighting)
    const brass = k(new THREE.MeshStandardMaterial({ color: "#c8a464", metalness: 0.35, roughness: 0.42, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    const inlay = (r: number, w: number) => mesh(new THREE.RingGeometry(r - w, r + w, 320).rotateX(-Math.PI / 2).translate(0, yTop + 0.012, 0), brass);
    inlay(R, 0.055);
    inlay(Rt - 0.34, 0.035);
    inlay(R * 0.62, 0.04);

    // фриз: гипсовая гирлянда роз и бантов по кругу (бесшовная плитка 825×640)
    const C = Math.max(10, Math.round((TAU * Rb) / ((Hd * 825) / 640)));
    this.frieze = k(new THREE.MeshStandardMaterial({ map: tex("/room/frieze.webp", C, 1), roughness: 0.62, envMapIntensity: 1.1, fog: false }));
    this.frieze.map!.wrapT = THREE.ClampToEdgeWrapping;
    const cyl = mesh(new THREE.CylinderGeometry(Rb, Rb, Hd, C * 10, 1, true), this.frieze);
    cyl.position.y = yBody - Hd / 2;
    torus(Rb + 0.015, yBody + 0.01, 0.045);
    torus(Rb + 0.015, yFoot - 0.02, 0.045);
    // низ столешницы над фризом
    mesh(new THREE.RingGeometry(Rb - 0.05, Rt - e * 0.6, 192).rotateX(Math.PI / 2).translate(0, yTop - slab, 0), this.plaster);
    mesh(new THREE.CylinderGeometry(Rb, Rb, yTop - slab - yBody, 192, 1, true).translate(0, (yTop - slab + yBody) / 2, 0), this.plaster);

    // цоколь: чуть шире фриза, скруглённый верх
    const pl = [
      new THREE.Vector2(Rb + 0.02, yFoot - 0.06),
      new THREE.Vector2(Rb + 0.09, yFoot - 0.09),
      new THREE.Vector2(Rb + 0.13, yFoot - 0.16),
      new THREE.Vector2(Rb + 0.13, yFloor + 0.03),
      new THREE.Vector2(Rb + 0.1, yFloor),
    ];
    mesh(new THREE.LatheGeometry(pl.reverse(), 192), this.plaster);
    torus(Rb + 0.135, yFloor + plinthH * 0.55, 0.018);
    mesh(new THREE.CircleGeometry(Rb, 96).rotateX(Math.PI / 2).translate(0, yFloor, 0), this.plaster);

    // мягкая тень стола на полу (не вращается)
    this.shadow = k(new THREE.MeshBasicMaterial({ map: k(radial([[0, "rgba(60,45,35,0.5)"], [0.74, "rgba(60,45,35,0.26)"], [1, "rgba(60,45,35,0)"]])), transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const sh = mesh(new THREE.PlaneGeometry(1, 1), this.shadow, this.group, -1);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = yFloor + 0.01;
    sh.scale.set((Rb + 0.13) * 2.5, (Rb + 0.13) * 2.5, 1);

    // подставки под флаконы: мраморная шайба (единичная, масштаб на флакон), золотая кромка, тень на столе
    const prof = [
      new THREE.Vector2(0, 1),
      new THREE.Vector2(0.9, 1),
      new THREE.Vector2(0.97, 0.94),
      new THREE.Vector2(1, 0.8),
      new THREE.Vector2(1, 0.12),
      new THREE.Vector2(1.04, 0),
    ];
    this.stands = new THREE.InstancedMesh(k(new THREE.LatheGeometry(prof.reverse(), 64)), this.stand, n);
    this.rims = new THREE.InstancedMesh(k(new THREE.TorusGeometry(1, 0.022, 8, 96)), goldM, n);
    this.dot = k(new THREE.MeshBasicMaterial({ map: k(radial([[0, "rgba(60,45,35,0.4)"], [0.6, "rgba(60,45,35,0.18)"], [1, "rgba(60,45,35,0)"]])), transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.dots = new THREE.InstancedMesh(k(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), this.dot, n);
    this.dots.renderOrder = -1;
    for (const m of [this.stands, this.rims, this.dots]) {
      m.frustumCulled = false; // границы — по одной копии в центре, иначе подставки пропадали бы
      this.group.add(m);
    }
  }

  /** стол поворачивается вместе с кольцом флаконов */
  spinTo(a: number) {
    this.spinG.rotation.y = a;
  }

  /** подставка флакона i — под его основанием (x, z), радиус r */
  setStand(i: number, x: number, z: number, r: number) {
    const o = this.o;
    const hs = this.hs;
    o.rotation.set(0, 0, 0);
    o.position.set(x, -hs, z);
    o.scale.set(r, hs, r);
    o.updateMatrix();
    this.stands.setMatrixAt(i, o.matrix);
    o.position.set(x, -hs * 0.06, z);
    o.rotation.set(Math.PI / 2, 0, 0);
    o.scale.setScalar(r * 0.935);
    o.updateMatrix();
    this.rims.setMatrixAt(i, o.matrix);
    o.rotation.set(0, 0, 0);
    o.position.set(x, -hs + 0.006, z);
    o.scale.set(r * 2.9, 1, r * 2.9);
    o.updateMatrix();
    this.dots.setMatrixAt(i, o.matrix);
    this.stands.instanceMatrix.needsUpdate = this.rims.instanceMatrix.needsUpdate = this.dots.instanceMatrix.needsUpdate = true;
  }

  // ───────────────────────── тема

  private targets() {
    return [this.stone.color, this.stand.color, this.frieze.color, this.plaster.color, this.shadow.color, this.dot.color];
  }

  /** светлая тема — кремовый мрамор и гипс; тёмная — те же камни в полутени (золото остаётся золотом) */
  setDark(dark: boolean, instant = false) {
    const hex = dark ? ["#6d6862", "#77726b", "#6a655f", "#5e5954", "#000000", "#000000"] : ["#ffffff", "#ffffff", "#ffffff", "#efe6d8", "#ffffff", "#ffffff"];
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
  setPetals(_on: boolean) {}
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

  theta(a: number) {
    return a;
  }

  /** точка стола: угол th, отступ от ряда флаконов d, высота y (0 — верх подставок) */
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
    this.stands.dispose();
    this.rims.dispose();
    this.dots.dispose();
    this.group.clear();
  }
}
