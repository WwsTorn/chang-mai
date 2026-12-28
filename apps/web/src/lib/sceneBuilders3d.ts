import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ChecklistStep, FurnitureCategory } from "@chang-mai/shared";
import { createCalloutSprite } from "./textures3d";

export interface AnimatedPart3D {
  group: THREE.Group;
  restPos: THREE.Vector3;
  entryOffset: THREE.Vector3;
  laminateOffset: THREE.Vector3;
  /** Minimum stage number at which this part is visible (0 = laminate, 1..4 = build steps, 5 = complete). */
  appearAtStage: number;
  /** Optional stage numbers where this part should stay hidden (e.g. sides during glue_frame). */
  hiddenInStages?: number[];
  /** Stage number when slide-in entry animation should play (defaults to appearAtStage). */
  enterAtStage?: number;
}

export interface AnimatedFastener3D {
  mesh: THREE.Object3D;
  spinTarget?: THREE.Object3D;
  restPos: THREE.Vector3;
  driveOffset: THREE.Vector3;
  stage: number;
}

export interface AnimatedGlue3D {
  mesh: THREE.Mesh;
  stage: number;
}

export interface AnimatedCallout3D {
  sprite: THREE.Sprite;
  minStage: number;
}

export interface BuilderMaterials {
  woodMainMat: THREE.MeshStandardMaterial;
  woodSideMat: THREE.MeshStandardMaterial;
  woodBackMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  screwMat: THREE.MeshStandardMaterial;
  slotMat: THREE.MeshStandardMaterial;
  holeMat: THREE.MeshStandardMaterial;
  glueMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
}

export interface BuilderDimensions {
  W: number;
  D: number;
  H: number;
  sideThickMm: number;
  backThickMm: number;
  screwsPerEdge: number;
}

export interface ProceduralSceneBuild {
  parts: AnimatedPart3D[];
  fasteners: AnimatedFastener3D[];
  glue: AnimatedGlue3D[];
  callouts: AnimatedCallout3D[];
}

export function makeBoard(
  w: number,
  h: number,
  d: number,
  mat: THREE.MeshStandardMaterial,
  edgeMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const radius = Math.min(0.0018, w / 6, h / 6, d / 6);
  const geo = new RoundedBoxGeometry(w, h, d, 2, radius);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const boxRef = new THREE.BoxGeometry(w, h, d);
  const edges = new THREE.EdgesGeometry(boxRef);
  boxRef.dispose();
  const line = new THREE.LineSegments(edges, edgeMat);
  group.add(line);
  return group;
}

/** Realistic wood screw with pointed tip, thread rings, countersunk head, and Phillips cross slot. */
export function makeScrewPin(
  length: number,
  direction: THREE.Vector3,
  mat: THREE.MeshStandardMaterial,
  slotMat: THREE.MeshStandardMaterial
): { mesh: THREE.Group; spinTarget: THREE.Group } {
  const outer = new THREE.Group();
  const spinTarget = new THREE.Group();

  const shankLen = length * 0.78;
  const tipLen = length * 0.22;
  const headH = 0.0055;

  // Main shank
  const shank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0026, shankLen, 12),
    mat
  );
  shank.position.y = tipLen / 2;
  spinTarget.add(shank);

  // Subtle thread rings
  const ringGeo = new THREE.TorusGeometry(0.0033, 0.00055, 6, 12);
  const ringCount = 6;
  for (let i = 0; i < ringCount; i++) {
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -length * 0.24 + (i / ringCount) * shankLen * 0.72;
    spinTarget.add(ring);
  }

  // Tapered pointed tip (pointing down -Y before rotation)
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0026, tipLen, 12), mat);
  tip.rotation.x = Math.PI;
  tip.position.y = -length / 2 + tipLen / 2;
  spinTarget.add(tip);

  // Countersunk bugle head
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.003, headH, 16),
    mat
  );
  head.position.y = length / 2 - headH * 0.35;
  spinTarget.add(head);

  // Phillips cross slot on head top
  const slotY = length / 2 + headH * 0.16;
  const slotA = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.0012, 0.0019), slotMat);
  slotA.position.y = slotY;
  const slotB = new THREE.Mesh(new THREE.BoxGeometry(0.0019, 0.0012, 0.0095), slotMat);
  slotB.position.y = slotY;
  spinTarget.add(slotA, slotB);

  outer.add(spinTarget);
  const outDir = direction.clone().normalize().negate();
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return { mesh: outer, spinTarget };
}

/** Countersunk pilot hole decal mounted directly on wood face. */
function makeCountersinkHole(
  outNormal: THREE.Vector3,
  holeMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const bevel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0072, 0.0072, 0.0008, 16),
    holeMat
  );
  g.add(bevel);
  g.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      outNormal.clone().normalize()
    )
  );
  return g;
}

/** Rounded translucent glue bead along wood edge. */
function makeGlueBead(
  length: number,
  axis: "z" | "x",
  mat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(0.0042, Math.max(0.02, length - 0.016), 6, 12);
  const mesh = new THREE.Mesh(geo, mat);
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  else mesh.rotation.z = Math.PI / 2;
  return mesh;
}

export function makeLBracket(
  armLen: number,
  width: number,
  thick: number,
  metalMat: THREE.MeshStandardMaterial
): THREE.Group {
  const g = new THREE.Group();
  const vertical = new THREE.Mesh(new THREE.BoxGeometry(width, armLen, thick), metalMat);
  vertical.position.set(0, -armLen / 2, -armLen / 2 + thick / 2);
  vertical.castShadow = true;
  const horizontal = new THREE.Mesh(new THREE.BoxGeometry(width, thick, armLen), metalMat);
  horizontal.position.set(0, -thick / 2, 0);
  horizontal.castShadow = true;
  g.add(vertical, horizontal);
  return g;
}

export function getEdgeZOffsets(depthM: number, count: number): number[] {
  const margin = Math.min(0.06, depthM * 0.2);
  if (count <= 2) return [-depthM / 2 + margin, depthM / 2 - margin];
  return [-depthM / 2 + margin, 0, depthM / 2 - margin];
}

/** Maps a checklist step to numeric 3D stage: 0 = laminate, 1..4 = assembly progression, 5 = complete. */
export function resolveStepVisualStage(
  _category: FurnitureCategory,
  isOpenCabinet: boolean,
  step: ChecklistStep | undefined,
  stepIndex: number,
  totalSteps: number
): number {
  const explicit = step?.assembly3d?.stage;
  if (explicit === "laminate") return 0;
  if (explicit === "glue_frame") return 1;
  if (explicit === "assemble_frame") return 2;
  if (explicit === "install_shelf") return 3;
  if (explicit === "install_back") return 4;
  if (explicit === "complete") return 5;

  if (isOpenCabinet) {
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    if (stepIndex === 2) return 3;
    if (stepIndex >= totalSteps - 1) return 5;
    return 4;
  }

  if (stepIndex === 0) return 1;
  if (stepIndex >= totalSteps - 1) return 5;
  if (step?.phase === "sand" || step?.phase === "finish") return 5;
  if (stepIndex === 1) return 2;
  if (stepIndex === 2) return 3;
  return 4;
}

function addPart(
  parts: AnimatedPart3D[],
  group: THREE.Group,
  rootGroup: THREE.Group,
  entryOffset: THREE.Vector3,
  laminateOffset: THREE.Vector3,
  appearAtStage: number,
  hiddenInStages?: number[],
  enterAtStage?: number
) {
  rootGroup.add(group);
  parts.push({
    group,
    restPos: group.position.clone(),
    entryOffset,
    laminateOffset,
    appearAtStage,
    hiddenInStages,
    enterAtStage,
  });
}

function addScrew(
  fasteners: AnimatedFastener3D[],
  rootGroup: THREE.Group,
  length: number,
  pos: THREE.Vector3,
  driveDir: THREE.Vector3,
  driveDistance: number,
  stage: number,
  mat: THREE.MeshStandardMaterial,
  slotMat: THREE.MeshStandardMaterial
) {
  const { mesh, spinTarget } = makeScrewPin(length, driveDir, mat, slotMat);
  mesh.position.copy(pos);
  rootGroup.add(mesh);
  fasteners.push({
    mesh,
    spinTarget,
    restPos: pos.clone(),
    driveOffset: driveDir.clone().normalize().multiplyScalar(-driveDistance),
    stage,
  });
}

/** 1. Open Storage Cabinet (5-sided open box with high detail, pilot holes, glue beads, and callouts). */
export function buildOpenCabinet3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, sideThickMm, backThickMm, screwsPerEdge } = dims;
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];

  const t = sideThickMm / 1000;
  const tBack = backThickMm / 1000;
  const recess = 0.01;
  const seam = 0.0005; // crisp real-world shadow line between boards
  const innerW = Math.max(0.05, W - 2 * t - seam * 2);
  const innerH = Math.max(0.05, H - 2 * t - seam * 2);
  const shelfD = Math.max(0.05, D - tBack - recess);
  const shelfZ = (tBack + recess) / 2;
  const backZ = -D / 2 + recess + tBack / 2;

  const leftSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, 0);

  const rightSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, 0);

  // Countersunk pilot holes mounted directly onto side boards (slide in with sides)
  const frameZOffsets = getEdgeZOffsets(D, screwsPerEdge);
  const shelfZOffsets = getEdgeZOffsets(shelfD, screwsPerEdge);
  for (const fy of [-H / 2 + t / 2, H / 2 - t / 2]) {
    for (const fz of frameZOffsets) {
      const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      hL.position.set(-t / 2 - 0.0004, fy, fz);
      leftSide.add(hL);

      const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      hR.position.set(t / 2 + 0.0004, fy, fz);
      rightSide.add(hR);
    }
  }
  for (const sz of shelfZOffsets) {
    const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
    hL.position.set(-t / 2 - 0.0004, 0, shelfZ + sz);
    leftSide.add(hL);

    const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
    hR.position.set(t / 2 + 0.0004, 0, shelfZ + sz);
    rightSide.add(hR);
  }
  for (const by of [-H * 0.25, H * 0.25]) {
    const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
    hL.position.set(-t / 2 - 0.0004, by, backZ);
    leftSide.add(hL);

    const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
    hR.position.set(t / 2 + 0.0004, by, backZ);
    rightSide.add(hR);
  }

  // enterAtStage: 2 guarantees smooth slide-in when advancing from Step 1 (glue) -> Step 2 (assemble)
  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.30, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0, [1], 2);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.30, 0, 0), new THREE.Vector3(0.18, 0, 0), 0, [1], 2);

  const topBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, H - t / 2, 0);
  addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.16, 0), 0);

  const bottomBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, t / 2, 0);
  addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.12, 0), 0);

  const midShelf = makeBoard(innerW, t, shelfD, mats.woodMainMat, mats.edgeMat);
  midShelf.position.set(0, H / 2, shelfZ);
  addPart(parts, midShelf, rootGroup, new THREE.Vector3(0, 0, 0.34), new THREE.Vector3(0, 0, 0.2), 3, [1, 2], 3);

  const backPanel = makeBoard(innerW, innerH, tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, H / 2, backZ);
  addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.35), new THREE.Vector3(0, 0, -0.22), 4, [1, 2, 3], 4);

  // Rounded glue beads on top/bottom edges (Step 1: glue_frame)
  for (const [gx, gy] of [
    [-innerW / 2 - 0.002, H - t / 2],
    [innerW / 2 + 0.002, H - t / 2],
    [-innerW / 2 - 0.002, t / 2],
    [innerW / 2 + 0.002, t / 2],
  ] as Array<[number, number]>) {
    const bead = makeGlueBead(D * 0.9, "z", mats.glueMat.clone());
    bead.position.set(gx, gy, 0);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });
  }

  // Rounded glue beads on middle shelf edges (Step 3: install_shelf)
  for (const gx of [-innerW / 2 - 0.002, innerW / 2 + 0.002]) {
    const bead = makeGlueBead(shelfD * 0.88, "z", mats.glueMat.clone());
    bead.position.set(gx, H / 2, shelfZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 3 });
  }

  // Frame screws (drive into left/right side pilot holes during Step 2)
  for (const fy of [t / 2, H - t / 2]) {
    for (const fz of frameZOffsets) {
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.022, fy, fz), new THREE.Vector3(1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.022, fy, fz), new THREE.Vector3(-1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
    }
  }
  // Middle shelf screws (Step 3)
  for (const sz of shelfZOffsets) {
    addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.022, H / 2, shelfZ + sz), new THREE.Vector3(1, 0, 0), 0.09, 3, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.022, H / 2, shelfZ + sz), new THREE.Vector3(-1, 0, 0), 0.09, 3, mats.screwMat, mats.slotMat);
  }
  // Back panel perimeter nails/screws + rear shelf nails (Step 4)
  for (const by of [H * 0.25, H * 0.75]) {
    addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(-W / 2 + 0.016, by, backZ), new THREE.Vector3(1, 0, 0), 0.075, 4, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(W / 2 - 0.016, by, backZ), new THREE.Vector3(-1, 0, 0), 0.075, 4, mats.screwMat, mats.slotMat);
  }
  for (const rx of [-innerW * 0.3, innerW * 0.3]) {
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(rx, H / 2, backZ + 0.016), new THREE.Vector3(0, 0, 1), 0.095, 4, mats.screwMat, mats.slotMat);
  }

  // 3D Dimension callout sprites
  const midCm = ((H * 100) / 2).toFixed(1).replace(/\.0$/, "");
  const shelfCallout = createCalloutSprite(`H/2 = ${midCm} cm`);
  shelfCallout.position.set(W / 2 + 0.11, H / 2, shelfZ);
  rootGroup.add(shelfCallout);
  callouts.push({ sprite: shelfCallout, minStage: 3 });

  const recessCallout = createCalloutSprite("เว้นถอย 1 cm");
  recessCallout.position.set(0, H * 0.8, -D / 2 - 0.06);
  rootGroup.add(recessCallout);
  callouts.push({ sprite: recessCallout, minStage: 4 });

  return { parts, fasteners, glue, callouts };
}

/** 2. Wall Shelf (2 shelves + 4 L-brackets). */
export function buildWallShelf3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];

  const t = 0.02;
  const topY = H - t / 2;
  const botY = Math.min(H * 0.42, H - 0.14);
  const arm = Math.min(0.14, D * 0.72, botY * 0.78);
  const bracketXs = [-W * 0.34, W * 0.34];

  const topShelf = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  topShelf.position.set(0, topY, 0);
  addPart(parts, topShelf, rootGroup, new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(0, 0.14, 0), 0);

  const botShelf = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  botShelf.position.set(0, botY, 0);
  addPart(parts, botShelf, rootGroup, new THREE.Vector3(0, -0.14, 0), new THREE.Vector3(0, -0.12, 0), 0);

  const wallMat = mats.woodBackMat.clone();
  wallMat.transparent = true;
  wallMat.opacity = 0.16;
  const wallGroup = new THREE.Group();
  wallGroup.add(new THREE.Mesh(new THREE.BoxGeometry(W * 1.18, H * 1.15, 0.012), wallMat));
  wallGroup.position.set(0, H / 2, -D / 2 - 0.008);
  addPart(parts, wallGroup, rootGroup, new THREE.Vector3(0, 0, -0.18), new THREE.Vector3(0, 0, -0.18), 4);

  for (const sy of [topY - t / 2, botY - t / 2]) {
    for (const bx of bracketXs) {
      const br = makeLBracket(arm, 0.022, 0.006, mats.metalMat);
      br.position.set(bx, sy, -D / 2 + arm / 2);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.16, -0.06), new THREE.Vector3(0, -0.12, 0), 4);

      addScrew(fasteners, rootGroup, 0.032, new THREE.Vector3(bx, sy - arm * 0.6, -D / 2 + 0.014), new THREE.Vector3(0, 0, -1), 0.07, 4, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.026, new THREE.Vector3(bx, sy - 0.01, -D / 2 + arm * 0.65), new THREE.Vector3(0, 1, 0), 0.06, 4, mats.screwMat, mats.slotMat);
    }
  }

  return { parts, fasteners, glue, callouts };
}

/** 3. Solid Wood Bench (seat + 2 inset panel legs + center stretcher + 4 L-brackets). */
export function buildWoodBench3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];

  const t = 0.025;
  const legH = Math.max(0.15, H - t);
  const legD = D * 0.88;
  const legInsetX = W * 0.12;
  const legX = W / 2 - legInsetX;
  const stretcherW = Math.max(0.12, 2 * legX - t);
  const stretcherH = Math.min(0.09, legH * 0.25);
  const stretcherY = legH * 0.45;

  const leftLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  leftLeg.position.set(-legX, legH / 2, 0);
  addPart(parts, leftLeg, rootGroup, new THREE.Vector3(-0.24, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0);

  const rightLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  rightLeg.position.set(legX, legH / 2, 0);
  addPart(parts, rightLeg, rootGroup, new THREE.Vector3(0.24, 0, 0), new THREE.Vector3(0.18, 0, 0), 0);

  const stretcher = makeBoard(stretcherW, stretcherH, t, mats.woodBackMat, mats.edgeMat);
  stretcher.position.set(0, stretcherY, 0);
  addPart(parts, stretcher, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.12, 0), 2);

  const seat = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  seat.position.set(0, H - t / 2, 0);
  addPart(parts, seat, rootGroup, new THREE.Vector3(0, 0.26, 0), new THREE.Vector3(0, 0.18, 0), 3);

  for (const gx of [-stretcherW / 2 - 0.002, stretcherW / 2 + 0.002]) {
    const bead = makeGlueBead(stretcherH * 0.85, "z", mats.glueMat.clone());
    bead.rotation.set(0, 0, 0);
    bead.position.set(gx, stretcherY, 0);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 2 });
  }

  for (const sy of [stretcherY - stretcherH * 0.22, stretcherY + stretcherH * 0.22]) {
    addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(-legX - t / 2 + 0.02, sy, 0), new THREE.Vector3(1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(legX + t / 2 - 0.02, sy, 0), new THREE.Vector3(-1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
  }

  for (const sx of [-legX + t / 2 + 0.025, legX - t / 2 - 0.025]) {
    for (const sz of [-legD * 0.28, legD * 0.28]) {
      const br = makeLBracket(0.05, 0.024, 0.005, mats.metalMat);
      br.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      br.position.set(sx, legH, sz);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, -0.08, 0), 3);

      addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(sx, legH - 0.01, sz), new THREE.Vector3(0, 1, 0), 0.06, 3, mats.screwMat, mats.slotMat);
    }
  }

  return { parts, fasteners, glue, callouts };
}

/** 4. Work Desk with Drawer (tabletop + 2 leg panels + modesty panel + drawer box + slides). */
export function buildDesk3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H } = dims;
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];

  const tTop = 0.02;
  const t = 0.015;
  const legH = Math.max(0.25, H - tTop);
  const legD = D * 0.93;
  const legX = W / 2 - t / 2;
  const innerW = Math.max(0.15, W - 2 * t);
  const modestyH = legH * 0.44;
  const modestyY = legH - modestyH / 2;
  const modestyZ = -legD / 2 + t / 2 + 0.02;

  const drW = Math.min(0.45, innerW * 0.39);
  const drH = Math.min(0.13, legH * 0.19);
  const drD = Math.min(0.4, legD * 0.72);
  const drX = W / 2 - t - drW / 2 - 0.02;
  const drY = legH - drH / 2 - 0.02;
  const drZ = legD / 2 - drD / 2;

  const leftLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  leftLeg.position.set(-legX, legH / 2, 0);
  addPart(parts, leftLeg, rootGroup, new THREE.Vector3(-0.26, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0);

  const rightLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  rightLeg.position.set(legX, legH / 2, 0);
  addPart(parts, rightLeg, rootGroup, new THREE.Vector3(0.26, 0, 0), new THREE.Vector3(0.18, 0, 0), 0);

  const modesty = makeBoard(innerW, modestyH, t, mats.woodBackMat, mats.edgeMat);
  modesty.position.set(0, modestyY, modestyZ);
  addPart(parts, modesty, rootGroup, new THREE.Vector3(0, 0, -0.28), new THREE.Vector3(0, 0, -0.18), 2);

  const drawerGroup = new THREE.Group();
  const drFront = makeBoard(drW, drH, t, mats.woodMainMat, mats.edgeMat);
  drFront.position.set(0, 0, drD / 2 - t / 2);
  const drBack = makeBoard(drW - 2 * t, drH * 0.78, t, mats.woodBackMat, mats.edgeMat);
  drBack.position.set(0, -drH * 0.05, -drD / 2 + t / 2);
  const drSideL = makeBoard(t, drH * 0.78, drD - t, mats.woodBackMat, mats.edgeMat);
  drSideL.position.set(-drW / 2 + t / 2, -drH * 0.05, -t / 2);
  const drSideR = makeBoard(t, drH * 0.78, drD - t, mats.woodBackMat, mats.edgeMat);
  drSideR.position.set(drW / 2 - t / 2, -drH * 0.05, -t / 2);
  const drBot = makeBoard(drW - t, 0.006, drD - t, mats.woodBackMat, mats.edgeMat);
  drBot.position.set(0, -drH * 0.42, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(drW * 0.28, 0.012, 0.018), mats.metalMat);
  handle.position.set(0, 0, drD / 2 + 0.012);
  drawerGroup.add(drFront, drBack, drSideL, drSideR, drBot, handle);
  drawerGroup.position.set(drX, drY, drZ);
  addPart(parts, drawerGroup, rootGroup, new THREE.Vector3(0, 0, 0.36), new THREE.Vector3(0, -0.1, 0.22), 3);

  for (const rx of [drX - drW / 2 - 0.006, drX + drW / 2 + 0.006]) {
    const rail = new THREE.Group();
    rail.add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.026, drD * 0.92), mats.metalMat));
    rail.position.set(rx, drY - drH * 0.08, drZ);
    addPart(parts, rail, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, 0, 0.16), 3);
  }

  const tabletop = makeBoard(W, tTop, D, mats.woodMainMat, mats.edgeMat);
  tabletop.position.set(0, H - tTop / 2, 0);
  addPart(parts, tabletop, rootGroup, new THREE.Vector3(0, 0.28, 0), new THREE.Vector3(0, 0.2, 0), 4);

  for (const gx of [-innerW / 2 - 0.002, innerW / 2 + 0.002]) {
    const bead = makeGlueBead(modestyH * 0.85, "z", mats.glueMat.clone());
    bead.rotation.set(0, 0, 0);
    bead.position.set(gx, modestyY, modestyZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 2 });
  }

  for (const sy of [modestyY - modestyH * 0.3, modestyY + modestyH * 0.3]) {
    addScrew(fasteners, rootGroup, 0.045, new THREE.Vector3(-legX + 0.015, sy, modestyZ), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.045, new THREE.Vector3(legX - 0.015, sy, modestyZ), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat, mats.slotMat);
  }

  for (const tx of [-legX, legX]) {
    for (const tz of [-legD * 0.28, legD * 0.28]) {
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(tx, H - tTop - 0.012, tz), new THREE.Vector3(0, 1, 0), 0.07, 4, mats.screwMat, mats.slotMat);
    }
  }

  return { parts, fasteners, glue, callouts };
}

/** 5. Two-Door Storage Cabinet (carcass + middle shelf + 6mm back + 2 doors + cup hinges & handles). */
export function buildDoubleDoorCabinet3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, screwsPerEdge } = dims;
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];
  const callouts: AnimatedCallout3D[] = [];

  const t = 0.015;
  const tBack = 0.006;
  const innerW = Math.max(0.08, W - 2 * t);
  const innerH = Math.max(0.08, H - 2 * t);
  const carcassD = Math.max(0.1, D - t - tBack);
  const carcassZ = -t / 2 + tBack / 2;
  const backZ = carcassZ - carcassD / 2 - tBack / 2;
  const doorW = Math.max(0.05, W / 2 - 0.004);
  const doorZ = D / 2 - t / 2;

  const leftSide = makeBoard(t, innerH, carcassD, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, carcassZ);
  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.26, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0);

  const rightSide = makeBoard(t, innerH, carcassD, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, carcassZ);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.26, 0, 0), new THREE.Vector3(0.18, 0, 0), 0);

  const topBoard = makeBoard(W, t, carcassD, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, H - t / 2, carcassZ);
  addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.16, 0), 0);

  const bottomBoard = makeBoard(W, t, carcassD, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, t / 2, carcassZ);
  addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.14, 0), 0);

  const backPanel = makeBoard(W - 0.006, H - 0.006, tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, H / 2, backZ);
  addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.32), new THREE.Vector3(0, 0, -0.22), 2);

  const midShelf = makeBoard(innerW, t, carcassD * 0.94, mats.woodMainMat, mats.edgeMat);
  midShelf.position.set(0, H / 2, carcassZ + 0.008);
  addPart(parts, midShelf, rootGroup, new THREE.Vector3(0, 0, 0.3), new THREE.Vector3(0, 0, 0.18), 3);

  for (const side of [-1, 1] as const) {
    const door = new THREE.Group();
    const panel = makeBoard(doorW, H - 0.006, t, mats.woodMainMat, mats.edgeMat);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, Math.min(0.11, H * 0.15), 0.018),
      mats.metalMat
    );
    handle.position.set(-side * (doorW / 2 - 0.045), 0, t / 2 + 0.012);
    door.add(panel, handle);

    for (const hy of [-H * 0.34, H * 0.34]) {
      const hinge = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12),
        mats.metalMat
      );
      hinge.rotation.x = Math.PI / 2;
      hinge.position.set(side * (doorW / 2 - 0.025), hy, -t / 2 - 0.004);
      door.add(hinge);
    }

    door.position.set(side * (W / 4), H / 2, doorZ);
    addPart(parts, door, rootGroup, new THREE.Vector3(side * 0.24, 0, 0.28), new THREE.Vector3(side * 0.18, 0, 0.22), 3);
  }

  for (const [gx, gy] of [
    [-W / 2 + t / 2, H - t - 0.002],
    [W / 2 - t / 2, H - t - 0.002],
    [-W / 2 + t / 2, t + 0.002],
    [W / 2 - t / 2, t + 0.002],
  ] as Array<[number, number]>) {
    const bead = makeGlueBead(carcassD * 0.88, "z", mats.glueMat.clone());
    bead.position.set(gx, gy, carcassZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 2 });
  }

  for (const fz of getEdgeZOffsets(carcassD, screwsPerEdge)) {
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(-W / 2 + t / 2, H - 0.016, carcassZ + fz), new THREE.Vector3(0, -1, 0), 0.075, 2, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(W / 2 - t / 2, H - 0.016, carcassZ + fz), new THREE.Vector3(0, -1, 0), 0.075, 2, mats.screwMat, mats.slotMat);
  }
  for (const bx of [-W * 0.32, W * 0.32]) {
    addScrew(fasteners, rootGroup, 0.028, new THREE.Vector3(bx, H * 0.25, backZ - 0.01), new THREE.Vector3(0, 0, 1), 0.06, 2, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.028, new THREE.Vector3(bx, H * 0.75, backZ - 0.01), new THREE.Vector3(0, 0, 1), 0.06, 2, mats.screwMat, mats.slotMat);
  }

  return { parts, fasteners, glue, callouts };
}
