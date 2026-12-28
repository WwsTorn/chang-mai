import * as THREE from "three";
import type { ChecklistStep, FurnitureCategory } from "@chang-mai/shared";

export interface AnimatedPart3D {
  group: THREE.Group;
  restPos: THREE.Vector3;
  entryOffset: THREE.Vector3;
  laminateOffset: THREE.Vector3;
  /** Minimum stage number at which this part is visible (0 = laminate, 1..4 = build steps, 5 = complete). */
  appearAtStage: number;
  /** Optional stage numbers where this part should stay hidden (e.g. sides during glue_frame). */
  hiddenInStages?: number[];
}

export interface AnimatedFastener3D {
  mesh: THREE.Object3D;
  restPos: THREE.Vector3;
  driveOffset: THREE.Vector3;
  stage: number;
}

export interface AnimatedGlue3D {
  mesh: THREE.Mesh;
  stage: number;
}

export interface BuilderMaterials {
  woodMainMat: THREE.MeshStandardMaterial;
  woodSideMat: THREE.MeshStandardMaterial;
  woodBackMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
  screwMat: THREE.MeshStandardMaterial;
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
}

export function makeBoard(
  w: number,
  h: number,
  d: number,
  mat: THREE.MeshStandardMaterial,
  edgeMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const line = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
  group.add(line);
  return group;
}

export function makeScrewPin(
  length: number,
  direction: THREE.Vector3,
  mat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, length, 10),
    mat
  );
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.009, 0.008, 12),
    mat
  );
  head.position.y = length / 2;
  group.add(shaft, head);

  const outDir = direction.clone().normalize().negate();
  group.quaternion.copy(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir)
  );
  return group;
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
  hiddenInStages?: number[]
) {
  rootGroup.add(group);
  parts.push({
    group,
    restPos: group.position.clone(),
    entryOffset,
    laminateOffset,
    appearAtStage,
    hiddenInStages,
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
  mat: THREE.MeshStandardMaterial
) {
  const s = makeScrewPin(length, driveDir, mat);
  s.position.copy(pos);
  rootGroup.add(s);
  fasteners.push({
    mesh: s,
    restPos: pos.clone(),
    driveOffset: driveDir.clone().normalize().multiplyScalar(-driveDistance),
    stage,
  });
}

/** 1. Open Storage Cabinet (5-sided open box with middle shelf & 1 cm recessed 9mm back). */
export function buildOpenCabinet3D(
  rootGroup: THREE.Group,
  dims: BuilderDimensions,
  mats: BuilderMaterials
): ProceduralSceneBuild {
  const { W, D, H, sideThickMm, backThickMm, screwsPerEdge } = dims;
  const parts: AnimatedPart3D[] = [];
  const fasteners: AnimatedFastener3D[] = [];
  const glue: AnimatedGlue3D[] = [];

  const t = sideThickMm / 1000;
  const tBack = backThickMm / 1000;
  const recess = 0.01;
  const innerW = Math.max(0.05, W - 2 * t);
  const innerH = Math.max(0.05, H - 2 * t);
  const shelfD = Math.max(0.05, D - tBack - recess);
  const shelfZ = (tBack + recess) / 2;
  const backZ = -D / 2 + recess + tBack / 2;

  const leftSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  leftSide.position.set(-W / 2 + t / 2, H / 2, 0);
  addPart(parts, leftSide, rootGroup, new THREE.Vector3(-0.28, 0, 0), new THREE.Vector3(-0.18, 0, 0), 0, [1]);

  const rightSide = makeBoard(t, H, D, mats.woodSideMat, mats.edgeMat);
  rightSide.position.set(W / 2 - t / 2, H / 2, 0);
  addPart(parts, rightSide, rootGroup, new THREE.Vector3(0.28, 0, 0), new THREE.Vector3(0.18, 0, 0), 0, [1]);

  const topBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  topBoard.position.set(0, H - t / 2, 0);
  addPart(parts, topBoard, rootGroup, new THREE.Vector3(0, 0.22, 0), new THREE.Vector3(0, 0.16, 0), 0);

  const bottomBoard = makeBoard(innerW, t, D, mats.woodMainMat, mats.edgeMat);
  bottomBoard.position.set(0, t / 2, 0);
  addPart(parts, bottomBoard, rootGroup, new THREE.Vector3(0, -0.18, 0), new THREE.Vector3(0, -0.12, 0), 0);

  const midShelf = makeBoard(innerW, t, shelfD, mats.woodMainMat, mats.edgeMat);
  midShelf.position.set(0, H / 2, shelfZ);
  addPart(parts, midShelf, rootGroup, new THREE.Vector3(0, 0, 0.34), new THREE.Vector3(0, 0, 0.2), 3, [1, 2]);

  const backPanel = makeBoard(innerW, innerH, tBack, mats.woodBackMat, mats.edgeMat);
  backPanel.position.set(0, H / 2, backZ);
  addPart(parts, backPanel, rootGroup, new THREE.Vector3(0, 0, -0.35), new THREE.Vector3(0, 0, -0.22), 4, [1, 2, 3]);

  // Glue strips
  const glueGeoTB = new THREE.BoxGeometry(0.008, t * 0.92, D * 0.96);
  for (const [gx, gy] of [
    [-innerW / 2 - 0.001, H - t / 2],
    [innerW / 2 + 0.001, H - t / 2],
    [-innerW / 2 - 0.001, t / 2],
    [innerW / 2 + 0.001, t / 2],
  ] as Array<[number, number]>) {
    const g = new THREE.Mesh(glueGeoTB, mats.glueMat.clone());
    g.position.set(gx, gy, 0);
    rootGroup.add(g);
    glue.push({ mesh: g, stage: 1 });
  }

  const glueGeoShelf = new THREE.BoxGeometry(0.008, t * 0.92, shelfD * 0.94);
  for (const gx of [-innerW / 2 - 0.001, innerW / 2 + 0.001]) {
    const g = new THREE.Mesh(glueGeoShelf, mats.glueMat.clone());
    g.position.set(gx, H / 2, shelfZ);
    rootGroup.add(g);
    glue.push({ mesh: g, stage: 3 });
  }

  // Frame screws
  for (const fy of [t / 2, H - t / 2]) {
    for (const fz of getEdgeZOffsets(D, screwsPerEdge)) {
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.015, fy, fz), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat);
      addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.015, fy, fz), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat);
    }
  }
  // Shelf screws
  for (const sz of getEdgeZOffsets(shelfD, screwsPerEdge)) {
    addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(-W / 2 + 0.015, H / 2, shelfZ + sz), new THREE.Vector3(1, 0, 0), 0.08, 3, mats.screwMat);
    addScrew(fasteners, rootGroup, 0.048, new THREE.Vector3(W / 2 - 0.015, H / 2, shelfZ + sz), new THREE.Vector3(-1, 0, 0), 0.08, 3, mats.screwMat);
  }
  // Back perimeter + rear shelf nails
  for (const by of [H * 0.25, H * 0.75]) {
    addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(-W / 2 + 0.012, by, backZ), new THREE.Vector3(1, 0, 0), 0.07, 4, mats.screwMat);
    addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(W / 2 - 0.012, by, backZ), new THREE.Vector3(-1, 0, 0), 0.07, 4, mats.screwMat);
  }
  for (const rx of [-innerW * 0.3, innerW * 0.3]) {
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(rx, H / 2, backZ + 0.012), new THREE.Vector3(0, 0, 1), 0.09, 4, mats.screwMat);
  }

  return { parts, fasteners, glue };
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

  // Subtle back wall reference plane (appears on mounting step)
  const wallGeo = new THREE.BoxGeometry(W * 1.18, H * 1.15, 0.012);
  const wallMat = mats.woodBackMat.clone();
  wallMat.transparent = true;
  wallMat.opacity = 0.16;
  const wallGroup = new THREE.Group();
  wallGroup.add(new THREE.Mesh(wallGeo, wallMat));
  wallGroup.position.set(0, H / 2, -D / 2 - 0.008);
  addPart(parts, wallGroup, rootGroup, new THREE.Vector3(0, 0, -0.18), new THREE.Vector3(0, 0, -0.18), 4);

  for (const sy of [topY - t / 2, botY - t / 2]) {
    for (const bx of bracketXs) {
      const br = makeLBracket(arm, 0.022, 0.006, mats.metalMat);
      br.position.set(bx, sy, -D / 2 + arm / 2);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.16, -0.06), new THREE.Vector3(0, -0.12, 0), 4);

      addScrew(fasteners, rootGroup, 0.032, new THREE.Vector3(bx, sy - arm * 0.6, -D / 2 + 0.01), new THREE.Vector3(0, 0, -1), 0.07, 4, mats.screwMat);
      addScrew(fasteners, rootGroup, 0.026, new THREE.Vector3(bx, sy - 0.006, -D / 2 + arm * 0.65), new THREE.Vector3(0, 1, 0), 0.06, 4, mats.screwMat);
    }
  }

  return { parts, fasteners, glue };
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

  // Glue strips on stretcher ends
  const glueGeo = new THREE.BoxGeometry(0.008, stretcherH * 0.9, t * 0.9);
  for (const gx of [-stretcherW / 2 - 0.001, stretcherW / 2 + 0.001]) {
    const g = new THREE.Mesh(glueGeo, mats.glueMat.clone());
    g.position.set(gx, stretcherY, 0);
    rootGroup.add(g);
    glue.push({ mesh: g, stage: 2 });
  }

  // Screws joining legs & stretcher
  for (const sy of [stretcherY - stretcherH * 0.22, stretcherY + stretcherH * 0.22]) {
    addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(-legX - t / 2 + 0.012, sy, 0), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat);
    addScrew(fasteners, rootGroup, 0.052, new THREE.Vector3(legX + t / 2 - 0.012, sy, 0), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat);
  }

  // L-brackets & short upward screws under seat
  for (const sx of [-legX + t / 2 + 0.025, legX - t / 2 - 0.025]) {
    for (const sz of [-legD * 0.28, legD * 0.28]) {
      const br = makeLBracket(0.05, 0.024, 0.005, mats.metalMat);
      br.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
      br.position.set(sx, legH, sz);
      addPart(parts, br, rootGroup, new THREE.Vector3(0, -0.1, 0), new THREE.Vector3(0, -0.08, 0), 3);

      addScrew(fasteners, rootGroup, 0.024, new THREE.Vector3(sx, legH - 0.008, sz), new THREE.Vector3(0, 1, 0), 0.06, 3, mats.screwMat);
    }
  }

  return { parts, fasteners, glue };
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

  const tTop = 0.02;
  const t = 0.015;
  const legH = Math.max(0.25, H - tTop);
  const legD = D * 0.93;
  const legX = W / 2 - t / 2;
  const innerW = Math.max(0.15, W - 2 * t);
  const modestyH = legH * 0.44;
  const modestyY = legH - modestyH / 2;
  const modestyZ = -legD / 2 + t / 2 + 0.02;

  // Drawer geometry on right side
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

  // Drawer group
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

  // Metal slide rails
  for (const rx of [drX - drW / 2 - 0.006, drX + drW / 2 + 0.006]) {
    const rail = new THREE.Group();
    rail.add(new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.026, drD * 0.92), mats.metalMat));
    rail.position.set(rx, drY - drH * 0.08, drZ);
    addPart(parts, rail, rootGroup, new THREE.Vector3(0, 0, 0.28), new THREE.Vector3(0, 0, 0.16), 3);
  }

  // Tabletop
  const tabletop = makeBoard(W, tTop, D, mats.woodMainMat, mats.edgeMat);
  tabletop.position.set(0, H - tTop / 2, 0);
  addPart(parts, tabletop, rootGroup, new THREE.Vector3(0, 0.28, 0), new THREE.Vector3(0, 0.2, 0), 4);

  // Glue strips for modesty panel
  const glueGeo = new THREE.BoxGeometry(0.008, modestyH * 0.9, t * 0.9);
  for (const gx of [-innerW / 2 - 0.001, innerW / 2 + 0.001]) {
    const g = new THREE.Mesh(glueGeo, mats.glueMat.clone());
    g.position.set(gx, modestyY, modestyZ);
    rootGroup.add(g);
    glue.push({ mesh: g, stage: 2 });
  }

  // Side screws into modesty panel
  for (const sy of [modestyY - modestyH * 0.3, modestyY + modestyH * 0.3]) {
    addScrew(fasteners, rootGroup, 0.045, new THREE.Vector3(-legX, sy, modestyZ), new THREE.Vector3(1, 0, 0), 0.08, 2, mats.screwMat);
    addScrew(fasteners, rootGroup, 0.045, new THREE.Vector3(legX, sy, modestyZ), new THREE.Vector3(-1, 0, 0), 0.08, 2, mats.screwMat);
  }

  // Top screws securing tabletop
  for (const tx of [-legX, legX]) {
    for (const tz of [-legD * 0.28, legD * 0.28]) {
      addScrew(fasteners, rootGroup, 0.036, new THREE.Vector3(tx, H - tTop - 0.008, tz), new THREE.Vector3(0, 1, 0), 0.07, 4, mats.screwMat);
    }
  }

  return { parts, fasteners, glue };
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

  // Left & Right overlay doors with handles & cup hinges
  for (const side of [-1, 1] as const) {
    const door = new THREE.Group();
    const panel = makeBoard(doorW, H - 0.006, t, mats.woodMainMat, mats.edgeMat);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.012, Math.min(0.11, H * 0.15), 0.018), mats.metalMat);
    handle.position.set(-side * (doorW / 2 - 0.045), 0, t / 2 + 0.012);
    door.add(panel, handle);

    for (const hy of [-H * 0.34, H * 0.34]) {
      const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12), mats.metalMat);
      hinge.rotation.x = Math.PI / 2;
      hinge.position.set(side * (doorW / 2 - 0.025), hy, -t / 2 - 0.004);
      door.add(hinge);
    }

    door.position.set(side * (W / 4), H / 2, doorZ);
    addPart(parts, door, rootGroup, new THREE.Vector3(side * 0.24, 0, 0.28), new THREE.Vector3(side * 0.18, 0, 0.22), 3);
  }

  // Glue strips on top/bottom edges
  const glueGeo = new THREE.BoxGeometry(t * 0.9, 0.008, carcassD * 0.94);
  for (const [gx, gy] of [
    [-W / 2 + t / 2, H - t - 0.001],
    [W / 2 - t / 2, H - t - 0.001],
    [-W / 2 + t / 2, t + 0.001],
    [W / 2 - t / 2, t + 0.001],
  ] as Array<[number, number]>) {
    const g = new THREE.Mesh(glueGeo, mats.glueMat.clone());
    g.position.set(gx, gy, carcassZ);
    rootGroup.add(g);
    glue.push({ mesh: g, stage: 2 });
  }

  // Carcass & back panel screws
  for (const fz of getEdgeZOffsets(carcassD, screwsPerEdge)) {
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(-W / 2 + t / 2, H, carcassZ + fz), new THREE.Vector3(0, -1, 0), 0.07, 2, mats.screwMat);
    addScrew(fasteners, rootGroup, 0.042, new THREE.Vector3(W / 2 - t / 2, H, carcassZ + fz), new THREE.Vector3(0, -1, 0), 0.07, 2, mats.screwMat);
  }
  for (const bx of [-W * 0.32, W * 0.32]) {
    addScrew(fasteners, rootGroup, 0.028, new THREE.Vector3(bx, H * 0.25, backZ - 0.008), new THREE.Vector3(0, 0, 1), 0.06, 2, mats.screwMat);
    addScrew(fasteners, rootGroup, 0.028, new THREE.Vector3(bx, H * 0.75, backZ - 0.008), new THREE.Vector3(0, 0, 1), 0.06, 2, mats.screwMat);
  }

  return { parts, fasteners, glue };
}
