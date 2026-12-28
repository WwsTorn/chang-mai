import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { ChecklistStep, FurnitureCategory } from "@chang-mai/shared";
import { createCalloutSprite } from "./textures3d";

export interface AnimatedPart3D {
  group: THREE.Group;
  restPos: THREE.Vector3;
  entryOffset: THREE.Vector3;
  laminateOffset: THREE.Vector3;
  appearAtStage: number;
  hiddenInStages?: number[];
  enterAtStage?: number;
  /** Optional Y-axis angle (radians) held open before closeAtStage. */
  openAngleY?: number;
  /** Optional stage at which the part swings smoothly from openAngleY to 0. */
  closeAtStage?: number;
}

export interface AnimatedFastener3D {
  mesh: THREE.Object3D;
  spinTarget?: THREE.Object3D;
  restPos: THREE.Vector3;
  driveOffset: THREE.Vector3;
  stage: number;
  /** If set, visible ONLY during this stage (used for animated drill bit). */
  onlyInStage?: number;
  /** Phase 1 = bore in & retract (0..0.72s); Phase 2 (default) = drive in & stay (0.58..1.32s). */
  phase?: 1 | 2;
}

export interface AnimatedGlue3D {
  mesh: THREE.Mesh;
  stage: number;
}

export interface AnimatedCallout3D {
  sprite: THREE.Sprite;
  minStage: number;
  maxStage?: number;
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
  plugMat: THREE.MeshStandardMaterial;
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

  const shank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0028, 0.0026, shankLen, 12),
    mat
  );
  shank.position.y = tipLen / 2;
  spinTarget.add(shank);

  const ringGeo = new THREE.TorusGeometry(0.0033, 0.00055, 6, 12);
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -length * 0.24 + (i / 6) * shankLen * 0.72;
    spinTarget.add(ring);
  }

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0026, tipLen, 12), mat);
  tip.rotation.x = Math.PI;
  tip.position.y = -length / 2 + tipLen / 2;
  spinTarget.add(tip);

  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.003, headH, 16),
    mat
  );
  head.position.y = length / 2 - headH * 0.35;
  spinTarget.add(head);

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

/** Ribbed nylon wall plug anchor with flange collar. */
function makeWallPlug(
  length: number,
  direction: THREE.Vector3,
  plugMat: THREE.MeshStandardMaterial
): THREE.Group {
  const outer = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0046, 0.0038, length, 12),
    plugMat
  );
  outer.add(body);

  const flange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0072, 0.0072, 0.0032, 12),
    plugMat
  );
  flange.position.y = length / 2;
  outer.add(flange);

  const ribGeo = new THREE.TorusGeometry(0.0048, 0.0009, 6, 12);
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(ribGeo, plugMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = -length * 0.25 + i * (length * 0.22);
    outer.add(rib);
  }

  const outDir = direction.clone().normalize().negate();
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return outer;
}

/** Spinning fluted masonry drill bit with chuck collar. */
function makeDrillBit(
  length: number,
  direction: THREE.Vector3,
  metalMat: THREE.MeshStandardMaterial,
  slotMat: THREE.MeshStandardMaterial
): { mesh: THREE.Group; spinTarget: THREE.Group } {
  const outer = new THREE.Group();
  const spinTarget = new THREE.Group();

  const bit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.0036, length, 10),
    metalMat
  );
  spinTarget.add(bit);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0045, 0.012, 8), slotMat);
  tip.rotation.x = Math.PI;
  tip.position.y = -length / 2 - 0.005;
  spinTarget.add(tip);

  const fluteGeo = new THREE.TorusGeometry(0.0043, 0.0007, 5, 10);
  for (let i = 0; i < 5; i++) {
    const ring = new THREE.Mesh(fluteGeo, slotMat);
    ring.rotation.x = Math.PI / 2 + 0.35;
    ring.position.y = -length * 0.34 + i * (length * 0.14);
    spinTarget.add(ring);
  }

  const chuck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.013, 0.036, 14),
    slotMat
  );
  chuck.position.y = length / 2 + 0.018;
  spinTarget.add(chuck);

  outer.add(spinTarget);
  const outDir = direction.clone().normalize().negate();
  outer.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return { mesh: outer, spinTarget };
}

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

function makeGlueBead(
  length: number,
  axis: "z" | "x" | "y",
  mat: THREE.MeshStandardMaterial
): THREE.Mesh {
  const geo = new THREE.CapsuleGeometry(0.0042, Math.max(0.02, length - 0.016), 6, 12);
  const mesh = new THREE.Mesh(geo, mat);
  if (axis === "z") mesh.rotation.x = Math.PI / 2;
  else if (axis === "x") mesh.rotation.z = Math.PI / 2;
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

export function resolveStepVisualStage(
  category: FurnitureCategory,
  isOpenCabinet: boolean,
  step: ChecklistStep | undefined,
  stepIndex: number,
  totalSteps: number
): number {
  const explicit = step?.assembly3d?.stage;
  if (explicit === "laminate") return 0;

  if (isOpenCabinet) {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_shelf") return 3;
    if (explicit === "install_back") return 4;
    if (explicit === "complete") return 5;
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    if (stepIndex === 2) return 3;
    if (stepIndex >= totalSteps - 1) return 5;
    return 4;
  }

  if (category === "storage") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "drill_wall") return 2;
    if (explicit === "install_shelf") return 3;
    if (explicit === "complete") return 4;
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    return 3;
  }

  if (category === "seating") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_shelf") return 3;
    if (explicit === "complete") return 4;
    if (stepIndex === 0) return 1;
    if (stepIndex === 1) return 2;
    if (stepIndex === 2) return 3;
    return 4;
  }

  if (category === "cabinet") {
    if (explicit === "glue_frame") return 1;
    if (explicit === "assemble_frame") return 2;
    if (explicit === "install_back") return 3;
    if (explicit === "install_shelf") return 4;
    if (explicit === "install_doors") return 5;
    if (explicit === "complete") return 6;
    return Math.min(6, stepIndex + 1);
  }

  // desk fallback
  if (explicit === "glue_frame") return 1;
  if (explicit === "assemble_frame") return 2;
  if (explicit === "install_shelf") return 3;
  if (explicit === "install_back") return 4;
  if (explicit === "complete") return 5;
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
    phase: 2,
  });
}

/** 1. Open Storage Cabinet (5-sided open box). */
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
  const seam = 0.0005;
  const innerW = Math.max(0.05, W - 2 * t - seam * 2);
  const innerH = Math.max(0.05, H - 2 * t - seam * 2);
  const shelfD = Math.max(0.05, D - tBack - recess);
  const shelfZ = (tBack + recess) / 2;
  const backZ = -D / 2 + recess + tBack / 2;

  const leftSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, 0);
  const rightSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, 0);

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

  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0, [1], 2);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.3, 0, 0), new THREE.Vector3(0.18, 0, 0), 0, [1], 2);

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
  for (const gx of [-innerW / 2 - 0.002, innerW / 2 + 0.002]) {
    const bead = makeGlueBead(shelfD * 0.88, "z", mats.glueMat.clone());
    bead.position.set(gx, H / 2, shelfZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 3 });
  }

  for (const fy of [t / 2, H - t / 2]) {
    for (const fz of frameZOffsets) {
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.022, fy, fz), new THREE.Vector3(1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.022, fy, fz), new THREE.Vector3(-1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
    }
  }
  for (const sz of shelfZOffsets) {
    addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.022, H / 2, shelfZ + sz), new THREE.Vector3(1, 0, 0), 0.09, 3, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.022, H / 2, shelfZ + sz), new THREE.Vector3(-1, 0, 0), 0.09, 3, mats.screwMat, mats.slotMat);
  }
  for (const by of [H * 0.25, H * 0.75]) {
    addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(-W / 2 + 0.016, by, backZ), new THREE.Vector3(1, 0, 0), 0.075, 4, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(W / 2 - 0.016, by, backZ), new THREE.Vector3(-1, 0, 0), 0.075, 4, mats.screwMat, mats.slotMat);
  }
  for (const rx of [-innerW * 0.3, innerW * 0.3]) {
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(rx, H / 2, backZ + 0.016), new THREE.Vector3(0, 0, 1), 0.095, 4, mats.screwMat, mats.slotMat);
  }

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

/** 2. Single Wall Shelf (1 shelf + drill wall + nylon wall plugs + 2 L-brackets). */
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
  const shelfY = Math.max(0.16, H * 0.78);
  const arm = Math.min(0.15, D * 0.72);
  const wallZ = -D / 2 - 0.008;
  const bracketXs = [-W * 0.34, W * 0.34];
  const plugYs = [shelfY - t / 2 - arm * 0.32, shelfY - t / 2 - arm * 0.78];

  // Single wooden shelf (hidden during Stage 2 drill_wall so wall & plugs are clear)
  const shelf = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  shelf.position.set(0, shelfY, 0);
  addPart(parts, shelf, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, 0.12, 0), 0, [2], 3);

  // Back wall section (visible from Stage 2 onward)
  const wallMat = mats.woodBackMat.clone();
  wallMat.transparent = true;
  wallMat.opacity = 0.26;
  const wallGroup = new THREE.Group();
  wallGroup.add(new THREE.Mesh(new THREE.BoxGeometry(W * 1.15, Math.max(0.32, H * 1.55), 0.018), wallMat));
  wallGroup.position.set(0, shelfY - arm * 0.45, wallZ - 0.009);
  addPart(parts, wallGroup, rootGroup, new THREE.Vector3(0, 0, -0.14), new THREE.Vector3(0, 0, -0.14), 2);

  for (const bx of bracketXs) {
    // 2 drilled hole marks + spinning drill bit (phase 1) + nylon wall plugs (phase 2)
    for (const py of plugYs) {
      const hole = makeCountersinkHole(new THREE.Vector3(0, 0, 1), mats.holeMat);
      hole.position.set(bx, py, wallZ + 0.001);
      const holeWrap = new THREE.Group();
      holeWrap.add(hole);
      addPart(parts, holeWrap, rootGroup, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 2);

      // Phase 1: spinning masonry drill bit bores in & retracts on Stage 2
      const { mesh: drillMesh, spinTarget: drillSpin } = makeDrillBit(
        0.075,
        new THREE.Vector3(0, 0, -1),
        mats.metalMat,
        mats.slotMat
      );
      drillMesh.position.set(bx, py, wallZ + 0.025);
      rootGroup.add(drillMesh);
      fasteners.push({
        mesh: drillMesh,
        spinTarget: drillSpin,
        restPos: drillMesh.position.clone(),
        driveOffset: new THREE.Vector3(0, 0, 0.14),
        stage: 2,
        onlyInStage: 2,
        phase: 1,
      });

      // Phase 2: ribbed nylon wall plug taps into wall on Stage 2 (no spin)
      const plug = makeWallPlug(0.036, new THREE.Vector3(0, 0, -1), mats.plugMat);
      plug.position.set(bx, py, wallZ - 0.014);
      rootGroup.add(plug);
      fasteners.push({
        mesh: plug,
        restPos: plug.position.clone(),
        driveOffset: new THREE.Vector3(0, 0, 0.1),
        stage: 2,
        phase: 2,
      });

      // Wall screw drives into plug on Stage 3
      addScrew(fasteners, rootGroup, 0.038, new THREE.Vector3(bx, py, wallZ - 0.006), new THREE.Vector3(0, 0, -1), 0.09, 3, mats.screwMat, mats.slotMat);
    }

    // L-bracket slides onto wall on Stage 3
    const br = makeLBracket(arm, 0.024, 0.006, mats.metalMat);
    br.position.set(bx, shelfY - t / 2, -D / 2 + arm / 2);
    addPart(parts, br, rootGroup, new THREE.Vector3(0, 0, 0.2), new THREE.Vector3(0, -0.1, 0), 3);

    // Underside screws into shelf on Stage 3
    addScrew(fasteners, rootGroup, 0.026, new THREE.Vector3(bx, shelfY - t / 2 - 0.006, -D / 2 + arm * 0.65), new THREE.Vector3(0, 1, 0), 0.07, 3, mats.screwMat, mats.slotMat);
  }

  const drillCallout = createCalloutSprite("เจาะ Ø6mm ลึก 40mm · ตอกพุก");
  drillCallout.position.set(0, shelfY + 0.08, wallZ + 0.02);
  rootGroup.add(drillCallout);
  callouts.push({ sprite: drillCallout, minStage: 2, maxStage: 2 });

  return { parts, fasteners, glue, callouts };
}

/** 3. Sturdy Solid Wood Bench (dual upper front/rear aprons + lower cross stretcher + 25mm seat). */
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
  const legH = Math.max(0.18, H - t);
  const legD = D * 0.88;
  const legInsetX = W * 0.12;
  const legX = W / 2 - legInsetX;
  const spanW = Math.max(0.15, 2 * legX - t);
  const railH = Math.min(0.08, legH * 0.2);
  const apronY = legH - railH / 2;
  const apronZ = legD / 2 - t / 2 - 0.015;
  const stretcherY = Math.min(0.12 + railH / 2, legH * 0.36);

  const leftLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  leftLeg.position.set(-legX, legH / 2, 0);
  const rightLeg = makeBoard(t, legH, legD, mats.woodSideMat, mats.edgeMat);
  rightLeg.position.set(legX, legH / 2, 0);

  // Pilot holes on outer leg faces
  for (const hy of [apronY - legH / 2]) {
    for (const hz of [-apronZ, apronZ]) {
      const hL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
      hL.position.set(-t / 2 - 0.0004, hy, hz);
      leftLeg.add(hL);
      const hR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
      hR.position.set(t / 2 + 0.0004, hy, hz);
      rightLeg.add(hR);
    }
  }
  const hlLowL = makeCountersinkHole(new THREE.Vector3(-1, 0, 0), mats.holeMat);
  hlLowL.position.set(-t / 2 - 0.0004, stretcherY - legH / 2, 0);
  leftLeg.add(hlLowL);
  const hlLowR = makeCountersinkHole(new THREE.Vector3(1, 0, 0), mats.holeMat);
  hlLowR.position.set(t / 2 + 0.0004, stretcherY - legH / 2, 0);
  rightLeg.add(hlLowR);

  addPart(parts, leftLeg, rootGroup, new THREE.Vector3(-0.24, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0);
  addPart(parts, rightLeg, rootGroup, new THREE.Vector3(0.24, 0, 0), new THREE.Vector3(0.18, 0, 0), 0);

  // Stage 1: Front & rear upper apron rails
  const frontApron = makeBoard(spanW, railH, t, mats.woodBackMat, mats.edgeMat);
  frontApron.position.set(0, apronY, apronZ);
  addPart(parts, frontApron, rootGroup, new THREE.Vector3(0, 0.14, 0.2), new THREE.Vector3(0, 0.08, 0.16), 1);

  const rearApron = makeBoard(spanW, railH, t, mats.woodBackMat, mats.edgeMat);
  rearApron.position.set(0, apronY, -apronZ);
  addPart(parts, rearApron, rootGroup, new THREE.Vector3(0, 0.14, -0.2), new THREE.Vector3(0, 0.08, -0.16), 1);

  for (const az of [-apronZ, apronZ]) {
    for (const gx of [-spanW / 2 - 0.002, spanW / 2 + 0.002]) {
      const bead = makeGlueBead(railH * 0.82, "y", mats.glueMat.clone());
      bead.position.set(gx, apronY, az);
      rootGroup.add(bead);
      glue.push({ mesh: bead, stage: 1 });
    }
    for (const sy of [apronY - railH * 0.22, apronY + railH * 0.22]) {
      addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(-legX + 0.012, sy, az), new THREE.Vector3(1, 0, 0), 0.09, 1, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(legX - 0.012, sy, az), new THREE.Vector3(-1, 0, 0), 0.09, 1, mats.screwMat, mats.slotMat);
    }
  }

  // Stage 2: Lower cross stretcher
  const stretcher = makeBoard(spanW, railH, t, mats.woodBackMat, mats.edgeMat);
  stretcher.position.set(0, stretcherY, 0);
  addPart(parts, stretcher, rootGroup, new THREE.Vector3(0, -0.16, 0.24), new THREE.Vector3(0, -0.12, 0), 2);

  for (const gx of [-spanW / 2 - 0.002, spanW / 2 + 0.002]) {
    const bead = makeGlueBead(railH * 0.82, "y", mats.glueMat.clone());
    bead.position.set(gx, stretcherY, 0);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 2 });
  }
  for (const sy of [stretcherY - railH * 0.22, stretcherY + railH * 0.22]) {
    addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(-legX + 0.012, sy, 0), new THREE.Vector3(1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(legX - 0.012, sy, 0), new THREE.Vector3(-1, 0, 0), 0.09, 2, mats.screwMat, mats.slotMat);
  }

  // Stage 3: Thick 25mm seat + L-brackets + short upward screws
  const seat = makeBoard(W, t, D, mats.woodMainMat, mats.edgeMat);
  seat.position.set(0, H - t / 2, 0);
  addPart(parts, seat, rootGroup, new THREE.Vector3(0, 0.26, 0), new THREE.Vector3(0, 0.18, 0), 3);

  for (const sx of [-legX + t / 2 + 0.025, legX - t / 2 - 0.025]) {
    for (const sz of [-legD * 0.28, legD * 0.28]) {
      const br = makeLBracket(0.05, 0.024, 0.005, mats.metalMat);
      br.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      br.position.set(sx, legH, sz);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, -0.08, 0), 3);
      addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(sx, legH - 0.01, sz), new THREE.Vector3(0, 1, 0), 0.065, 3, mats.screwMat, mats.slotMat);
    }
  }

  const braceCallout = createCalloutSprite("คานคู่หน้า–หลัง + คานล่างกันโยก");
  braceCallout.position.set(0, legH + 0.12, -D / 2 - 0.04);
  rootGroup.add(braceCallout);
  callouts.push({ sprite: braceCallout, minStage: 2, maxStage: 3 });

  return { parts, fasteners, glue, callouts };
}

/** 4. Work Desk with Drawer. */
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
    const bead = makeGlueBead(modestyH * 0.85, "y", mats.glueMat.clone());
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

/** 5. Detailed Two-Door Storage Cabinet (6-stage cabinetmaker sequence: glue -> carcass -> back -> shelf pins -> doors + reveals -> complete). */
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
  const outerGap = 0.002; // 2 mm outer reveal
  const centerGap = 0.004; // 4 mm center gap
  const seam = 0.0004;
  const carcassD = Math.max(0.12, D - t - 0.002); // 383 mm on 400 mm deep cabinet
  const carcassZ = -t / 2;
  const backZ = carcassZ - carcassD / 2 - tBack / 2;
  const innerW = Math.max(0.08, W - 2 * t - seam * 2);
  const doorW = Math.max(0.06, (W - outerGap * 2 - centerGap) / 2);
  const doorH = Math.max(0.12, H - outerGap * 2);
  const doorZ = D / 2 - t / 2;
  const hingeYs = [H * 0.12, H * 0.88]; // ~100 mm from top/bottom
  const hingePlateZ = carcassZ + carcassD / 2 - 0.037; // 37 mm setback inside side panels

  // Side panels (hidden on Stage 1 glue_frame, slide inward on Stage 2 assemble_frame)
  const leftSide = makeBoard(t, H, carcassD, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, carcassZ);
  const rightSide = makeBoard(t, H, carcassD, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, carcassZ);

  const frameZOffsets = getEdgeZOffsets(carcassD, Math.max(3, screwsPerEdge));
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

  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.32, 0, 0), new THREE.Vector3(-0.2, 0, 0), 0, [1], 2);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.32, 0, 0), new THREE.Vector3(0.2, 0, 0), 0, [1], 2);

  // Top & Bottom boards (visible during Stage 1 with glowing glue beads)
  const topBoard = makeBoard(innerW, t, carcassD, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, H - t / 2, carcassZ);
  addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.16, 0), 0);

  const bottomBoard = makeBoard(innerW, t, carcassD, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, t / 2, carcassZ);
  addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.14, 0), 0);

  // Stage 1: Glue beads on top/bottom edges
  for (const [gx, gy] of [
    [-innerW / 2 - 0.002, H - t / 2],
    [innerW / 2 + 0.002, H - t / 2],
    [-innerW / 2 - 0.002, t / 2],
    [innerW / 2 + 0.002, t / 2],
  ] as Array<[number, number]>) {
    const bead = makeGlueBead(carcassD * 0.9, "z", mats.glueMat.clone());
    bead.position.set(gx, gy, carcassZ);
    rootGroup.add(bead);
    glue.push({ mesh: bead, stage: 1 });
  }

  // Stage 2: 12 carcass screws driving inward into top & bottom corners
  for (const fy of [t / 2, H - t / 2]) {
    for (const fz of frameZOffsets) {
      addScrew(fasteners, rootGroup, 0.04, new THREE.Vector3(-W / 2 + 0.018, fy, carcassZ + fz), new THREE.Vector3(1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
      addScrew(fasteners, rootGroup, 0.04, new THREE.Vector3(W / 2 - 0.018, fy, carcassZ + fz), new THREE.Vector3(-1, 0, 0), 0.085, 2, mats.screwMat, mats.slotMat);
    }
  }

  // Stage 3: 6mm back panel (inset 2 mm around outer edges) + perimeter screws
  const backPanel = makeBoard(W - 0.004, H - 0.004, tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, H / 2, backZ);
  addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.34), new THREE.Vector3(0, 0, -0.22), 3, [1, 2], 3);

  for (const bx of [-W * 0.34, 0, W * 0.34]) {
    addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(bx, H * 0.08, backZ - 0.006), new THREE.Vector3(0, 0, 1), 0.065, 3, mats.screwMat, mats.slotMat);
    addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(bx, H * 0.92, backZ - 0.006), new THREE.Vector3(0, 0, 1), 0.065, 3, mats.screwMat, mats.slotMat);
  }

  // Stage 4: 4 metallic shelf pins at H/2 + internal middle shelf (hinge clearance)
  const shelfZ = carcassZ - 0.006;
  const shelfD = Math.max(0.08, carcassD - 0.018);
  for (const pz of [shelfZ - shelfD * 0.34, shelfZ + shelfD * 0.34]) {
    for (const side of [-1, 1] as const) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.014, 10), mats.metalMat);
      pin.rotation.z = Math.PI / 2;
      const pinGroup = new THREE.Group();
      pinGroup.add(pin);
      pinGroup.position.set(side * (innerW / 2 - 0.005), H / 2 - t / 2 - 0.004, pz);
      addPart(parts, pinGroup, rootGroup, new THREE.Vector3(side * 0.04, 0, 0), new THREE.Vector3(0, 0, 0), 4, [1, 2, 3], 4);
    }
  }
  const midShelf = makeBoard(innerW - 0.002, t, shelfD, mats.woodMainMat, mats.edgeMat);
  midShelf.position.set(0, H / 2, shelfZ);
  addPart(parts, midShelf, rootGroup, new THREE.Vector3(0, 0, 0.34), new THREE.Vector3(0, 0, 0.18), 4, [1, 2, 3], 4);

  // Stage 5: Hinge mounting plates (37 mm setback) + Left & Right full-overlay doors (2 mm outer reveal, 4 mm center gap)
  for (const side of [-1, 1] as const) {
    for (const hy of hingeYs) {
      const plate = new THREE.Group();
      plate.add(new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.016), mats.metalMat));
      plate.position.set(side * (innerW / 2 - 0.004), hy, hingePlateZ);
      addPart(parts, plate, rootGroup, new THREE.Vector3(side * 0.03, 0, 0), new THREE.Vector3(0, 0, 0), 5, [1, 2, 3, 4], 5);

      addScrew(fasteners, rootGroup, 0.022, new THREE.Vector3(side * (innerW / 2 - 0.01), hy, hingePlateZ), new THREE.Vector3(side, 0, 0), 0.06, 5, mats.screwMat, mats.slotMat);
    }

    // Door pivot placed at outer hinge edge so door swings outward cleanly
    const doorPivot = new THREE.Group();
    const panel = makeBoard(doorW, doorH, t, mats.woodMainMat, mats.edgeMat);
    panel.position.set(-side * (doorW / 2), 0, t / 2);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, Math.min(0.11, H * 0.14), 0.018),
      mats.metalMat
    );
    handle.position.set(-side * (doorW - 0.042), 0, t + 0.012);
    doorPivot.add(panel, handle);

    // 35 mm cup hinges + metallic arms on inside face of doors
    for (const hy of hingeYs) {
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0175, 0.0175, 0.011, 16),
        mats.metalMat
      );
      cup.rotation.x = Math.PI / 2;
      cup.position.set(-side * 0.0215, hy - H / 2, -0.002);
      doorPivot.add(cup);

      const arm = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.014, 0.018),
        mats.metalMat
      );
      arm.position.set(-side * 0.01, hy - H / 2, -0.011);
      doorPivot.add(arm);
    }

    doorPivot.position.set(side * (W / 2 - outerGap), H / 2, doorZ - t / 2);
    rootGroup.add(doorPivot);
    parts.push({
      group: doorPivot,
      restPos: doorPivot.position.clone(),
      entryOffset: new THREE.Vector3(side * 0.16, 0, 0.24),
      laminateOffset: new THREE.Vector3(side * 0.18, 0, 0.24),
      appearAtStage: 5,
      hiddenInStages: [1, 2, 3, 4],
      enterAtStage: 5,
      openAngleY: side * Math.PI * 0.42,
      closeAtStage: 6,
    });
  }

  const shelfCallout = createCalloutSprite("ชั้นกลาง H/2");
  shelfCallout.position.set(W / 2 + 0.12, H / 2, shelfZ);
  rootGroup.add(shelfCallout);
  callouts.push({ sprite: shelfCallout, minStage: 4, maxStage: 4 });

  const hingeCallout = createCalloutSprite("บานพับถ้วย Ø35mm · ฐานลึก 37 mm");
  hingeCallout.position.set(W / 2 + 0.08, H * 0.88, doorZ + 0.04);
  rootGroup.add(hingeCallout);
  callouts.push({ sprite: hingeCallout, minStage: 5, maxStage: 5 });

  const gapCallout = createCalloutSprite("ช่องไฟกลาง 4 mm · ขอบนอก 2 mm");
  gapCallout.position.set(0, H + 0.09, doorZ + 0.02);
  rootGroup.add(gapCallout);
  callouts.push({ sprite: gapCallout, minStage: 6, maxStage: 6 });

  return { parts, fasteners, glue, callouts };
}
