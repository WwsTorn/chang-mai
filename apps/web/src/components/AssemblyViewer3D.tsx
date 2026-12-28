import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Eye,
  Play,
  RotateCcw,
  Wrench,
} from "lucide-react";
import type {
  Assembly3DStage,
  ChecklistStep,
  FurnitureAsset,
  FurnitureItem,
  SvgColorPalette,
  TierPlan,
} from "@chang-mai/shared";
import { isParametricOpenCabinet } from "../lib/customizer";

interface AssemblyViewer3DProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  checklist: ChecklistStep[];
  activeStep?: ChecklistStep;
  onSelectStep: (step: ChecklistStep) => void;
  palette?: SvgColorPalette;
  modelAsset?: FurnitureAsset;
  screwsPerEdge: number;
  compactStepFooter?: boolean;
}

interface AnimatedPart {
  group: THREE.Group;
  restPos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  entryOffset: THREE.Vector3;
  kind: "side" | "top_bottom" | "shelf" | "back" | "other";
}

interface AnimatedFastener {
  mesh: THREE.Object3D;
  restPos: THREE.Vector3;
  driveOffset: THREE.Vector3;
  stage: "assemble_frame" | "install_shelf" | "install_back";
}

interface AnimatedGlue {
  mesh: THREE.Mesh;
  stage: "glue_frame" | "install_shelf" | "laminate";
}

function getStageFromStep(step: ChecklistStep | undefined, idx: number, total: number): Assembly3DStage {
  if (step?.assembly3d?.stage) return step.assembly3d.stage;
  if (idx === 0) return "glue_frame";
  if (idx === total - 1) return "complete";
  if (step?.phase === "cut" || step?.phase === "prep") return "laminate";
  if (idx === 1) return "assemble_frame";
  if (idx === 2) return "install_shelf";
  return "install_back";
}

function makeBoard(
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

  const edges = new THREE.EdgesGeometry(geo);
  const line = new THREE.LineSegments(edges, edgeMat);
  group.add(line);
  return group;
}

function makeScrewPin(
  length: number,
  direction: THREE.Vector3,
  mat: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, length, 10), mat);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.008, 12), mat);
  head.position.y = length / 2;
  group.add(shaft, head);

  // Align +Y axis of screw to point outward along -direction (drive direction points INTO wood)
  const outDir = direction.clone().normalize().negate();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir);
  group.quaternion.copy(quat);
  return group;
}

function getEdgeZOffsets(depthM: number, count: number): number[] {
  const margin = Math.min(0.06, depthM * 0.2);
  if (count <= 2) {
    return [-depthM / 2 + margin, depthM / 2 - margin];
  }
  return [-depthM / 2 + margin, 0, depthM / 2 - margin];
}

export default function AssemblyViewer3D({
  item,
  tierPlan,
  checklist,
  activeStep,
  onSelectStep,
  palette,
  modelAsset,
  screwsPerEdge,
  compactStepFooter = false,
}: AssemblyViewer3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [xray, setXray] = useState(false);
  const [animTick, setAnimTick] = useState(0);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [glbLoaded, setGlbLoaded] = useState(false);

  const xrayRef = useRef(xray);
  const stepIndex = useMemo(() => {
    const idx = checklist.findIndex((s) => s.id === activeStep?.id);
    return idx >= 0 ? idx : 0;
  }, [checklist, activeStep]);

  const stage = getStageFromStep(checklist[stepIndex], stepIndex, checklist.length);
  const stageRef = useRef<Assembly3DStage>(stage);
  const stepStartRef = useRef<number>(performance.now());
  const cameraResetRef = useRef<() => void>(() => {});

  useEffect(() => {
    xrayRef.current = xray;
  }, [xray]);

  useEffect(() => {
    stageRef.current = stage;
    stepStartRef.current = performance.now();
  }, [stage, stepIndex, animTick]);

  const isOpenCabinet = useMemo(
    () => isParametricOpenCabinet(tierPlan.cutList),
    [tierPlan.cutList]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#f3ede4");

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.01, 20);
    const W = item.overallSizeMm.widthMm / 1000;
    const D = item.overallSizeMm.depthMm / 1000;
    const H = item.overallSizeMm.heightMm / 1000;
    const maxDim = Math.max(W, D, H, 0.4);

    const defaultCamPos = new THREE.Vector3(maxDim * 1.45, maxDim * 1.15, maxDim * 1.65);
    const defaultTarget = new THREE.Vector3(0, H / 2, 0);
    camera.position.copy(defaultCamPos);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.copy(defaultTarget);
    controls.minDistance = 0.25;
    controls.maxDistance = maxDim * 5;
    controls.update();

    cameraResetRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // Lights
    const hemi = new THREE.HemisphereLight(0xfffaf2, 0xb8a38d, 1.0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
    keyLight.position.set(1.6, 2.4, 2.0);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfff0d8, 0.55);
    rimLight.position.set(-1.5, 1.0, -1.6);
    scene.add(rimLight);

    // Subtle floor grid
    const grid = new THREE.GridHelper(Math.max(1.6, maxDim * 3), 16, 0xcabca9, 0xe2d6c6);
    grid.position.y = -0.002;
    scene.add(grid);

    // Shared materials
    const mainColor = new THREE.Color(palette?.front ?? "#dfc097");
    const sideColor = new THREE.Color(palette?.side ?? "#cfa97e");
    const backColor = new THREE.Color(palette?.accent ?? "#c4a882");
    const strokeHex = palette?.stroke ?? "#5c4226";

    const woodMainMat = new THREE.MeshStandardMaterial({
      color: mainColor,
      roughness: 0.72,
      metalness: 0.03,
      transparent: false,
      opacity: 1,
    });
    const woodSideMat = new THREE.MeshStandardMaterial({
      color: sideColor,
      roughness: 0.74,
      metalness: 0.03,
      transparent: false,
      opacity: 1,
    });
    const woodBackMat = new THREE.MeshStandardMaterial({
      color: backColor,
      roughness: 0.8,
      metalness: 0.02,
      transparent: false,
      opacity: 1,
    });
    const edgeMat = new THREE.LineBasicMaterial({ color: strokeHex, transparent: true, opacity: 0.65 });
    const screwMat = new THREE.MeshStandardMaterial({
      color: 0xe67e22,
      roughness: 0.35,
      metalness: 0.55,
      emissive: 0x7a3300,
      emissiveIntensity: 0.25,
    });
    const glueMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.82,
      roughness: 0.25,
    });

    const animatedParts: AnimatedPart[] = [];
    const animatedFasteners: AnimatedFastener[] = [];
    const animatedGlue: AnimatedGlue[] = [];
    const allWoodMats: THREE.MeshStandardMaterial[] = [woodMainMat, woodSideMat, woodBackMat];
    let disposed = false;

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const buildProceduralCabinet = () => {
      const t = (tierPlan.cutList.find((c) => c.id === "part_side")?.thicknessMm ?? 18) / 1000;
      const tBack = (tierPlan.cutList.find((c) => c.id === "part_back")?.thicknessMm ?? 9) / 1000;
      const recess = 0.01; // 1 cm back recess

      const innerW = Math.max(0.05, W - 2 * t);
      const innerH = Math.max(0.05, H - 2 * t);
      const shelfD = Math.max(0.05, D - tBack - recess);

      // Left & Right Sides (enclosing top & bottom)
      const leftSide = makeBoard(t, H, D, woodSideMat, edgeMat);
      leftSide.position.set(-W / 2 + t / 2, H / 2, 0);
      rootGroup.add(leftSide);
      animatedParts.push({
        group: leftSide,
        restPos: leftSide.position.clone(),
        explodeOffset: new THREE.Vector3(-0.22, 0, 0),
        entryOffset: new THREE.Vector3(-0.28, 0, 0),
        kind: "side",
      });

      const rightSide = makeBoard(t, H, D, woodSideMat, edgeMat);
      rightSide.position.set(W / 2 - t / 2, H / 2, 0);
      rootGroup.add(rightSide);
      animatedParts.push({
        group: rightSide,
        restPos: rightSide.position.clone(),
        explodeOffset: new THREE.Vector3(0.22, 0, 0),
        entryOffset: new THREE.Vector3(0.28, 0, 0),
        kind: "side",
      });

      // Top & Bottom
      const topBoard = makeBoard(innerW, t, D, woodMainMat, edgeMat);
      topBoard.position.set(0, H - t / 2, 0);
      rootGroup.add(topBoard);
      animatedParts.push({
        group: topBoard,
        restPos: topBoard.position.clone(),
        explodeOffset: new THREE.Vector3(0, 0.2, 0),
        entryOffset: new THREE.Vector3(0, 0.22, 0),
        kind: "top_bottom",
      });

      const bottomBoard = makeBoard(innerW, t, D, woodMainMat, edgeMat);
      bottomBoard.position.set(0, t / 2, 0);
      rootGroup.add(bottomBoard);
      animatedParts.push({
        group: bottomBoard,
        restPos: bottomBoard.position.clone(),
        explodeOffset: new THREE.Vector3(0, -0.16, 0),
        entryOffset: new THREE.Vector3(0, -0.18, 0),
        kind: "top_bottom",
      });

      // Middle shelf at y = H/2, recessed at rear by (tBack + recess)
      const shelfZ = (tBack + recess) / 2;
      const midShelf = makeBoard(innerW, t, shelfD, woodMainMat, edgeMat);
      midShelf.position.set(0, H / 2, shelfZ);
      rootGroup.add(midShelf);
      animatedParts.push({
        group: midShelf,
        restPos: midShelf.position.clone(),
        explodeOffset: new THREE.Vector3(0, 0, 0.26),
        entryOffset: new THREE.Vector3(0, 0, 0.34),
        kind: "shelf",
      });

      // Back panel (9mm), inset 1 cm from rear edge (-D/2)
      const backZ = -D / 2 + recess + tBack / 2;
      const backPanel = makeBoard(innerW, innerH, tBack, woodBackMat, edgeMat);
      backPanel.position.set(0, H / 2, backZ);
      rootGroup.add(backPanel);
      animatedParts.push({
        group: backPanel,
        restPos: backPanel.position.clone(),
        explodeOffset: new THREE.Vector3(0, 0, -0.28),
        entryOffset: new THREE.Vector3(0, 0, -0.35),
        kind: "back",
      });

      // Glue strips on left/right edges of top & bottom (glue_frame)
      const glueGeoTB = new THREE.BoxGeometry(0.008, t * 0.92, D * 0.96);
      const tbPositions: Array<[number, number]> = [
        [-innerW / 2 - 0.001, H - t / 2],
        [innerW / 2 + 0.001, H - t / 2],
        [-innerW / 2 - 0.001, t / 2],
        [innerW / 2 + 0.001, t / 2],
      ];
      for (const [gx, gy] of tbPositions) {
        const gMesh = new THREE.Mesh(glueGeoTB, glueMat.clone());
        gMesh.position.set(gx, gy, 0);
        rootGroup.add(gMesh);
        animatedGlue.push({ mesh: gMesh, stage: "glue_frame" });
      }

      // Glue strips on left/right edges of middle shelf (install_shelf)
      const glueGeoShelf = new THREE.BoxGeometry(0.008, t * 0.92, shelfD * 0.94);
      for (const gx of [-innerW / 2 - 0.001, innerW / 2 + 0.001]) {
        const gMesh = new THREE.Mesh(glueGeoShelf, glueMat.clone());
        gMesh.position.set(gx, H / 2, shelfZ);
        rootGroup.add(gMesh);
        animatedGlue.push({ mesh: gMesh, stage: "install_shelf" });
      }

      // Screws for 4 frame corners (2 or 3 per edge)
      const zOffsets = getEdgeZOffsets(D, screwsPerEdge);
      const frameYs = [t / 2, H - t / 2];
      for (const fy of frameYs) {
        for (const fz of zOffsets) {
          // Left side screw driving +X
          const sLeft = makeScrewPin(0.048, new THREE.Vector3(1, 0, 0), screwMat);
          sLeft.position.set(-W / 2 + 0.015, fy, fz);
          rootGroup.add(sLeft);
          animatedFasteners.push({
            mesh: sLeft,
            restPos: sLeft.position.clone(),
            driveOffset: new THREE.Vector3(-0.08, 0, 0),
            stage: "assemble_frame",
          });
          // Right side screw driving -X
          const sRight = makeScrewPin(0.048, new THREE.Vector3(-1, 0, 0), screwMat);
          sRight.position.set(W / 2 - 0.015, fy, fz);
          rootGroup.add(sRight);
          animatedFasteners.push({
            mesh: sRight,
            restPos: sRight.position.clone(),
            driveOffset: new THREE.Vector3(0.08, 0, 0),
            stage: "assemble_frame",
          });
        }
      }

      // Screws for middle shelf from left & right sides (height H/2)
      const shelfZOffsets = getEdgeZOffsets(shelfD, screwsPerEdge);
      for (const sz of shelfZOffsets) {
        const sLeft = makeScrewPin(0.048, new THREE.Vector3(1, 0, 0), screwMat);
        sLeft.position.set(-W / 2 + 0.015, H / 2, shelfZ + sz);
        rootGroup.add(sLeft);
        animatedFasteners.push({
          mesh: sLeft,
          restPos: sLeft.position.clone(),
          driveOffset: new THREE.Vector3(-0.08, 0, 0),
          stage: "install_shelf",
        });

        const sRight = makeScrewPin(0.048, new THREE.Vector3(-1, 0, 0), screwMat);
        sRight.position.set(W / 2 - 0.015, H / 2, shelfZ + sz);
        rootGroup.add(sRight);
        animatedFasteners.push({
          mesh: sRight,
          restPos: sRight.position.clone(),
          driveOffset: new THREE.Vector3(0.08, 0, 0),
          stage: "install_shelf",
        });
      }

      // Back panel perimeter nails/screws from sides + rear screws into middle shelf
      for (const by of [H * 0.25, H * 0.75]) {
        const sBackL = makeScrewPin(0.036, new THREE.Vector3(1, 0, 0), screwMat);
        sBackL.position.set(-W / 2 + 0.012, by, backZ);
        rootGroup.add(sBackL);
        animatedFasteners.push({
          mesh: sBackL,
          restPos: sBackL.position.clone(),
          driveOffset: new THREE.Vector3(-0.07, 0, 0),
          stage: "install_back",
        });

        const sBackR = makeScrewPin(0.036, new THREE.Vector3(-1, 0, 0), screwMat);
        sBackR.position.set(W / 2 - 0.012, by, backZ);
        rootGroup.add(sBackR);
        animatedFasteners.push({
          mesh: sBackR,
          restPos: sBackR.position.clone(),
          driveOffset: new THREE.Vector3(0.07, 0, 0),
          stage: "install_back",
        });
      }

      // Rear nails/screws driving straight (+Z) into middle shelf rear edge
      for (const rx of [-innerW * 0.3, innerW * 0.3]) {
        const sRear = makeScrewPin(0.042, new THREE.Vector3(0, 0, 1), screwMat);
        sRear.position.set(rx, H / 2, backZ + 0.012);
        rootGroup.add(sRear);
        animatedFasteners.push({
          mesh: sRear,
          restPos: sRear.position.clone(),
          driveOffset: new THREE.Vector3(0, 0, -0.09),
          stage: "install_back",
        });
      }
    };

    if (modelAsset?.url) {
      setGlbError(null);
      setGlbLoaded(false);
      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
      loader.setDRACOLoader(draco);

      loader.load(
        modelAsset.url,
        (gltf) => {
          if (disposed) return;
          const obj = gltf.scene;
          const box = new THREE.Box3().setFromObject(obj);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          obj.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));

          obj.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              const name = child.name.toLowerCase();
              if (name.startsWith("part_")) {
                const mat = woodMainMat.clone();
                allWoodMats.push(mat);
                child.material = mat;
              } else if (name.startsWith("screw_") || name.startsWith("nail_")) {
                child.material = screwMat;
              } else if (name.startsWith("glue_")) {
                child.material = glueMat.clone();
                animatedGlue.push({ mesh: child, stage: "glue_frame" });
              }
            }
          });

          rootGroup.add(obj);
          const m = Math.max(size.x, size.y, size.z, 0.4);
          camera.position.set(m * 1.45, m * 1.15, m * 1.65);
          controls.target.set(0, size.y / 2, 0);
          controls.update();
          setGlbLoaded(true);
        },
        undefined,
        () => {
          if (disposed) return;
          setGlbError("โหลดไฟล์ .glb ไม่สำเร็จ — แสดงโมเดล 3D จำลองจากขนาดจริงแทน");
          buildProceduralCabinet();
        }
      );
    } else if (isOpenCabinet) {
      buildProceduralCabinet();
    } else {
      // Generic fallback 3D box preview for other furniture categories
      const box = makeBoard(W, H, D, woodMainMat, edgeMat);
      box.position.set(0, H / 2, 0);
      rootGroup.add(box);
      animatedParts.push({
        group: box,
        restPos: box.position.clone(),
        explodeOffset: new THREE.Vector3(0, 0, 0),
        entryOffset: new THREE.Vector3(0, 0, 0),
        kind: "other",
      });
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const elapsed = (performance.now() - stepStartRef.current) / 1000;
      const progress = Math.min(1, elapsed / 0.9);
      const eased = 1 - Math.pow(1 - progress, 3);
      const curStage = stageRef.current;

      // Update wood X-Ray opacity
      for (const m of allWoodMats) {
        const targetTransparent = xrayRef.current;
        if (m.transparent !== targetTransparent) {
          m.transparent = targetTransparent;
          m.depthWrite = !targetTransparent;
          m.needsUpdate = true;
        }
        m.opacity = xrayRef.current ? 0.35 : 1;
      }

      // Visibility + animation per stage
      const showSides = curStage !== "glue_frame";
      const showShelf =
        curStage === "install_shelf" ||
        curStage === "install_back" ||
        curStage === "complete" ||
        curStage === "laminate";
      const showBack =
        curStage === "install_back" ||
        curStage === "complete" ||
        curStage === "laminate";

      for (const p of animatedParts) {
        if (p.kind === "side") p.group.visible = showSides;
        else if (p.kind === "shelf") p.group.visible = showShelf;
        else if (p.kind === "back") p.group.visible = showBack;
        else p.group.visible = true;

        const target = p.restPos.clone();
        if (curStage === "laminate") {
          target.addScaledVector(p.explodeOffset, 0.75);
        } else if (curStage === "assemble_frame" && p.kind === "side") {
          target.addScaledVector(p.entryOffset, 1 - eased);
        } else if (curStage === "install_shelf" && p.kind === "shelf") {
          target.addScaledVector(p.entryOffset, 1 - eased);
        } else if (curStage === "install_back" && p.kind === "back") {
          target.addScaledVector(p.entryOffset, 1 - eased);
        }
        p.group.position.copy(target);
      }

      // Fasteners animation
      for (const f of animatedFasteners) {
        const shouldShow =
          (curStage === "assemble_frame" && f.stage === "assemble_frame") ||
          (curStage === "install_shelf" && (f.stage === "assemble_frame" || f.stage === "install_shelf")) ||
          (curStage === "install_back") ||
          (curStage === "complete");
        f.mesh.visible = shouldShow;
        if (shouldShow) {
          const isCurrent = f.stage === curStage;
          const pos = f.restPos.clone();
          if (isCurrent) {
            pos.addScaledVector(f.driveOffset, 1 - eased);
          }
          f.mesh.position.copy(pos);
        }
      }

      // Pulsing glue strips
      const pulse = 0.5 + 0.4 * Math.sin(performance.now() * 0.006);
      for (const g of animatedGlue) {
        const show =
          (curStage === "glue_frame" && g.stage === "glue_frame") ||
          (curStage === "install_shelf" && g.stage === "install_shelf");
        g.mesh.visible = show;
        if (show && g.mesh.material instanceof THREE.MeshStandardMaterial) {
          g.mesh.material.opacity = pulse;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      renderer.dispose();
      edgeMat.dispose();
      screwMat.dispose();
      glueMat.dispose();
      allWoodMats.forEach((m) => m.dispose());
    };
  }, [
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    tierPlan.cutList,
    palette?.front,
    palette?.side,
    palette?.accent,
    palette?.stroke,
    modelAsset?.url,
    isOpenCabinet,
    screwsPerEdge,
  ]);

  const currentStep = checklist[stepIndex];
  const canPrev = stepIndex > 0;
  const canNext = stepIndex < checklist.length - 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Box className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
          <h3 className="text-base font-bold text-wood-text">
            มุมมองการประกอบ 3D{" "}
            <span className="text-xs font-normal text-wood-muted">
              {modelAsset && glbLoaded
                ? "(โมเดลจาก Blender .glb)"
                : "(จำลองจากขนาดจริง 1:1)"}
            </span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setXray((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              xray
                ? "border-wood-accent bg-wood-accent text-white"
                : "border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            X-Ray
          </button>
          <button
            type="button"
            onClick={() => setAnimTick((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1 text-xs font-semibold text-wood-text hover:bg-wood-soft"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            เล่นซ้ำ
          </button>
          <button
            type="button"
            onClick={() => cameraResetRef.current()}
            className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1 text-xs font-semibold text-wood-text hover:bg-wood-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            รีเซ็ตมุมมอง
          </button>
        </div>
      </div>

      {glbError && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {glbError}
        </p>
      )}

      {/* 3D Canvas */}
      <div className="relative overflow-hidden rounded-xl border border-wood-border bg-[#f3ede4]">
        <div ref={containerRef} className="h-[340px] w-full sm:h-[420px]" />

        {/* Legend overlay */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 text-[10px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-cyan-800">
            <span className="h-2 w-2 rounded-full bg-cyan-500" />
            แนวกาว
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-surface/90 px-2 py-0.5 text-amber-900">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            จุดยิงสกรู/ตะปู
          </span>
        </div>

        <span className="pointer-events-none absolute right-2.5 bottom-2 rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] text-white">
          ลากเพื่อหมุน · เลื่อนลูกกลิ้งเพื่อซูม
        </span>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-wood-border bg-wood-bg/60 p-3">
        <button
          type="button"
          disabled={!canPrev}
          onClick={() => onSelectStep(checklist[stepIndex - 1])}
          className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          ก่อนหน้า
        </button>
        <span className="px-2 text-xs font-bold text-wood-text">
          ขั้นที่ {stepIndex + 1} / {checklist.length}
        </span>
        <button
          type="button"
          disabled={!canNext}
          onClick={() => onSelectStep(checklist[stepIndex + 1])}
          className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft disabled:opacity-40"
        >
          ถัดไป
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Active step instructions */}
      {currentStep && compactStepFooter && (currentStep.assembly3d?.glueInstruction || currentStep.assembly3d?.fastenerSpec) && (
        <div className="flex flex-wrap gap-2">
          {currentStep.assembly3d?.glueInstruction && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-medium text-cyan-900">
              <Droplets className="h-3 w-3 text-cyan-600" aria-hidden="true" />
              {currentStep.assembly3d.glueInstruction}
            </span>
          )}
          {currentStep.assembly3d?.fastenerSpec && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
              <Wrench className="h-3 w-3 text-amber-600" aria-hidden="true" />
              {currentStep.assembly3d.fastenerSpec}
            </span>
          )}
        </div>
      )}

      {currentStep && !compactStepFooter && (
        <div className="rounded-xl border border-wood-accent/35 bg-wood-surface p-3.5 text-xs">
          <p className="font-bold text-wood-text">
            #{stepIndex + 1} {currentStep.title}
          </p>
          <p className="mt-1 leading-relaxed text-wood-muted">{currentStep.detail}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {currentStep.assembly3d?.glueInstruction && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-medium text-cyan-900">
                <Droplets className="h-3 w-3 text-cyan-600" aria-hidden="true" />
                {currentStep.assembly3d.glueInstruction}
              </span>
            )}
            {currentStep.assembly3d?.fastenerSpec && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                <Wrench className="h-3 w-3 text-amber-600" aria-hidden="true" />
                {currentStep.assembly3d.fastenerSpec}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
