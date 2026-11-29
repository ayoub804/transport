"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";

/* ---------------------------------------------------------------------------
   Voxel transport diorama (original models): coach, taxi, train, plane, trees,
   clouds and confetti on a little road + rail platform. Every model is a list
   of colored boxes that get voxelized into unit cubes, then rendered with
   InstancedMesh. An inverted-hull pass adds a thick black comic outline.
   --------------------------------------------------------------------------- */

type Box = [number, number, number, number, number, number, string | null];
type Cell = [number, number, number, string];

const WINDOW = "#35e0ff";
const INK = "#16162a";
const STEEL = "#6b7399";

function voxelize(boxes: Box[]): Cell[] {
  const cells = new Map<string, Cell>();
  for (const [x0, y0, z0, x1, y1, z1, color] of boxes) {
    for (let x = x0; x < x1; x++) {
      for (let y = y0; y < y1; y++) {
        for (let z = z0; z < z1; z++) {
          const key = `${x},${y},${z}`;
          if (color === null) cells.delete(key);
          else cells.set(key, [x, y, z, color]);
        }
      }
    }
  }
  return [...cells.values()];
}

/* ---------- Models (forward = +x, wheels sit on y = 0) ---------- */

const BUS: Box[] = [
  [0, 1, 0, 12, 6, 5, "#ff2d55"],
  [0, 1, 0, 12, 2, 5, "#2b2f8f"],
  [0, 2, 0, 12, 3, 5, "#ffffff"],
  [0, 6, 0, 12, 7, 5, "#ffd60a"],
  [1, 3, 0, 3, 5, 1, WINDOW], [4, 3, 0, 6, 5, 1, WINDOW], [7, 3, 0, 9, 5, 1, WINDOW], [10, 3, 0, 11, 5, 1, WINDOW],
  [1, 3, 4, 3, 5, 5, WINDOW], [4, 3, 4, 6, 5, 5, WINDOW], [7, 3, 4, 9, 5, 5, WINDOW], [10, 3, 4, 11, 5, 5, WINDOW],
  [11, 3, 1, 12, 5, 4, WINDOW], [0, 3, 1, 1, 5, 4, WINDOW],
  [11, 5, 1, 12, 6, 4, INK],
  [11, 2, 0, 12, 3, 1, "#ffe14a"], [11, 2, 4, 12, 3, 5, "#ffe14a"],
  [0, 2, 0, 1, 3, 1, "#ff8a00"], [0, 2, 4, 1, 3, 5, "#ff8a00"],
  [4, 7, 1, 8, 8, 4, "#ffffff"],
  [2, 0, 0, 4, 1, 1, INK], [2, 0, 4, 4, 1, 5, INK], [8, 0, 0, 10, 1, 1, INK], [8, 0, 4, 10, 1, 5, INK],
];

const TAXI: Box[] = [
  [0, 1, 0, 8, 3, 4, "#ffd60a"],
  [2, 3, 0, 6, 4, 4, WINDOW],
  [2, 3, 0, 3, 4, 1, "#ffd60a"], [2, 3, 3, 3, 4, 4, "#ffd60a"], [5, 3, 0, 6, 4, 1, "#ffd60a"], [5, 3, 3, 6, 4, 4, "#ffd60a"],
  [2, 4, 0, 6, 5, 4, "#ffd60a"],
  [3, 5, 1, 5, 6, 3, "#ffffff"],
  ...Array.from({ length: 8 }, (_, x): Box[] => [
    [x, 2, 0, x + 1, 3, 1, x % 2 ? INK : "#ffd60a"],
    [x, 2, 3, x + 1, 3, 4, x % 2 ? INK : "#ffd60a"],
  ]).flat(),
  [1, 0, 0, 3, 1, 1, INK], [1, 0, 3, 3, 1, 4, INK], [5, 0, 0, 7, 1, 1, INK], [5, 0, 3, 7, 1, 4, INK],
  [7, 1, 0, 8, 2, 1, "#ffffff"], [7, 1, 3, 8, 2, 4, "#ffffff"],
  [0, 1, 0, 1, 2, 1, "#ff2d55"], [0, 1, 3, 1, 2, 4, "#ff2d55"],
];

const TRAIN: Box[] = [
  [0, 1, 0, 13, 5, 5, "#3d5bff"],
  [0, 1, 0, 13, 2, 5, "#ffd60a"],
  [0, 2, 0, 13, 3, 5, "#ff2e9a"],
  [1, 3, 0, 12, 4, 1, WINDOW], [1, 3, 4, 12, 4, 5, WINDOW],
  ...[3, 6, 9].flatMap((k): Box[] => [
    [k, 3, 0, k + 1, 4, 1, "#3d5bff"],
    [k, 3, 4, k + 1, 4, 5, "#3d5bff"],
  ]),
  [0, 5, 1, 13, 6, 4, "#e9f0ff"],
  [12, 4, 0, 13, 5, 5, null], [12, 5, 1, 13, 6, 4, null],
  [12, 2, 0, 13, 4, 5, "#ff7a1a"],
  [12, 3, 2, 13, 4, 3, "#ffffff"],
  [6, 6, 2, 7, 8, 3, INK], [5, 8, 1, 8, 9, 4, STEEL],
  [1, 0, 1, 4, 1, 4, INK], [9, 0, 1, 12, 1, 4, INK],
];

const PLANE: Box[] = [
  [0, 2, 3, 11, 4, 6, "#ffffff"],
  ...[3, 5, 7].flatMap((x): Box[] => [
    [x, 3, 3, x + 1, 4, 4, WINDOW],
    [x, 3, 5, x + 1, 4, 6, WINDOW],
  ]),
  [9, 3, 3, 10, 4, 6, WINDOW],
  [10, 2, 3, 11, 4, 6, "#ff2d55"],
  [4, 2, 0, 8, 3, 9, "#ff8a00"], [4, 2, 0, 6, 3, 1, "#ffd60a"], [4, 2, 8, 6, 3, 9, "#ffd60a"],
  [0, 4, 4, 3, 7, 5, "#ff2d55"],
  [0, 3, 1, 3, 4, 8, "#ff8a00"],
  [5, 1, 1, 7, 2, 2, STEEL], [5, 1, 7, 7, 2, 8, STEEL],
];

const TREE: Box[] = [
  [0, 0, 0, 1, 3, 1, "#8b5a2b"],
  [-1, 3, -1, 2, 6, 2, "#1fd070"], [0, 6, 0, 1, 7, 1, "#1fd070"],
  [-1, 4, -1, 0, 5, 0, "#ff7ac6"], [1, 5, 1, 2, 6, 2, "#ff7ac6"], [1, 3, -1, 2, 4, 0, "#ff7ac6"],
];

const SIGN: Box[] = [
  [0, 0, 0, 1, 7, 1, "#cfd6ee"],
  [-1, 7, 0, 2, 10, 1, "#ffd60a"],
  [0, 8, 0, 1, 9, 1, INK],
];

const CLOUD: Box[] = [
  [0, 0, 0, 6, 1, 3, "#ffffff"], [1, 1, 0, 5, 2, 3, "#ffffff"], [2, 2, 1, 4, 3, 2, "#f2f0ff"],
  [-1, 0, 1, 0, 1, 2, "#f2f0ff"], [6, 0, 1, 7, 1, 2, "#f2f0ff"],
];

function platformCells(): Cell[] {
  const cells: Cell[] = [];
  for (let x = -18; x <= 18; x++) {
    for (let z = -15; z <= 12; z++) {
      let color: string;
      if (z >= -6 && z <= 6) color = z === 0 && (x + 40) % 4 < 2 ? "#ffd60a" : "#39406e";
      else if (z === -7 || z === 7) color = "#eceaff";
      else if (z <= -9) color = z === -14 || z === -10 ? "#d9def5" : x % 2 === 0 ? "#8b5a2b" : "#d8c3a0";
      else color = (x + z) % 2 === 0 ? "#37e07c" : "#2fd172";
      cells.push([x, -1, z, color]);
      if (x === -18 || x === 18 || z === -15 || z === 12) cells.push([x, -2, z, "#7a4a2a"]);
    }
  }
  return cells;
}

/* ---------- Rendering helpers ---------- */

interface Ctx {
  cube: THREE.BoxGeometry;
  fillMat: THREE.MeshLambertMaterial;
  lineMat: THREE.MeshBasicMaterial;
  meshes: THREE.InstancedMesh[];
}

function hash3(x: number, y: number, z: number) {
  let h = Math.imul(x * 73856093 ^ y * 19349663 ^ z * 83492791, 2654435761);
  h ^= h >>> 15;
  return ((h >>> 0) % 1000) / 1000;
}

function makeVoxels(cells: Cell[], ctx: Ctx, options: { center?: boolean; outline?: boolean } = {}) {
  const group = new THREE.Group();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, , z] of cells) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z); }
  const cx = options.center === false ? 0 : Math.floor((minX + maxX) / 2);
  const cz = options.center === false ? 0 : Math.floor((minZ + maxZ) / 2);

  const fill = new THREE.InstancedMesh(ctx.cube, ctx.fillMat, cells.length);
  const line = options.outline === false ? null : new THREE.InstancedMesh(ctx.cube, ctx.lineMat, cells.length);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();

  cells.forEach(([x, y, z, hex], i) => {
    matrix.makeTranslation(x - cx, y, z - cz);
    fill.setMatrixAt(i, matrix);
    color.set(hex);
    color.offsetHSL(0, 0, (hash3(x, y, z) - 0.5) * 0.06);
    fill.setColorAt(i, color);
    if (line) {
      matrix.makeScale(1.2, 1.2, 1.2).setPosition(x - cx, y, z - cz);
      line.setMatrixAt(i, matrix);
    }
  });
  if (fill.instanceColor) fill.instanceColor.needsUpdate = true;
  fill.castShadow = true;
  fill.receiveShadow = true;
  fill.frustumCulled = false;
  ctx.meshes.push(fill);
  group.add(fill);
  if (line) { line.frustumCulled = false; ctx.meshes.push(line); group.add(line); }
  return group;
}

const smooth = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };

export function VoxelScene({ fallback = null, className = "" }: { fallback?: ReactNode; className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);

    const ctx: Ctx = {
      cube: new THREE.BoxGeometry(1, 1, 1),
      fillMat: new THREE.MeshLambertMaterial({ color: 0xffffff }),
      lineMat: new THREE.MeshBasicMaterial({ color: 0x0d1226, side: THREE.BackSide }),
      meshes: [],
    };

    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa7ff, 1.15));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.7);
    sun.position.set(18, 34, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -28; sun.shadow.camera.right = 28;
    sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 100;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    scene.add(sun);

    const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 200);
    camera.position.set(34, 28, 34);
    camera.lookAt(0, 4, -1);

    // Ground
    root.add(makeVoxels(platformCells(), ctx, { center: false }));

    // Props
    for (const [x, z] of [[-13, 10], [-4, 11], [9, 10], [15, 11], [-16, -8]] as const) {
      const tree = makeVoxels(voxelize(TREE), ctx);
      tree.position.set(x, 0, z);
      root.add(tree);
    }
    const sign = makeVoxels(voxelize(SIGN), ctx);
    sign.position.set(5, 0, 8);
    root.add(sign);

    // Vehicles
    const LIMIT = 18;
    const vehicles: { g: THREE.Group; vx: number; phase: number }[] = [];
    const addVehicle = (boxes: Box[], x: number, z: number, vx: number, rotY = 0) => {
      const outer = new THREE.Group();
      const model = makeVoxels(voxelize(boxes), ctx);
      model.rotation.y = rotY;
      outer.add(model);
      outer.position.set(x, 0, z);
      root.add(outer);
      vehicles.push({ g: outer, vx, phase: Math.random() * 6 });
    };
    addVehicle(BUS, -4, -3, 3.2);
    addVehicle(TAXI, 8, 3, -5, Math.PI);
    addVehicle(TRAIN, -8, -12, 8);

    // Plane
    const planeOuter = new THREE.Group();
    const planeInner = new THREE.Group();
    planeInner.add(makeVoxels(voxelize(PLANE), ctx));
    planeInner.rotation.x = 0.3;
    planeOuter.add(planeInner);
    root.add(planeOuter);

    // Clouds
    const clouds = [[-14, 19, -10, 0.9], [6, 22, 8, 0.6], [16, 18, -4, 0.75]].map(([x, y, z, vx]) => {
      const cloud = makeVoxels(voxelize(CLOUD), ctx);
      cloud.position.set(x, y, z);
      root.add(cloud);
      return { g: cloud, vx };
    });

    // Confetti
    const confettiColors = ["#ff2d55", "#ffd60a", "#35e0ff", "#7b2cff", "#19e58a", "#ff8a00", "#ff2e9a"];
    const CONFETTI = 36;
    const confetti = new THREE.InstancedMesh(ctx.cube, ctx.fillMat, CONFETTI);
    confetti.frustumCulled = false;
    const bits = Array.from({ length: CONFETTI }, (_, i) => {
      confetti.setColorAt(i, new THREE.Color(confettiColors[i % confettiColors.length]));
      return { a: Math.random() * Math.PI * 2, r: 12 + Math.random() * 14, h: 5 + Math.random() * 14, s: 0.35 + Math.random() * 0.4, v: 0.15 + Math.random() * 0.25, spin: Math.random() * 3 };
    });
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
    ctx.meshes.push(confetti);
    root.add(confetti);
    const dummy = new THREE.Object3D();

    const pointer = { x: 0, tx: 0 };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function update(t: number, dt: number) {
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
      root.rotation.y = -0.12 + (reduced ? 0 : Math.sin(t * 0.25) * 0.22) + pointer.x * 0.3;

      for (const v of vehicles) {
        v.g.position.x += v.vx * dt;
        if (v.g.position.x > LIMIT) v.g.position.x = -LIMIT;
        if (v.g.position.x < -LIMIT) v.g.position.x = LIMIT;
        v.g.scale.setScalar(Math.max(0.001, smooth((LIMIT - Math.abs(v.g.position.x)) / 5)));
        v.g.position.y = reduced ? 0 : Math.abs(Math.sin(t * 7 + v.phase)) * 0.1;
      }

      const a = t * 0.32;
      planeOuter.position.set(Math.cos(a) * 13, 15 + Math.sin(t * 1.1) * 0.7, Math.sin(a) * 9 - 3);
      planeOuter.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));

      for (const c of clouds) {
        c.g.position.x += c.vx * dt;
        if (c.g.position.x > 26) c.g.position.x = -26;
      }

      bits.forEach((b, i) => {
        const ang = b.a + t * b.v;
        dummy.position.set(Math.cos(ang) * b.r, b.h + Math.sin(t * 1.3 + i) * 0.8, Math.sin(ang) * b.r * 0.75);
        dummy.rotation.set(t * b.spin, t * b.spin * 0.7, 0);
        dummy.scale.setScalar(b.s);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
    }

    function resize() {
      const w = Math.max(1, host!.clientWidth);
      const h = Math.max(1, host!.clientHeight);
      renderer.setSize(w, h, false);
      const aspect = w / h;
      const viewH = Math.max(36, 46 / aspect);
      camera.left = (-viewH * aspect) / 2;
      camera.right = (viewH * aspect) / 2;
      camera.top = viewH / 2;
      camera.bottom = -viewH / 2;
      camera.updateProjectionMatrix();
    }

    let raf = 0;
    let visible = true;
    let t = 0;
    let last = performance.now();
    function loop(now: number) {
      raf = requestAnimationFrame(loop);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      update(t, dt);
      renderer.render(scene, camera);
    }

    resize();
    if (reduced) { update(0, 0); renderer.render(scene, camera); }
    else raf = requestAnimationFrame(loop);

    const resizeObserver = new ResizeObserver(() => { resize(); if (reduced) renderer.render(scene, camera); });
    resizeObserver.observe(host);
    const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    intersection.observe(host);
    const onPointer = (event: PointerEvent) => { pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2; };
    window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener("pointermove", onPointer);
      ctx.meshes.forEach((mesh) => mesh.dispose());
      ctx.cube.dispose();
      ctx.fillMat.dispose();
      ctx.lineMat.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  if (failed) return <>{fallback}</>;
  return <div ref={hostRef} className={`voxel-scene ${className}`} aria-hidden="true" />;
}
