import * as THREE from 'three';
import type { EquipmentId } from '../data/equipmentData';
import type { LabMaterialLibrary } from './materials';
import type { LabTextureSet } from './textures';

export interface ManualInteractionContext {
  raycaster: THREE.Raycaster;
  camera: THREE.Camera;
  setFeedback: (msg: string | null) => void;
}

export interface EquipmentModelHandle {
  id: EquipmentId;
  root: THREE.Group;
  collider: THREE.Mesh;
  interactiveMeshes: THREE.Object3D[];
  getHoverCursor?: (hitObject: THREE.Object3D) => string | null;
  onClickPart?: (hitObject: THREE.Object3D, ctx: ManualInteractionContext) => boolean;
  onDragStart?: (hitObject: THREE.Object3D, ctx: ManualInteractionContext) => boolean;
  onDragMove?: (ctx: ManualInteractionContext) => void;
  onDragEnd?: (ctx: ManualInteractionContext) => void;
  resetManual?: () => void;
  update: (dt: number, elapsed: number, demoActive: boolean) => boolean;
  dispose: () => void;
}

const _tmpVec = new THREE.Vector3();
const _tmpMat = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const _dragPlane = new THREE.Plane();
const _dragHit = new THREE.Vector3();
const _dragLocal = new THREE.Vector3();
const _planePoint = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function addContactShadow(
  parent: THREE.Group,
  mat: THREE.MeshBasicMaterial,
  w: number,
  d: number,
  x = 0,
  z = 0,
  disposables: THREE.BufferGeometry[],
) {
  const geo = new THREE.PlaneGeometry(w, d);
  disposables.push(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.003, z);
  parent.add(mesh);
  return mesh;
}

function createTestTubeGeometry(
  radius: number,
  height: number,
  disposables: THREE.BufferGeometry[],
): THREE.LatheGeometry {
  const wall = 0.006;
  const pts: THREE.Vector2[] = [];
  const segs = 12;

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * (Math.PI / 2);
    const r = Math.sin(a) * (radius - wall);
    const y = radius - Math.cos(a) * (radius - wall);
    pts.push(new THREE.Vector2(r, y));
  }
  pts.push(new THREE.Vector2(radius - wall, height - 0.015));
  pts.push(new THREE.Vector2(radius + 0.008, height));
  pts.push(new THREE.Vector2(radius + 0.011, height - 0.005));
  pts.push(new THREE.Vector2(radius, height - 0.018));
  for (let i = segs; i >= 0; i--) {
    const a = (i / segs) * (Math.PI / 2);
    const r = Math.sin(a) * radius;
    const y = radius - Math.cos(a) * radius;
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, 32);
  disposables.push(geo);
  return geo;
}

function buildTestTubeRack(
  mats: LabMaterialLibrary,
  disposables: THREE.BufferGeometry[],
): EquipmentModelHandle {
  const root = new THREE.Group();
  root.name = 'rack';

  // Exact proportions (1 cm = 0.058 units -> 240mm = 1.392, 70mm = 0.406, 85mm = 0.493, 60mm pegs = 0.348, hole dia 21mm = r 0.061)
  addContactShadow(root, mats.contactShadow, 1.65, 0.68, 0, 0, disposables);

  // 1. Solid wooden base plank (240 mm x 70 mm x 13 mm)
  const bw = 0.696;
  const bd = 0.203;
  const baseThick = 0.072;

  const baseShape = new THREE.Shape();
  baseShape.moveTo(-bw + 0.016, -bd);
  baseShape.lineTo(bw - 0.016, -bd);
  baseShape.quadraticCurveTo(bw, -bd, bw, -bd + 0.016);
  baseShape.lineTo(bw, bd - 0.016);
  baseShape.quadraticCurveTo(bw, bd, bw - 0.016, bd);
  baseShape.lineTo(-bw + 0.016, bd);
  baseShape.quadraticCurveTo(-bw, bd, -bw, bd - 0.016);
  baseShape.lineTo(-bw, -bd + 0.016);
  baseShape.quadraticCurveTo(-bw, -bd, -bw + 0.016, -bd);

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: baseThick,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  baseGeo.rotateX(-Math.PI / 2);
  disposables.push(baseGeo);
  const baseMesh = new THREE.Mesh(baseGeo, mats.woodNatural);
  baseMesh.position.y = 0.005;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  // 2. Two turned cylindrical side columns
  const backRowZ = -0.092;
  const frontPegZ = 0.105;
  const baseTopY = baseThick + 0.01;
  const upperBarBottomY = 0.422;
  const colHeight = upperBarBottomY - baseTopY;

  const pillarPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.04, 0),
    new THREE.Vector2(0.04, 0.028),
    new THREE.Vector2(0.032, 0.036),
    new THREE.Vector2(0.04, 0.044),
    new THREE.Vector2(0.038, colHeight * 0.5),
    new THREE.Vector2(0.04, colHeight - 0.044),
    new THREE.Vector2(0.032, colHeight - 0.036),
    new THREE.Vector2(0.04, colHeight - 0.028),
    new THREE.Vector2(0.04, colHeight),
    new THREE.Vector2(0, colHeight),
  ];
  const pillarGeo = new THREE.LatheGeometry(pillarPts, 28);
  disposables.push(pillarGeo);

  const pillarXs = [-0.585, 0.585];
  pillarXs.forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, mats.woodTrim);
    pillar.position.set(px, baseTopY, backRowZ);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    root.add(pillar);
  });

  // 3. Upper perforated wooden bar (total rack height = 85 mm = 0.493 units)
  const holeXs = [-0.415, -0.249, -0.083, 0.083, 0.249, 0.415];
  const holeRadius = 0.061; // 21 mm diameter

  const topShape = new THREE.Shape();
  const tw = 0.696;
  const td = 0.105;
  topShape.moveTo(-tw + 0.012, -td);
  topShape.lineTo(tw - 0.012, -td);
  topShape.quadraticCurveTo(tw, -td, tw, -td + 0.012);
  topShape.lineTo(tw, td - 0.012);
  topShape.quadraticCurveTo(tw, td, tw - 0.012, td);
  topShape.lineTo(-tw + 0.012, td);
  topShape.quadraticCurveTo(-tw, td, -tw, td - 0.012);
  topShape.lineTo(-tw, -td + 0.012);
  topShape.quadraticCurveTo(-tw, -td, -tw + 0.012, -td);

  holeXs.forEach((hx) => {
    const hole = new THREE.Path();
    hole.absarc(hx, 0, holeRadius, 0, Math.PI * 2, true);
    topShape.holes.push(hole);
  });

  const topDeckGeo = new THREE.ExtrudeGeometry(topShape, {
    depth: 0.062,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  topDeckGeo.rotateX(-Math.PI / 2);
  disposables.push(topDeckGeo);
  const topDeck = new THREE.Mesh(topDeckGeo, mats.woodNatural);
  topDeck.position.set(0, upperBarBottomY, backRowZ);
  topDeck.castShadow = true;
  topDeck.receiveShadow = true;
  root.add(topDeck);

  // Tenon plugs
  const tenonGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20);
  disposables.push(tenonGeo);
  pillarXs.forEach((px) => {
    const tenon = new THREE.Mesh(tenonGeo, mats.woodTrim);
    tenon.position.set(px, 0.49, backRowZ);
    root.add(tenon);
  });

  // 6 shallow recessed cup rings on base directly under each 21mm hole
  const cupGeo = new THREE.TorusGeometry(0.056, 0.008, 10, 28);
  cupGeo.rotateX(Math.PI / 2);
  disposables.push(cupGeo);
  holeXs.forEach((hx) => {
    const cup = new THREE.Mesh(cupGeo, mats.woodTrim);
    cup.position.set(hx, baseTopY + 0.002, backRowZ);
    cup.receiveShadow = true;
    root.add(cup);
  });

  // 4. 6 Front Wooden Drying Pegs (60 mm = 0.348 units tall)
  const pegHeight = 0.348;
  const pegGeo = new THREE.CylinderGeometry(0.023, 0.026, pegHeight, 20);
  disposables.push(pegGeo);
  const pegCapGeo = new THREE.SphereGeometry(0.023, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  disposables.push(pegCapGeo);

  holeXs.forEach((hx) => {
    const peg = new THREE.Mesh(pegGeo, mats.woodTrim);
    peg.position.set(hx, baseTopY + pegHeight * 0.5, frontPegZ);
    peg.castShadow = true;
    peg.receiveShadow = true;
    root.add(peg);

    const cap = new THREE.Mesh(pegCapGeo, mats.woodTrim);
    cap.position.set(hx, baseTopY + pegHeight, frontPegZ);
    root.add(cap);
  });

  // Slot highlight rings (visible only while user drags a test tube with the mouse)
  const slotRingGeo = new THREE.TorusGeometry(0.066, 0.007, 10, 28);
  slotRingGeo.rotateX(Math.PI / 2);
  const pegRingGeo = new THREE.TorusGeometry(0.042, 0.006, 10, 24);
  pegRingGeo.rotateX(Math.PI / 2);
  disposables.push(slotRingGeo, pegRingGeo);

  const slotMaterials: THREE.MeshBasicMaterial[] = [];
  const holeRings: THREE.Mesh[] = [];
  const pegRings: THREE.Mesh[] = [];

  holeXs.forEach((hx) => {
    const hMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
    });
    slotMaterials.push(hMat);
    const hRing = new THREE.Mesh(slotRingGeo, hMat);
    hRing.position.set(hx, 0.492, backRowZ);
    hRing.visible = false;
    root.add(hRing);
    holeRings.push(hRing);

    const pMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.45,
    });
    slotMaterials.push(pMat);
    const pRing = new THREE.Mesh(pegRingGeo, pMat);
    pRing.position.set(hx, baseTopY + pegHeight + 0.024, frontPegZ);
    pRing.visible = false;
    root.add(pRing);
    pegRings.push(pRing);
  });

  // 5. Empty glass test tubes (150 mm = 15 cm, within standard 75–200 mm; Ø 16.5 mm fits 21 mm hole)
  const tubeHeight = 0.87;
  const tubeGeo = createTestTubeGeometry(0.048, tubeHeight, disposables);
  const grabTubeGeo = new THREE.CylinderGeometry(0.088, 0.088, tubeHeight + 0.08, 12);
  disposables.push(grabTubeGeo);
  const grabTubeMat = new THREE.MeshBasicMaterial({ visible: false });

  // Invisible hit mesh on wooden rack base so grabbing the rack frame moves the rack on the bench
  const rackFrameHitGeo = new THREE.BoxGeometry(1.42, 0.52, 0.44);
  disposables.push(rackFrameHitGeo);
  const rackFrameHit = new THREE.Mesh(rackFrameHitGeo, grabTubeMat);
  rackFrameHit.position.set(0, 0.26, 0);
  rackFrameHit.userData.rackFrame = true;
  root.add(rackFrameHit);

  interface RackTubeState {
    group: THREE.Group;
    slotType: 'hole' | 'peg';
    slotIndex: number;
    defaultSlotType: 'hole' | 'peg';
    defaultSlotIndex: number;
    dragX: number;
    dragY: number;
    dragZ: number;
    dragRotX: number;
  }

  const interactiveMeshes: THREE.Object3D[] = [];
  const rackTubes: RackTubeState[] = [];

  const getSlotPose = (slotType: 'hole' | 'peg', slotIndex: number) => {
    const x = holeXs[slotIndex];
    if (slotType === 'hole') {
      return { x, y: baseTopY + 0.004, z: backRowZ, rotX: 0 };
    }
    // Inverted 15 cm tube rests with open mouth at wooden base so 60 mm drying peg fits inside
    return { x, y: baseTopY + 0.008 + tubeHeight, z: frontPegZ, rotX: Math.PI };
  };

  const tubeSpecs: {
    slotType: 'hole' | 'peg';
    slotIndex: number;
  }[] = [
    { slotType: 'hole', slotIndex: 0 },
    { slotType: 'hole', slotIndex: 1 },
    { slotType: 'hole', slotIndex: 2 },
    { slotType: 'peg', slotIndex: 5 },
  ];

  tubeSpecs.forEach((spec, idx) => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(tubeGeo, mats.glassClear);
    glass.castShadow = true;
    glass.renderOrder = 2;
    g.add(glass);

    const grabHit = new THREE.Mesh(grabTubeGeo, grabTubeMat);
    grabHit.position.y = tubeHeight * 0.5;
    grabHit.userData.tubeIndex = idx;
    g.add(grabHit);
    interactiveMeshes.push(grabHit);

    const pose = getSlotPose(spec.slotType, spec.slotIndex);
    g.position.set(pose.x, pose.y, pose.z);
    g.rotation.x = pose.rotX;
    root.add(g);

    rackTubes.push({
      group: g,
      slotType: spec.slotType,
      slotIndex: spec.slotIndex,
      defaultSlotType: spec.slotType,
      defaultSlotIndex: spec.slotIndex,
      dragX: pose.x,
      dragY: pose.y,
      dragZ: pose.z,
      dragRotX: pose.rotX,
    });
  });

  // Put rackFrameHit after tubes in interactiveMeshes so grabbing a tube takes priority
  interactiveMeshes.push(rackFrameHit);

  // Collider
  const colGeo = new THREE.BoxGeometry(1.52, 1.05, 0.52);
  disposables.push(colGeo);
  const collider = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ visible: false }));
  collider.position.set(0, 0.52, 0);
  collider.userData.equipmentId = 'rack';
  root.add(collider);

  let demoClock = 0;
  let draggingIdx: number | null = null;
  let draggingRack = false;
  let rackDragOffset = { x: 0, z: 0 };
  let hoverTargetType: 'hole' | 'peg' = 'hole';
  let hoverTargetIndex = 0;

  const findNearestAvailableSlot = (
    lx: number,
    lz: number,
    movingIdx: number,
  ): { slotType: 'hole' | 'peg'; slotIndex: number } => {
    const preferPeg = lz > 0.012;
    const slotType: 'hole' | 'peg' = preferPeg ? 'peg' : 'hole';

    let bestIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < holeXs.length; i++) {
      const occupied = rackTubes.some(
        (t, idx) => idx !== movingIdx && t.slotType === slotType && t.slotIndex === i,
      );
      if (occupied) continue;
      const d = Math.abs(lx - holeXs[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }
    return { slotType, slotIndex: bestIndex };
  };

  const updateSlotRings = (show: boolean, activeType?: 'hole' | 'peg', activeIdx?: number) => {
    for (let i = 0; i < holeXs.length; i++) {
      const holeBusy = rackTubes.some(
        (t, idx) => idx !== draggingIdx && t.slotType === 'hole' && t.slotIndex === i,
      );
      const pegBusy = rackTubes.some(
        (t, idx) => idx !== draggingIdx && t.slotType === 'peg' && t.slotIndex === i,
      );

      holeRings[i].visible = show && !holeBusy;
      pegRings[i].visible = show && !pegBusy;

      const hMat = holeRings[i].material as THREE.MeshBasicMaterial;
      const pMat = pegRings[i].material as THREE.MeshBasicMaterial;

      const isHoleTarget = show && activeType === 'hole' && activeIdx === i;
      const isPegTarget = show && activeType === 'peg' && activeIdx === i;

      hMat.color.setHex(isHoleTarget ? 0x2dd4bf : 0x38bdf8);
      hMat.opacity = isHoleTarget ? 0.95 : 0.35;
      holeRings[i].scale.setScalar(isHoleTarget ? 1.15 : 1);

      pMat.color.setHex(isPegTarget ? 0x2dd4bf : 0x38bdf8);
      pMat.opacity = isPegTarget ? 0.95 : 0.35;
      pegRings[i].scale.setScalar(isPegTarget ? 1.18 : 1);
    }
  };

  return {
    id: 'rack',
    root,
    collider,
    interactiveMeshes,
    getHoverCursor: () => 'grab',
    onDragStart: (hitObject, ctx) => {
      if (hitObject.userData.rackFrame) {
        draggingRack = true;
        _planePoint.set(0, 0.14, 0);
        _dragPlane.setFromNormalAndCoplanarPoint(_up, _planePoint);
        if (ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
          rackDragOffset.x = root.position.x - _dragHit.x;
          rackDragOffset.z = root.position.z - _dragHit.z;
        } else {
          rackDragOffset = { x: 0, z: 0 };
        }
        ctx.setFeedback('Đang di chuyển giá để ống nghiệm trên mặt bàn.');
        return true;
      }

      const idx = hitObject.userData.tubeIndex;
      if (typeof idx !== 'number') return false;
      draggingIdx = idx;
      const tube = rackTubes[idx];
      tube.dragX = tube.group.position.x;
      tube.dragY = 0.68;
      tube.dragZ = tube.group.position.z;
      tube.dragRotX = tube.group.rotation.x;

      _planePoint.set(0, 0.68, 0);
      root.localToWorld(_planePoint);
      _dragPlane.setFromNormalAndCoplanarPoint(_up, _planePoint);

      const nearest = findNearestAvailableSlot(tube.dragX, tube.dragZ, idx);
      hoverTargetType = nearest.slotType;
      hoverTargetIndex = nearest.slotIndex;
      updateSlotRings(true, hoverTargetType, hoverTargetIndex);

      ctx.setFeedback(
        'Đang nhấc ống nghiệm trống 15 cm — kéo sang lỗ Ø 21 mm hoặc cọc úp 60 mm rồi thả chuột.',
      );
      return true;
    },
    onDragMove: (ctx) => {
      if (draggingRack) {
        if (!ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;
        root.position.x = THREE.MathUtils.clamp(_dragHit.x + rackDragOffset.x, -4.5, 4.5);
        root.position.z = THREE.MathUtils.clamp(_dragHit.z + rackDragOffset.z, -1.3, 1.45);
        root.position.y = 0.12;
        return;
      }

      if (draggingIdx === null) return;
      if (!ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;
      root.worldToLocal(_dragLocal.copy(_dragHit));

      const lx = THREE.MathUtils.clamp(_dragLocal.x, -0.58, 0.58);
      const lz = THREE.MathUtils.clamp(_dragLocal.z, -0.22, 0.24);
      const tube = rackTubes[draggingIdx];
      tube.dragX = lx;
      tube.dragZ = lz;

      const nearest = findNearestAvailableSlot(lx, lz, draggingIdx);
      hoverTargetType = nearest.slotType;
      hoverTargetIndex = nearest.slotIndex;
      tube.dragY = hoverTargetType === 'peg' ? baseTopY + 0.22 + tubeHeight : 0.68;
      tube.dragRotX = hoverTargetType === 'peg' ? Math.PI : 0;

      updateSlotRings(true, hoverTargetType, hoverTargetIndex);
    },
    onDragEnd: (ctx) => {
      if (draggingRack) {
        draggingRack = false;
        root.position.y = 0;
        ctx.setFeedback('Đã đặt lại giá để ống nghiệm trên mặt bàn.');
        return;
      }

      if (draggingIdx === null) return;
      const tube = rackTubes[draggingIdx];
      tube.slotType = hoverTargetType;
      tube.slotIndex = hoverTargetIndex;

      const label =
        hoverTargetType === 'hole'
          ? `Đã cắm ống nghiệm trống vào lỗ Ø 21 mm số ${hoverTargetIndex + 1}.`
          : `Đã úp ngược ống nghiệm lên cọc gỗ 60 mm số ${hoverTargetIndex + 1} để ráo nước.`;
      ctx.setFeedback(label);

      draggingIdx = null;
      updateSlotRings(false);
    },
    resetManual: () => {
      draggingIdx = null;
      draggingRack = false;
      updateSlotRings(false);
      rackTubes.forEach((t) => {
        t.slotType = t.defaultSlotType;
        t.slotIndex = t.defaultSlotIndex;
      });
    },
    update: (dt, _elapsed, demoActive) => {
      if (demoActive) {
        demoClock = (demoClock + dt) % 4.6;
        const startX = holeXs[1];
        const targetX = holeXs[4];
        const restY = baseTopY + 0.004;
        const liftY = 0.64;

        let tx = startX;
        let ty = restY;
        let tzRot = 0;

        if (demoClock < 1.0) {
          const u = THREE.MathUtils.smoothstep(demoClock, 0, 1.0);
          tx = startX;
          ty = THREE.MathUtils.lerp(restY, liftY, u);
        } else if (demoClock < 2.0) {
          const u = THREE.MathUtils.smoothstep(demoClock, 1.0, 2.0);
          tx = THREE.MathUtils.lerp(startX, targetX, u);
          ty = liftY + Math.sin(u * Math.PI) * 0.05;
          tzRot = -Math.sin(u * Math.PI) * 0.06;
        } else if (demoClock < 2.9) {
          const u = THREE.MathUtils.smoothstep(demoClock, 2.0, 2.9);
          tx = targetX;
          ty = THREE.MathUtils.lerp(liftY, restY, u);
        } else if (demoClock < 3.6) {
          tx = targetX;
          ty = restY;
        } else if (demoClock < 4.1) {
          const u = THREE.MathUtils.smoothstep(demoClock, 3.6, 4.1);
          tx = targetX;
          ty = THREE.MathUtils.lerp(restY, liftY, u);
        } else {
          const u = THREE.MathUtils.smoothstep(demoClock, 4.1, 4.6);
          tx = THREE.MathUtils.lerp(targetX, startX, u);
          ty = THREE.MathUtils.lerp(liftY, restY, Math.pow(u, 2.4));
        }

        const movingTube = rackTubes[1];
        movingTube.group.position.x = THREE.MathUtils.damp(movingTube.group.position.x, tx, 14, dt);
        movingTube.group.position.y = THREE.MathUtils.damp(movingTube.group.position.y, ty, 14, dt);
        movingTube.group.position.z = THREE.MathUtils.damp(
          movingTube.group.position.z,
          backRowZ,
          14,
          dt,
        );
        movingTube.group.rotation.x = THREE.MathUtils.damp(movingTube.group.rotation.x, 0, 14, dt);
        movingTube.group.rotation.z = THREE.MathUtils.damp(
          movingTube.group.rotation.z,
          tzRot,
          12,
          dt,
        );
        return true;
      }

      demoClock = 0;
      let settling = draggingIdx !== null || draggingRack;

      rackTubes.forEach((tube, idx) => {
        if (draggingIdx === idx) {
          tube.group.position.x = THREE.MathUtils.damp(tube.group.position.x, tube.dragX, 18, dt);
          tube.group.position.y = THREE.MathUtils.damp(tube.group.position.y, tube.dragY, 16, dt);
          tube.group.position.z = THREE.MathUtils.damp(tube.group.position.z, tube.dragZ, 18, dt);
          tube.group.rotation.x = THREE.MathUtils.damp(tube.group.rotation.x, tube.dragRotX, 14, dt);
          tube.group.rotation.z = THREE.MathUtils.damp(tube.group.rotation.z, 0, 14, dt);
        } else {
          const pose = getSlotPose(tube.slotType, tube.slotIndex);
          tube.group.position.x = THREE.MathUtils.damp(tube.group.position.x, pose.x, 11, dt);
          tube.group.position.y = THREE.MathUtils.damp(tube.group.position.y, pose.y, 11, dt);
          tube.group.position.z = THREE.MathUtils.damp(tube.group.position.z, pose.z, 11, dt);
          tube.group.rotation.x = THREE.MathUtils.damp(tube.group.rotation.x, pose.rotX, 11, dt);
          tube.group.rotation.z = THREE.MathUtils.damp(tube.group.rotation.z, 0, 11, dt);
          if (
            Math.abs(tube.group.position.x - pose.x) > 0.002 ||
            Math.abs(tube.group.position.y - pose.y) > 0.002 ||
            Math.abs(tube.group.position.z - pose.z) > 0.002 ||
            Math.abs(tube.group.rotation.x - pose.rotX) > 0.004
          ) {
            settling = true;
          }
        }
      });
      return settling;
    },
    dispose: () => {
      grabTubeMat.dispose();
      slotMaterials.forEach((m) => m.dispose());
      (collider.material as THREE.Material).dispose();
    },
  };
}

function buildWoodenClamp(
  mats: LabMaterialLibrary,
  textures: LabTextureSet,
  disposables: THREE.BufferGeometry[],
): EquipmentModelHandle {
  const root = new THREE.Group();
  root.name = 'clamp';

  addContactShadow(root, mats.contactShadow, 1.35, 0.72, 0.12, 0, disposables);

  const clampAssembly = new THREE.Group();
  root.add(clampAssembly);

  // Lower long tapered wooden handle arm
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(0.76, -0.008);
  lowerShape.quadraticCurveTo(0.785, -0.02, 0.76, -0.032);
  lowerShape.lineTo(0.18, -0.056);
  lowerShape.lineTo(-0.34, -0.062);
  lowerShape.quadraticCurveTo(-0.365, -0.04, -0.355, -0.006);
  lowerShape.lineTo(-0.275, -0.006);
  lowerShape.quadraticCurveTo(-0.22, -0.052, -0.165, -0.006);
  lowerShape.lineTo(-0.02, -0.006);
  lowerShape.lineTo(0.14, 0.004);
  lowerShape.lineTo(0.76, -0.008);
  lowerShape.closePath();

  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.0045,
    bevelSegments: 3,
  });
  lowerGeo.translate(0, 0, -0.036);
  disposables.push(lowerGeo);

  // Upper shorter lever jaw
  const upperShape = new THREE.Shape();
  upperShape.moveTo(-0.355, 0.006);
  upperShape.quadraticCurveTo(-0.365, 0.042, -0.335, 0.062);
  upperShape.lineTo(0.14, 0.064);
  upperShape.quadraticCurveTo(0.165, 0.062, 0.155, 0.042);
  upperShape.lineTo(0.085, 0.008);
  upperShape.lineTo(-0.02, 0.006);
  upperShape.lineTo(-0.165, 0.006);
  upperShape.quadraticCurveTo(-0.22, 0.052, -0.275, 0.006);
  upperShape.closePath();

  const upperGeo = new THREE.ExtrudeGeometry(upperShape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.0045,
    bevelSegments: 3,
  });
  upperGeo.translate(0, 0, -0.036);
  disposables.push(upperGeo);

  const upperJawPivot = new THREE.Group();
  const upperArmMesh = new THREE.Mesh(upperGeo, mats.woodClampDark);
  upperArmMesh.castShadow = true;
  upperArmMesh.receiveShadow = true;
  upperJawPivot.add(upperArmMesh);
  clampAssembly.add(upperJawPivot);

  const lowerJawPivot = new THREE.Group();
  const lowerArmMesh = new THREE.Mesh(lowerGeo, mats.woodClampDark);
  lowerArmMesh.castShadow = true;
  lowerArmMesh.receiveShadow = true;
  lowerJawPivot.add(lowerArmMesh);
  clampAssembly.add(lowerJawPivot);

  // Darker recessed mechanical details: serrated jaw grip ribs, finger-press grooves & spring notches
  const jawRibGeo = new THREE.CylinderGeometry(0.0036, 0.0036, 0.074, 10);
  jawRibGeo.rotateX(Math.PI / 2);
  const grooveGeo = new THREE.BoxGeometry(0.009, 0.005, 0.066);
  const springNotchGeo = new THREE.BoxGeometry(0.022, 0.008, 0.078);
  const thumbRidgeGeo = new THREE.BoxGeometry(0.018, 0.012, 0.072);
  disposables.push(jawRibGeo, grooveGeo, springNotchGeo, thumbRidgeGeo);

  const gripAngles = [-0.82, -0.28, 0.28, 0.82];
  gripAngles.forEach((ga) => {
    const uRib = new THREE.Mesh(jawRibGeo, mats.woodClampInner);
    uRib.position.set(-0.22 + Math.sin(ga) * 0.038, 0.012 + Math.cos(ga) * 0.024, 0);
    upperJawPivot.add(uRib);

    const lRib = new THREE.Mesh(jawRibGeo, mats.woodClampInner);
    lRib.position.set(-0.22 + Math.sin(ga) * 0.038, -0.012 - Math.cos(ga) * 0.024, 0);
    lowerJawPivot.add(lRib);
  });

  // Ergonomic thumb-press grooves & end ridge on upper lever
  [0.04, 0.065, 0.09, 0.115].forEach((gx) => {
    const g = new THREE.Mesh(grooveGeo, mats.woodClampInner);
    g.position.set(gx, 0.065, 0);
    upperJawPivot.add(g);
  });
  const thumbStop = new THREE.Mesh(thumbRidgeGeo, mats.woodClampInner);
  thumbStop.position.set(0.142, 0.066, 0);
  upperJawPivot.add(thumbStop);

  // Rear handle grip grooves on lower long arm
  [0.26, 0.31, 0.36, 0.41, 0.46].forEach((gx) => {
    const gTop = new THREE.Mesh(grooveGeo, mats.woodClampInner);
    gTop.position.set(gx, 0.004, 0);
    lowerJawPivot.add(gTop);
    const gBot = new THREE.Mesh(grooveGeo, mats.woodClampInner);
    gBot.position.set(gx, -0.044, 0);
    gBot.rotation.z = 0.04;
    lowerJawPivot.add(gBot);
  });

  // Spring-retention notches on both wooden arms
  const upperNotch = new THREE.Mesh(springNotchGeo, mats.woodClampInner);
  upperNotch.position.set(-0.082, 0.062, 0);
  upperJawPivot.add(upperNotch);
  const lowerNotch = new THREE.Mesh(springNotchGeo, mats.woodClampInner);
  lowerNotch.position.set(0.095, -0.056, 0);
  lowerJawPivot.add(lowerNotch);

  // Heavy coiled steel torsion spring with crisp tension legs
  const springPts: THREE.Vector3[] = [];
  springPts.push(new THREE.Vector3(-0.082, 0.064, 0.048));
  springPts.push(new THREE.Vector3(-0.055, 0.048, 0.048));
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const angle = t * Math.PI * 5;
    const x = Math.cos(angle) * 0.025;
    const y = Math.sin(angle) * 0.025 + 0.004;
    const z = (0.5 - t) * 0.094;
    springPts.push(new THREE.Vector3(x, y, z));
  }
  springPts.push(new THREE.Vector3(0.055, -0.034, -0.048));
  springPts.push(new THREE.Vector3(0.095, -0.054, -0.048));

  const springCurve = new THREE.CatmullRomCurve3(springPts);
  const springGeo = new THREE.TubeGeometry(springCurve, 72, 0.0062, 10, false);
  disposables.push(springGeo);
  const springMesh = new THREE.Mesh(springGeo, mats.steelSpring);
  springMesh.castShadow = true;
  clampAssembly.add(springMesh);

  // Central steel pivot pin + side retaining washers + domed rivet caps
  const pinGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.098, 20);
  pinGeo.rotateX(Math.PI / 2);
  const washerGeo = new THREE.CylinderGeometry(0.021, 0.021, 0.0045, 24);
  washerGeo.rotateX(Math.PI / 2);
  const rivetCapGeo = new THREE.SphereGeometry(0.013, 14, 10);
  disposables.push(pinGeo, washerGeo, rivetCapGeo);

  const pinMesh = new THREE.Mesh(pinGeo, mats.steelSpring);
  pinMesh.position.set(0, 0.004, 0);
  clampAssembly.add(pinMesh);

  [-0.041, 0.041].forEach((wz) => {
    const washer = new THREE.Mesh(washerGeo, mats.darkIron);
    washer.position.set(0, 0.004, wz);
    clampAssembly.add(washer);
  });
  [-0.049, 0.049].forEach((cz) => {
    const cap = new THREE.Mesh(rivetCapGeo, mats.steelSpring);
    cap.position.set(0, 0.004, cz);
    cap.scale.set(1, 1, 0.55);
    clampAssembly.add(cap);
  });

  // Generous invisible grab box attached to clampAssembly
  const grabClampGeo = new THREE.BoxGeometry(1.25, 0.24, 0.24);
  disposables.push(grabClampGeo);
  const grabClampMat = new THREE.MeshBasicMaterial({ visible: false });
  const grabClamp = new THREE.Mesh(grabClampGeo, grabClampMat);
  grabClamp.position.set(0.2, 0, 0);
  grabClamp.userData.clampPart = 'clamp';
  clampAssembly.add(grabClamp);

  clampAssembly.position.set(-0.12, 0.064, 0);
  clampAssembly.rotation.set(0, 0.25, 0);

  // Demo Test Tube + 1/3 Rule Scale Overlay (hidden when idle)
  const demoUnit = new THREE.Group();
  demoUnit.visible = false;
  root.add(demoUnit);

  const demoTubePivot = new THREE.Group();
  demoTubePivot.position.set(-0.26, 0.56, 0);
  demoUnit.add(demoTubePivot);

  const tubeHeight = 0.87; // 150 mm (15 cm) empty glass test tube
  const demoTubeGeo = createTestTubeGeometry(0.054, tubeHeight, disposables);

  const demoTubeMesh = new THREE.Mesh(demoTubeGeo, mats.glassClear);
  demoTubeMesh.position.y = -tubeHeight * 0.5;
  demoTubeMesh.castShadow = true;
  demoTubeMesh.renderOrder = 2;
  demoTubePivot.add(demoTubeMesh);

  const oneThirdY = tubeHeight / 2 - tubeHeight / 3;
  const ringGeo = new THREE.TorusGeometry(0.064, 0.006, 12, 32);
  ringGeo.rotateX(Math.PI / 2);
  disposables.push(ringGeo);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x0f766e,
    transparent: true,
    opacity: 0.9,
  });
  const oneThirdRing = new THREE.Mesh(ringGeo, ringMat);
  oneThirdRing.position.y = oneThirdY;
  demoTubePivot.add(oneThirdRing);

  const ruleGeo = new THREE.PlaneGeometry(0.46, 0.92);
  disposables.push(ruleGeo);
  const ruleMat = new THREE.MeshBasicMaterial({
    map: textures.clampRuleMap,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rulePlane = new THREE.Mesh(ruleGeo, ruleMat);
  rulePlane.position.set(0.28, 0, 0.02);
  demoTubePivot.add(rulePlane);

  const colGeo = new THREE.BoxGeometry(1.15, 0.72, 0.65);
  disposables.push(colGeo);
  const collider = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ visible: false }));
  collider.position.set(0, 0.36, 0);
  collider.userData.equipmentId = 'clamp';
  root.add(collider);

  let demoTime = 0;
  let manualActive = false;
  let isGrabbingClamp = false;
  let manualClampX = 0.045;
  let manualClampY = 0.56 + oneThirdY;
  let manualTiltZ = 0;
  let clampSnappedToTube = true;

  return {
    id: 'clamp',
    root,
    collider,
    interactiveMeshes: [grabClamp],
    getHoverCursor: () => 'grab',
    onDragStart: (_hit, ctx) => {
      manualActive = true;
      isGrabbingClamp = true;
      manualTiltZ = 0;
      demoUnit.visible = true;

      _planePoint.set(0, 0.56, 0);
      root.localToWorld(_planePoint);
      ctx.camera.getWorldDirection(_camDir).negate();
      _camDir.y = 0;
      if (_camDir.lengthSq() < 0.01) _camDir.set(0, 0, 1);
      _camDir.normalize();
      _dragPlane.setFromNormalAndCoplanarPoint(_camDir, _planePoint);

      ctx.setFeedback('Giữ chuột kéo kẹp gỗ di chuyển tự do và thả lên ống nghiệm tại vạch 1/3.');
      return true;
    },
    onDragMove: (ctx) => {
      if (!isGrabbingClamp) return;
      if (!ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;
      root.worldToLocal(_dragLocal.copy(_dragHit));
      manualClampX = THREE.MathUtils.clamp(_dragLocal.x, -0.55, 0.65);
      manualClampY = THREE.MathUtils.clamp(_dragLocal.y, 0.14, 0.96);

      const exactY = 0.56 + oneThirdY;
      const inZone = Math.abs(manualClampX) < 0.25 && Math.abs(manualClampY - exactY) <= 0.085;
      ringMat.color.setHex(inZone ? 0x10b981 : 0xf59e0b);
    },
    onDragEnd: (ctx) => {
      isGrabbingClamp = false;
      const exactY = 0.56 + oneThirdY;
      if (Math.abs(manualClampX) > 0.26) {
        clampSnappedToTube = false;
        manualTiltZ = 0;
        ringMat.color.setHex(0x0f766e);
        ctx.setFeedback('Kéo kẹp gỗ lại gần ống nghiệm và thả ra tại vạch 1/3.');
        return;
      }

      clampSnappedToTube = true;
      manualClampX = 0.005;
      const diff = manualClampY - exactY;
      if (Math.abs(diff) <= 0.085) {
        manualClampY = exactY;
        manualTiltZ = 0.32;
        ringMat.color.setHex(0x10b981);
        ctx.setFeedback('Chuẩn quy tắc 1/3! Đã kẹp chắc chắn ở vị trí 1/3 tính từ miệng ống.');
      } else if (diff > 0.085) {
        manualTiltZ = 0;
        ringMat.color.setHex(0xf59e0b);
        ctx.setFeedback('Hơi sát miệng ống! Hãy kéo kẹp xuống đúng vạch 1/3.');
      } else {
        manualTiltZ = 0;
        ringMat.color.setHex(0xf59e0b);
        ctx.setFeedback('Vị trí kẹp hơi thấp! Hãy kéo kẹp lên đúng vạch 1/3 từ miệng ống.');
      }
    },
    resetManual: () => {
      manualActive = false;
      isGrabbingClamp = false;
      manualClampX = 0.045;
      manualClampY = 0.56 + oneThirdY;
      manualTiltZ = 0;
      clampSnappedToTube = true;
      ringMat.color.setHex(0x0f766e);
    },
    update: (dt, _elapsed, demoActive) => {
      if (demoActive) {
        manualActive = false;
        isGrabbingClamp = false;
        demoUnit.visible = true;
        ringMat.color.setHex(0x0f766e);
        demoTime += dt;

        const phase = demoTime % 5.2;
        const clampedY = 0.56 + oneThirdY;

        let targetClampX = 0.05;
        let targetClampY = clampedY;
        let targetJawAngle = 0.045;
        let targetTiltZ = 0;

        if (phase < 1.1) {
          const u = THREE.MathUtils.smoothstep(phase, 0, 1.1);
          targetClampX = THREE.MathUtils.lerp(0.25, 0.12, u);
          targetClampY = THREE.MathUtils.lerp(0.2, clampedY, u);
          targetJawAngle = THREE.MathUtils.lerp(0.02, 0.24, u);
          targetTiltZ = 0;
        } else if (phase < 1.9) {
          const u = THREE.MathUtils.smoothstep(phase, 1.1, 1.9);
          targetClampX = THREE.MathUtils.lerp(0.12, 0.005, u);
          targetClampY = clampedY;
          targetJawAngle = THREE.MathUtils.lerp(0.24, 0.095, u);
          targetTiltZ = 0;
        } else if (phase < 4.3) {
          const u = THREE.MathUtils.smoothstep(phase, 1.9, 2.7);
          targetTiltZ = THREE.MathUtils.lerp(0, 0.34, u);
          targetJawAngle = 0.095;
          targetClampX = 0.005 - Math.sin(targetTiltZ) * oneThirdY;
          targetClampY = 0.56 + Math.cos(targetTiltZ) * oneThirdY;
        } else {
          const u = THREE.MathUtils.smoothstep(phase, 4.3, 5.2);
          targetTiltZ = THREE.MathUtils.lerp(0.34, 0, u);
          targetJawAngle = THREE.MathUtils.lerp(0.095, 0.22, u);
          targetClampX = THREE.MathUtils.lerp(0.005 - Math.sin(0.34) * oneThirdY, 0.18, u);
          targetClampY = clampedY;
        }

        clampAssembly.position.x = THREE.MathUtils.damp(
          clampAssembly.position.x,
          targetClampX,
          10,
          dt,
        );
        clampAssembly.position.y = THREE.MathUtils.damp(
          clampAssembly.position.y,
          targetClampY,
          10,
          dt,
        );
        clampAssembly.position.z = THREE.MathUtils.damp(clampAssembly.position.z, 0, 10, dt);
        clampAssembly.rotation.x = THREE.MathUtils.damp(
          clampAssembly.rotation.x,
          Math.PI / 2,
          10,
          dt,
        );
        clampAssembly.rotation.y = THREE.MathUtils.damp(clampAssembly.rotation.y, 0, 10, dt);
        clampAssembly.rotation.z = THREE.MathUtils.damp(
          clampAssembly.rotation.z,
          targetTiltZ,
          10,
          dt,
        );

        upperJawPivot.rotation.z = THREE.MathUtils.damp(
          upperJawPivot.rotation.z,
          -targetJawAngle,
          12,
          dt,
        );
        lowerJawPivot.rotation.z = THREE.MathUtils.damp(
          lowerJawPivot.rotation.z,
          targetJawAngle,
          12,
          dt,
        );
        demoTubePivot.rotation.z = THREE.MathUtils.damp(
          demoTubePivot.rotation.z,
          targetTiltZ,
          10,
          dt,
        );
        return true;
      }

      demoTime = 0;

      if (manualActive) {
        demoUnit.visible = true;
        const offsetFromCenter = manualClampY - 0.56;
        const tx = isGrabbingClamp
          ? manualClampX
          : clampSnappedToTube
            ? 0.005 - Math.sin(manualTiltZ) * offsetFromCenter
            : manualClampX;
        const ty = isGrabbingClamp
          ? manualClampY
          : clampSnappedToTube
            ? 0.56 + Math.cos(manualTiltZ) * offsetFromCenter
            : manualClampY;
        const jawAngle = isGrabbingClamp ? 0.23 : clampSnappedToTube ? 0.095 : 0.02;

        clampAssembly.position.x = THREE.MathUtils.damp(clampAssembly.position.x, tx, 16, dt);
        clampAssembly.position.y = THREE.MathUtils.damp(clampAssembly.position.y, ty, 16, dt);
        clampAssembly.position.z = THREE.MathUtils.damp(clampAssembly.position.z, 0, 16, dt);
        clampAssembly.rotation.x = THREE.MathUtils.damp(
          clampAssembly.rotation.x,
          Math.PI / 2,
          12,
          dt,
        );
        clampAssembly.rotation.y = THREE.MathUtils.damp(clampAssembly.rotation.y, 0, 12, dt);
        clampAssembly.rotation.z = THREE.MathUtils.damp(
          clampAssembly.rotation.z,
          manualTiltZ,
          10,
          dt,
        );
        upperJawPivot.rotation.z = THREE.MathUtils.damp(
          upperJawPivot.rotation.z,
          -jawAngle,
          14,
          dt,
        );
        lowerJawPivot.rotation.z = THREE.MathUtils.damp(
          lowerJawPivot.rotation.z,
          jawAngle,
          14,
          dt,
        );
        demoTubePivot.rotation.z = THREE.MathUtils.damp(
          demoTubePivot.rotation.z,
          manualTiltZ,
          10,
          dt,
        );
        return (
          isGrabbingClamp ||
          Math.abs(clampAssembly.position.x - tx) > 0.003 ||
          Math.abs(clampAssembly.position.y - ty) > 0.003 ||
          Math.abs(clampAssembly.rotation.z - manualTiltZ) > 0.004 ||
          Math.abs(lowerJawPivot.rotation.z - jawAngle) > 0.004
        );
      }

      demoUnit.visible = false;
      clampAssembly.position.x = THREE.MathUtils.damp(clampAssembly.position.x, -0.12, 7, dt);
      clampAssembly.position.y = THREE.MathUtils.damp(clampAssembly.position.y, 0.064, 7, dt);
      clampAssembly.position.z = THREE.MathUtils.damp(clampAssembly.position.z, 0, 7, dt);
      clampAssembly.rotation.x = THREE.MathUtils.damp(clampAssembly.rotation.x, 0, 7, dt);
      clampAssembly.rotation.y = THREE.MathUtils.damp(clampAssembly.rotation.y, 0.25, 7, dt);
      clampAssembly.rotation.z = THREE.MathUtils.damp(clampAssembly.rotation.z, 0, 7, dt);
      upperJawPivot.rotation.z = THREE.MathUtils.damp(upperJawPivot.rotation.z, 0, 8, dt);
      lowerJawPivot.rotation.z = THREE.MathUtils.damp(lowerJawPivot.rotation.z, 0, 8, dt);
      return (
        Math.abs(clampAssembly.position.x - -0.12) > 0.003 ||
        Math.abs(clampAssembly.rotation.x) > 0.004
      );
    },
    dispose: () => {
      grabClampMat.dispose();
      ringMat.dispose();
      ruleMat.dispose();
      (collider.material as THREE.Material).dispose();
    },
  };
}

function buildWatchGlass(
  mats: LabMaterialLibrary,
  disposables: THREE.BufferGeometry[],
): EquipmentModelHandle {
  const root = new THREE.Group();
  root.name = 'watchGlass';

  addContactShadow(root, mats.contactShadow, 0.85, 0.85, 0, 0, disposables);

  const padGeo = new THREE.TorusGeometry(0.11, 0.009, 10, 32);
  padGeo.rotateX(Math.PI / 2);
  disposables.push(padGeo);
  const pad = new THREE.Mesh(padGeo, mats.darkIron);
  pad.position.y = 0.009;
  root.add(pad);

  const R = 0.72;
  const maxTheta = 0.46;
  const thickness = 0.018;
  const pts: THREE.Vector2[] = [];
  const steps = 18;

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * maxTheta;
    const r = R * Math.sin(t);
    const y = R * (1 - Math.cos(t)) + thickness + 0.014;
    pts.push(new THREE.Vector2(r, y));
  }
  const rimR = R * Math.sin(maxTheta);
  const rimY = R * (1 - Math.cos(maxTheta)) + 0.014 + thickness * 0.5;
  pts.push(new THREE.Vector2(rimR + 0.008, rimY));
  for (let i = steps; i >= 0; i--) {
    const t = (i / steps) * maxTheta;
    const r = R * Math.sin(t);
    const y = R * (1 - Math.cos(t)) + 0.014;
    pts.push(new THREE.Vector2(r, y));
  }

  const glassGeo = new THREE.LatheGeometry(pts, 64);
  disposables.push(glassGeo);
  const glassDish = new THREE.Mesh(glassGeo, mats.glassWatch);
  glassDish.castShadow = true;
  glassDish.renderOrder = 2;
  root.add(glassDish);

  // Crystal grain geometry (used only when sprinkling during demo or manual interaction)
  const grainGeo = new THREE.OctahedronGeometry(0.012, 0);
  disposables.push(grainGeo);

  // Demo sprinkle crystal mound
  const demoCount = 40;
  const sprinkleCrystals = new THREE.InstancedMesh(grainGeo, mats.crystalWhite, demoCount);
  sprinkleCrystals.frustumCulled = false;
  sprinkleCrystals.visible = false;
  root.add(sprinkleCrystals);

  // Small stainless steel lab spatula (hidden in idle; appears during demo or while sprinkling)
  const spatulaGroup = new THREE.Group();
  spatulaGroup.visible = false;
  const handleGeo = new THREE.BoxGeometry(0.32, 0.008, 0.024);
  const scoopGeo = new THREE.CylinderGeometry(0.026, 0.02, 0.075, 16, 1, false, 0, Math.PI);
  scoopGeo.rotateZ(Math.PI / 2);
  scoopGeo.rotateX(Math.PI / 2);
  disposables.push(handleGeo, scoopGeo);

  const spatulaHandle = new THREE.Mesh(handleGeo, mats.steelSpring);
  spatulaHandle.castShadow = true;
  spatulaGroup.add(spatulaHandle);

  const spatulaScoop = new THREE.Mesh(scoopGeo, mats.steelSpring);
  spatulaScoop.position.set(-0.18, 0.005, 0);
  spatulaScoop.castShadow = true;
  spatulaGroup.add(spatulaScoop);

  spatulaGroup.position.set(0.42, 0.012, 0.06);
  spatulaGroup.rotation.y = 0.35;
  root.add(spatulaGroup);

  const dishHitGeo = new THREE.CylinderGeometry(0.34, 0.24, 0.14, 24);
  disposables.push(dishHitGeo);
  const dishHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const dishHit = new THREE.Mesh(dishHitGeo, dishHitMat);
  dishHit.position.y = 0.065;
  dishHit.userData.watchPart = 'dish';
  root.add(dishHit);

  const colGeo = new THREE.BoxGeometry(0.85, 0.45, 0.85);
  disposables.push(colGeo);
  const collider = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ visible: false }));
  collider.position.set(0, 0.22, 0);
  collider.userData.equipmentId = 'watchGlass';
  root.add(collider);

  let demoTime = 0;
  let isDraggingDish = false;
  let dishDragOffset = { x: 0, z: 0 };

  return {
    id: 'watchGlass',
    root,
    collider,
    interactiveMeshes: [dishHit],
    getHoverCursor: () => 'grab',
    onDragStart: (_hit, ctx) => {
      isDraggingDish = true;
      _planePoint.set(0, 0.14, 0);
      _dragPlane.setFromNormalAndCoplanarPoint(_up, _planePoint);
      if (ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        dishDragOffset.x = root.position.x - _dragHit.x;
        dishDragOffset.z = root.position.z - _dragHit.z;
      } else {
        dishDragOffset = { x: 0, z: 0 };
      }
      ctx.setFeedback('Đang di chuyển đĩa thủy tinh trên mặt bàn (thả chuột để đặt xuống).');
      return true;
    },
    onDragMove: (ctx) => {
      if (!isDraggingDish) return;
      if (!ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;
      root.position.x = THREE.MathUtils.clamp(_dragHit.x + dishDragOffset.x, -4.5, 4.5);
      root.position.z = THREE.MathUtils.clamp(_dragHit.z + dishDragOffset.z, -1.3, 1.45);
      root.position.y = 0.14;
    },
    onDragEnd: (ctx) => {
      isDraggingDish = false;
      root.position.y = 0;
      ctx.setFeedback('Đã đặt đĩa thủy tinh xuống mặt bàn. Nhấp chuột để xem cách dùng.');
    },
    resetManual: () => {
      isDraggingDish = false;
      sprinkleCrystals.visible = false;
      spatulaGroup.visible = false;
    },
    update: (dt, _elapsed, demoActive) => {
      if (demoActive) {
        demoTime += dt;
        const cycle = demoTime % 4.0;
        sprinkleCrystals.visible = true;
        spatulaGroup.visible = true;

        let sx = 0.42;
        let sy = 0.012;
        let sz = 0.06;
        let rx = 0;
        let rz = 0;

        if (cycle < 1.0) {
          const u = THREE.MathUtils.smoothstep(cycle, 0, 1.0);
          sx = THREE.MathUtils.lerp(0.42, 0.2, u);
          sy = THREE.MathUtils.lerp(0.012, 0.28, u);
          sz = THREE.MathUtils.lerp(0.06, 0.0, u);
        } else if (cycle < 2.6) {
          const u = (cycle - 1.0) / 1.6;
          sx = 0.2 + Math.sin(u * Math.PI * 3) * 0.02;
          sy = 0.28;
          sz = 0;
          rx = Math.sin(u * Math.PI) * 0.85;
          rz = Math.sin(u * Math.PI * 4) * 0.08;
        } else if (cycle < 3.4) {
          sx = 0.2;
          sy = 0.28;
          sz = 0;
        } else {
          const u = THREE.MathUtils.smoothstep(cycle, 3.4, 4.0);
          sx = THREE.MathUtils.lerp(0.2, 0.42, u);
          sy = THREE.MathUtils.lerp(0.28, 0.012, u);
          sz = THREE.MathUtils.lerp(0, 0.06, u);
        }

        spatulaGroup.position.x = THREE.MathUtils.damp(spatulaGroup.position.x, sx, 12, dt);
        spatulaGroup.position.y = THREE.MathUtils.damp(spatulaGroup.position.y, sy, 12, dt);
        spatulaGroup.position.z = THREE.MathUtils.damp(spatulaGroup.position.z, sz, 12, dt);
        spatulaGroup.rotation.x = THREE.MathUtils.damp(spatulaGroup.rotation.x, rx, 12, dt);
        spatulaGroup.rotation.y = THREE.MathUtils.damp(spatulaGroup.rotation.y, 0.15, 10, dt);
        spatulaGroup.rotation.z = THREE.MathUtils.damp(spatulaGroup.rotation.z, rz, 12, dt);

        for (let i = 0; i < demoCount; i++) {
          const startDrop = 1.05 + (i / demoCount) * 1.15;
          const fallDur = 0.45;
          const ang = i * 2.39996;
          const targetRad = Math.sqrt(i / demoCount) * 0.095;
          const landX = Math.cos(ang) * targetRad;
          const landZ = Math.sin(ang) * targetRad;
          const landY = 0.038 + Math.max(0, 1 - targetRad / 0.1) * 0.026;

          if (cycle < startDrop) {
            _tmpVec.set(sx - 0.18, sy + 0.01, sz);
            _tmpScale.setScalar(0.5);
          } else if (cycle < startDrop + fallDur) {
            const t = (cycle - startDrop) / fallDur;
            const ease = t * t;
            _tmpVec.set(
              THREE.MathUtils.lerp(sx - 0.18, landX, t),
              THREE.MathUtils.lerp(sy, landY, ease),
              THREE.MathUtils.lerp(sz, landZ, t),
            );
            _tmpScale.setScalar(0.75 + (i % 3) * 0.2);
          } else {
            _tmpVec.set(landX, landY, landZ);
            _tmpScale.setScalar(0.75 + (i % 3) * 0.2);
          }
          _tmpQuat.setFromEuler(new THREE.Euler(i * 0.9, i * 0.5 + cycle, i * 1.3));
          _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
          sprinkleCrystals.setMatrixAt(i, _tmpMat);
        }
        sprinkleCrystals.instanceMatrix.needsUpdate = true;
        return true;
      }

      demoTime = 0;
      sprinkleCrystals.visible = false;
      spatulaGroup.visible = false;
      return isDraggingDish;
    },
    dispose: () => {
      dishHitMat.dispose();
      (collider.material as THREE.Material).dispose();
    },
  };
}

function buildStirringRods(
  mats: LabMaterialLibrary,
  disposables: THREE.BufferGeometry[],
): EquipmentModelHandle {
  const root = new THREE.Group();
  root.name = 'stirringRod';

  addContactShadow(root, mats.contactShadow, 1.45, 0.8, 0, 0, disposables);

  const restGeo = new THREE.BoxGeometry(0.12, 0.032, 0.32);
  disposables.push(restGeo);
  const restBar = new THREE.Mesh(restGeo, mats.woodNatural);
  restBar.position.set(-0.08, 0.016, 0.04);
  restBar.castShadow = true;
  restBar.receiveShadow = true;
  root.add(restBar);

  // 20 cm solid cylindrical borosilicate rods (1.16 units total length)
  const rodRadius = 0.014;
  const rodGeo = new THREE.CapsuleGeometry(rodRadius, 1.132, 12, 24);
  disposables.push(rodGeo);

  const staticRodOffsets = [-0.075, 0.0];
  staticRodOffsets.forEach((rz) => {
    const rod = new THREE.Mesh(rodGeo, mats.glassClear);
    rod.rotation.z = Math.PI / 2;
    rod.rotation.y = 0.16;
    rod.position.set(-0.06, 0.046, rz + 0.03);
    rod.castShadow = true;
    rod.renderOrder = 3;
    root.add(rod);
  });

  // Hero interactive 20 cm stirring rod
  const activeRod = new THREE.Mesh(rodGeo, mats.glassClear);
  const restPos = new THREE.Vector3(-0.06, 0.046, 0.11);
  activeRod.position.copy(restPos);
  activeRod.rotation.set(0, 0.16, Math.PI / 2);
  activeRod.castShadow = true;
  activeRod.renderOrder = 3;
  root.add(activeRod);

  // Generous grab hitbox around ALL rods & rest bar so dragging anywhere grabs the 20 cm rod
  const rodHitGeo = new THREE.BoxGeometry(1.25, 0.24, 0.36);
  disposables.push(rodHitGeo);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const rodHit = new THREE.Mesh(rodHitGeo, hitMat);
  rodHit.position.set(-0.06, 0.08, 0.04);
  rodHit.userData.stirPart = 'rod';
  root.add(rodHit);

  // Glass Beaker next to the rods (appears during demo or manual stirring)
  const beakerGroup = new THREE.Group();
  beakerGroup.visible = false;
  beakerGroup.position.set(0.32, 0, -0.04);
  root.add(beakerGroup);

  const beakerPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0.014),
    new THREE.Vector2(0.165, 0.014),
    new THREE.Vector2(0.165, 0.44),
    new THREE.Vector2(0.185, 0.465),
    new THREE.Vector2(0.192, 0.46),
    new THREE.Vector2(0.178, 0.435),
    new THREE.Vector2(0.178, 0.008),
    new THREE.Vector2(0.168, 0),
    new THREE.Vector2(0, 0),
  ];
  const beakerGeo = new THREE.LatheGeometry(beakerPts, 56);
  disposables.push(beakerGeo);
  const beakerGlass = new THREE.Mesh(beakerGeo, mats.glassClear);
  beakerGlass.castShadow = true;
  beakerGlass.renderOrder = 2;
  beakerGroup.add(beakerGlass);

  const beakerHitGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.52, 16);
  disposables.push(beakerHitGeo);
  const beakerHit = new THREE.Mesh(beakerHitGeo, hitMat);
  beakerHit.position.y = 0.26;
  beakerHit.userData.stirPart = 'beaker';
  beakerGroup.add(beakerHit);

  const solGeo = new THREE.CylinderGeometry(0.162, 0.162, 0.26, 36);
  disposables.push(solGeo);
  const solMat = mats.liquidTeal.clone();
  const solMesh = new THREE.Mesh(solGeo, solMat);
  solMesh.position.y = 0.145;
  solMesh.renderOrder = 1;
  beakerGroup.add(solMesh);

  const swirlGeo = new THREE.RingGeometry(0.03, 0.13, 32);
  swirlGeo.rotateX(-Math.PI / 2);
  disposables.push(swirlGeo);
  const swirlMat = new THREE.MeshBasicMaterial({
    color: 0x99f6e4,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const swirlMesh = new THREE.Mesh(swirlGeo, swirlMat);
  swirlMesh.position.y = 0.277;
  swirlMesh.visible = false;
  beakerGroup.add(swirlMesh);

  const crystalGeo = new THREE.DodecahedronGeometry(0.016, 0);
  disposables.push(crystalGeo);
  const soluteCount = 16;
  const soluteMesh = new THREE.InstancedMesh(crystalGeo, mats.crystalBlue, soluteCount);
  const soluteBasePos: THREE.Vector3[] = [];
  for (let i = 0; i < soluteCount; i++) {
    const a = i * 2.399;
    const r = Math.sqrt(i / soluteCount) * 0.1;
    const v = new THREE.Vector3(Math.cos(a) * r, 0.025, Math.sin(a) * r);
    soluteBasePos.push(v);
    _tmpQuat.setFromEuler(new THREE.Euler(i, i * 0.7, 0));
    _tmpScale.setScalar(1);
    _tmpMat.compose(v, _tmpQuat, _tmpScale);
    soluteMesh.setMatrixAt(i, _tmpMat);
  }
  soluteMesh.instanceMatrix.needsUpdate = true;
  soluteMesh.computeBoundingSphere();
  beakerGroup.add(soluteMesh);

  const colGeo = new THREE.BoxGeometry(1.3, 0.45, 0.65);
  disposables.push(colGeo);
  const collider = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ visible: false }));
  collider.position.set(-0.04, 0.22, 0.04);
  collider.userData.equipmentId = 'stirringRod';
  root.add(collider);

  let demoTime = 0;
  let manualActive = false;
  let isStirDragging = false;
  let manualTargetX = 0.32;
  let manualTargetZ = -0.04;
  let prevX = 0.32;
  let prevZ = -0.04;
  let manualSpin = 0;
  let manualDissolve = 0;
  let lastReportedStep = -1;

  return {
    id: 'stirringRod',
    root,
    collider,
    interactiveMeshes: [rodHit, beakerHit],
    getHoverCursor: () => 'grab',
    onDragStart: (_hit, ctx) => {
      manualActive = true;
      isStirDragging = true;
      beakerGroup.visible = true;

      _planePoint.set(0.32, 0.32, -0.04);
      root.localToWorld(_planePoint);
      _dragPlane.setFromNormalAndCoplanarPoint(_up, _planePoint);

      if (ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
        root.worldToLocal(_dragLocal.copy(_dragHit));
        manualTargetX = THREE.MathUtils.clamp(_dragLocal.x, -0.5, 0.65);
        manualTargetZ = THREE.MathUtils.clamp(_dragLocal.z, -0.35, 0.35);
      }

      prevX = manualTargetX;
      prevZ = manualTargetZ;
      ctx.setFeedback('Giữ chuột kéo đũa thủy tinh 20 cm vào cốc và xoay tròn để khuấy tan.');
      return true;
    },
    onDragMove: (ctx) => {
      if (!isStirDragging) return;
      if (!ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;
      root.worldToLocal(_dragLocal.copy(_dragHit));

      // Follow mouse freely across bench/beaker; gently snap inside beaker rim when stirring near center
      let dx = _dragLocal.x - 0.32;
      let dz = _dragLocal.z - -0.04;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.22 && dist > 0.115) {
        dx = (dx / dist) * 0.115;
        dz = (dz / dist) * 0.115;
        manualTargetX = 0.32 + dx;
        manualTargetZ = -0.04 + dz;
      } else {
        manualTargetX = THREE.MathUtils.clamp(_dragLocal.x, -0.55, 0.72);
        manualTargetZ = THREE.MathUtils.clamp(_dragLocal.z, -0.38, 0.38);
      }

      const stepDist = Math.hypot(manualTargetX - prevX, manualTargetZ - prevZ);
      prevX = manualTargetX;
      prevZ = manualTargetZ;

      const insideBeaker = Math.hypot(manualTargetX - 0.32, manualTargetZ - -0.04) <= 0.16;
      if (insideBeaker && stepDist > 0.002) {
        manualSpin += stepDist * 14;
        manualDissolve = Math.min(1, manualDissolve + stepDist * 0.38);
        const pct = Math.round(manualDissolve * 100);
        const bucket = Math.floor(pct / 25);
        if (bucket !== lastReportedStep) {
          lastReportedStep = bucket;
          if (pct >= 100) {
            ctx.setFeedback('Đã khuấy tan hoàn toàn tinh thể trong cốc dung dịch!');
          } else if (pct >= 25) {
            ctx.setFeedback(`Đang khuấy đều dung dịch (${pct}% tinh thể đã tan)...`);
          }
        }
      }
    },
    onDragEnd: () => {
      isStirDragging = false;
    },
    resetManual: () => {
      manualActive = false;
      isStirDragging = false;
      manualTargetX = 0.32;
      manualTargetZ = -0.04;
      manualSpin = 0;
      manualDissolve = 0;
      lastReportedStep = -1;
      swirlMesh.visible = false;
    },
    update: (dt, _elapsed, demoActive) => {
      if (demoActive) {
        manualActive = false;
        isStirDragging = false;
        beakerGroup.visible = true;
        demoTime += dt;
        const stirAngle = Math.max(0, demoTime - 1.4) * 4.4;
        const stirRadius = demoTime < 1.4 ? 0 : Math.min(0.075, (demoTime - 1.4) * 0.12);

        let tx = restPos.x;
        let ty = restPos.y;
        let tz = restPos.z;
        let rotX = 0;
        let rotZ = Math.PI / 2;

        if (demoTime < 0.85) {
          const u = THREE.MathUtils.smoothstep(demoTime, 0, 0.85);
          tx = THREE.MathUtils.lerp(restPos.x, 0.32, u);
          ty = THREE.MathUtils.lerp(restPos.y, 0.96, u);
          tz = THREE.MathUtils.lerp(restPos.z, -0.04, u);
          rotZ = THREE.MathUtils.lerp(Math.PI / 2, 0.1, u);
        } else if (demoTime < 1.4) {
          const u = THREE.MathUtils.smoothstep(demoTime, 0.85, 1.4);
          tx = 0.32;
          ty = THREE.MathUtils.lerp(0.96, 0.64, u);
          tz = -0.04;
          rotZ = 0.1;
        } else {
          tx = 0.32 + Math.cos(stirAngle) * stirRadius;
          tz = -0.04 + Math.sin(stirAngle) * stirRadius;
          ty = 0.64;
          rotZ = 0.11 * Math.cos(stirAngle);
          rotX = 0.11 * Math.sin(stirAngle);
        }

        activeRod.position.x = THREE.MathUtils.damp(activeRod.position.x, tx, 12, dt);
        activeRod.position.y = THREE.MathUtils.damp(activeRod.position.y, ty, 12, dt);
        activeRod.position.z = THREE.MathUtils.damp(activeRod.position.z, tz, 12, dt);
        activeRod.rotation.x = THREE.MathUtils.damp(activeRod.rotation.x, rotX, 12, dt);
        activeRod.rotation.y = THREE.MathUtils.damp(activeRod.rotation.y, 0, 12, dt);
        activeRod.rotation.z = THREE.MathUtils.damp(activeRod.rotation.z, rotZ, 12, dt);

        if (demoTime > 1.4) {
          swirlMesh.visible = true;
          swirlMesh.rotation.z = stirAngle;
          const dissolve = Math.min(1, (demoTime - 1.4) / 4.5);
          solMat.opacity = THREE.MathUtils.lerp(0.58, 0.82, dissolve);
          for (let i = 0; i < soluteCount; i++) {
            const base = soluteBasePos[i];
            const swirlA = stirAngle * 0.7 + i * 0.4;
            const r = base.length() * (1 - dissolve * 0.55);
            _tmpVec.set(
              Math.cos(swirlA) * r,
              0.025 + Math.sin(stirAngle * 2 + i) * 0.025 * (1 - dissolve * 0.5),
              Math.sin(swirlA) * r,
            );
            _tmpQuat.setFromEuler(new THREE.Euler(stirAngle + i, i, 0));
            _tmpScale.setScalar(Math.max(0.05, 1 - dissolve * 0.92));
            _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
            soluteMesh.setMatrixAt(i, _tmpMat);
          }
          soluteMesh.instanceMatrix.needsUpdate = true;
        }
        return true;
      }

      demoTime = 0;

      if (manualActive) {
        beakerGroup.visible = true;
        const offsetX = manualTargetX - 0.32;
        const offsetZ = manualTargetZ - -0.04;
        const rotZ = -offsetX * 1.1;
        const rotX = offsetZ * 1.1;

        activeRod.position.x = THREE.MathUtils.damp(activeRod.position.x, manualTargetX, 16, dt);
        activeRod.position.y = THREE.MathUtils.damp(activeRod.position.y, 0.64, 14, dt);
        activeRod.position.z = THREE.MathUtils.damp(activeRod.position.z, manualTargetZ, 16, dt);
        activeRod.rotation.x = THREE.MathUtils.damp(activeRod.rotation.x, rotX, 14, dt);
        activeRod.rotation.y = THREE.MathUtils.damp(activeRod.rotation.y, 0, 14, dt);
        activeRod.rotation.z = THREE.MathUtils.damp(activeRod.rotation.z, rotZ, 14, dt);

        swirlMesh.visible = manualSpin > 0.1;
        swirlMesh.rotation.z = manualSpin;
        solMat.opacity = THREE.MathUtils.lerp(0.58, 0.84, manualDissolve);
        for (let i = 0; i < soluteCount; i++) {
          const base = soluteBasePos[i];
          const swirlA = manualSpin * 0.5 + i * 0.4;
          const r = base.length() * (1 - manualDissolve * 0.55);
          _tmpVec.set(
            Math.cos(swirlA) * r,
            0.025 + Math.sin(manualSpin * 1.5 + i) * 0.015 * (1 - manualDissolve * 0.4),
            Math.sin(swirlA) * r,
          );
          _tmpQuat.setFromEuler(new THREE.Euler(manualSpin + i, i, 0));
          _tmpScale.setScalar(Math.max(0.04, 1 - manualDissolve * 0.95));
          _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
          soluteMesh.setMatrixAt(i, _tmpMat);
        }
        soluteMesh.instanceMatrix.needsUpdate = true;
        return (
          isStirDragging ||
          Math.abs(activeRod.position.x - manualTargetX) > 0.002 ||
          Math.abs(activeRod.position.y - 0.64) > 0.002 ||
          Math.abs(activeRod.position.z - manualTargetZ) > 0.002
        );
      }

      beakerGroup.visible = false;
      swirlMesh.visible = false;
      activeRod.position.x = THREE.MathUtils.damp(activeRod.position.x, restPos.x, 7, dt);
      activeRod.position.y = THREE.MathUtils.damp(activeRod.position.y, restPos.y, 7, dt);
      activeRod.position.z = THREE.MathUtils.damp(activeRod.position.z, restPos.z, 7, dt);
      activeRod.rotation.x = THREE.MathUtils.damp(activeRod.rotation.x, 0, 7, dt);
      activeRod.rotation.y = THREE.MathUtils.damp(activeRod.rotation.y, 0.16, 7, dt);
      activeRod.rotation.z = THREE.MathUtils.damp(activeRod.rotation.z, Math.PI / 2, 7, dt);
      solMat.opacity = THREE.MathUtils.damp(solMat.opacity, 0.58, 5, dt);
      for (let i = 0; i < soluteCount; i++) {
        _tmpQuat.setFromEuler(new THREE.Euler(i, i * 0.7, 0));
        _tmpScale.setScalar(1);
        _tmpMat.compose(soluteBasePos[i], _tmpQuat, _tmpScale);
        soluteMesh.setMatrixAt(i, _tmpMat);
      }
      soluteMesh.instanceMatrix.needsUpdate = true;
      return (
        Math.abs(activeRod.position.x - restPos.x) > 0.002 ||
        Math.abs(activeRod.position.y - restPos.y) > 0.002
      );
    },
    dispose: () => {
      hitMat.dispose();
      solMat.dispose();
      swirlMat.dispose();
      (collider.material as THREE.Material).dispose();
    },
  };
}

function buildEvaporatingDish(
  mats: LabMaterialLibrary,
  disposables: THREE.BufferGeometry[],
): EquipmentModelHandle {
  const root = new THREE.Group();
  root.name = 'evaporatingDish';

  addContactShadow(root, mats.contactShadow, 0.95, 0.95, 0, 0, disposables);

  // 1. Porcelain Evaporating Dish Group (completely empty when idle)
  const dishGroup = new THREE.Group();
  dishGroup.position.set(0, 0, 0);
  root.add(dishGroup);

  // Smooth continuous porcelain evaporating dish with rolled rim & integrated flowing spout (matching reference photos)
  const dishProfile: [number, number][] = [
    [0.0001, 0.024],
    [0.055, 0.026],
    [0.11, 0.036],
    [0.16, 0.058],
    [0.202, 0.092],
    [0.232, 0.132],
    [0.25, 0.172],
    [0.256, 0.194],
    [0.262, 0.205],
    [0.271, 0.207],
    [0.28, 0.201],
    [0.284, 0.188],
    [0.273, 0.148],
    [0.248, 0.102],
    [0.208, 0.06],
    [0.158, 0.026],
    [0.118, 0.008],
    [0.102, 0.0],
    [0.082, 0.0],
    [0.0001, 0.004],
  ];

  const thetaSegs = 96;
  const profLen = dishProfile.length;
  const spoutAngle = Math.PI * 0.88; // Points smoothly toward front-left like the reference photos
  const spoutHalfWidth = 0.44;
  const positions = new Float32Array(profLen * thetaSegs * 3);
  const indices: number[] = [];

  for (let t = 0; t < thetaSegs; t++) {
    const theta = (t / thetaSegs) * Math.PI * 2;
    const dTheta = Math.atan2(Math.sin(theta - spoutAngle), Math.cos(theta - spoutAngle));
    const u = Math.max(0, 1 - Math.abs(dTheta) / spoutHalfWidth);
    const bell = u * u * (3 - 2 * u);
    const lobe = Math.pow(bell, 1.35);
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    for (let p = 0; p < profLen; p++) {
      const [r0, y0] = dishProfile[p];
      const hBlend = THREE.MathUtils.smoothstep(y0, 0.06, 0.195);
      const r = r0 + lobe * 0.072 * Math.pow(hBlend, 1.3);
      const isInnerOrTop = p <= 9 ? 1 : 0.35;
      const y = y0 - lobe * 0.005 * Math.pow(hBlend, 2.0) * isInnerOrTop;

      const vIdx = (p * thetaSegs + t) * 3;
      positions[vIdx] = r * cosT;
      positions[vIdx + 1] = y;
      positions[vIdx + 2] = r * sinT;
    }
  }

  for (let p = 0; p < profLen - 1; p++) {
    for (let t = 0; t < thetaSegs; t++) {
      const tNext = (t + 1) % thetaSegs;
      const a = p * thetaSegs + t;
      const b = p * thetaSegs + tNext;
      const c = (p + 1) * thetaSegs + tNext;
      const d = (p + 1) * thetaSegs + t;
      indices.push(a, b, c, a, c, d);
    }
  }

  const dishGeo = new THREE.BufferGeometry();
  dishGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dishGeo.setIndex(indices);
  dishGeo.computeVertexNormals();
  disposables.push(dishGeo);

  const dishMesh = new THREE.Mesh(dishGeo, mats.porcelainIvory);
  dishMesh.castShadow = true;
  dishMesh.receiveShadow = true;
  dishGroup.add(dishMesh);

  // Subtle flush unglazed ceramic foot pad underneath
  const baseFootGeo = new THREE.RingGeometry(0.076, 0.102, 48);
  baseFootGeo.rotateX(Math.PI / 2);
  disposables.push(baseFootGeo);
  const baseFoot = new THREE.Mesh(baseFootGeo, mats.porcelainBaseUnglazed);
  baseFoot.position.y = 0.001;
  dishGroup.add(baseFoot);

  // Solution inside porcelain dish (hidden when idle so dish is empty / "bát sứ trống")
  const dishLiqGeo = new THREE.CylinderGeometry(0.188, 0.095, 0.052, 48);
  disposables.push(dishLiqGeo);
  const dishLiqMat = mats.liquidBlue.clone();
  const dishLiq = new THREE.Mesh(dishLiqGeo, dishLiqMat);
  dishLiq.position.y = 0.064;
  dishLiq.visible = false;
  dishGroup.add(dishLiq);

  // Crystallized salt residue inside dish after evaporation
  const saltGeo = new THREE.OctahedronGeometry(0.012, 0);
  disposables.push(saltGeo);
  const saltCount = 24;
  const dishCrystals = new THREE.InstancedMesh(saltGeo, mats.crystalWhite, saltCount);
  dishCrystals.visible = false;
  for (let i = 0; i < saltCount; i++) {
    const a = i * 2.39996;
    const r = Math.sqrt(i / saltCount) * 0.095;
    _tmpVec.set(Math.cos(a) * r, 0.032, Math.sin(a) * r);
    _tmpQuat.setFromEuler(new THREE.Euler(i * 0.6, i * 1.1, i * 0.4));
    _tmpScale.setScalar(0.65 + (i % 3) * 0.25);
    _tmpMat.compose(_tmpVec, _tmpQuat, _tmpScale);
    dishCrystals.setMatrixAt(i, _tmpMat);
  }
  dishCrystals.instanceMatrix.needsUpdate = true;
  dishGroup.add(dishCrystals);

  // Grab hitbox for porcelain dish
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const dishHitGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.24, 18);
  disposables.push(dishHitGeo);
  const dishHit = new THREE.Mesh(dishHitGeo, hitMat);
  dishHit.position.y = 0.11;
  dishHit.userData.dishPart = 'dish';
  dishGroup.add(dishHit);

  // 2. Tripod Stand + Wire Gauze (hidden in idle; appears during demo or manual heating)
  const tripodGroup = new THREE.Group();
  tripodGroup.visible = false;
  tripodGroup.position.set(0, 0, -0.22);
  root.add(tripodGroup);

  const ringY = 0.48;
  const tripodRingGeo = new THREE.TorusGeometry(0.23, 0.014, 14, 40);
  tripodRingGeo.rotateX(Math.PI / 2);
  disposables.push(tripodRingGeo);
  const tripodRing = new THREE.Mesh(tripodRingGeo, mats.darkIron);
  tripodRing.position.y = ringY;
  tripodRing.castShadow = true;
  tripodGroup.add(tripodRing);

  const legGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.51, 14);
  disposables.push(legGeo);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const leg = new THREE.Mesh(legGeo, mats.darkIron);
    const pTop = new THREE.Vector3(Math.cos(a) * 0.22, ringY, Math.sin(a) * 0.22);
    const pBot = new THREE.Vector3(Math.cos(a) * 0.29, 0, Math.sin(a) * 0.29);
    const mid = pTop.clone().add(pBot).multiplyScalar(0.5);
    const dir = pTop.clone().sub(pBot).normalize();
    leg.position.copy(mid);
    leg.quaternion.setFromUnitVectors(_up, dir);
    leg.castShadow = true;
    tripodGroup.add(leg);
  }

  const gauzeGroup = new THREE.Group();
  gauzeGroup.position.y = ringY + 0.016;
  tripodGroup.add(gauzeGroup);

  const gauzeFrameGeo = new THREE.BoxGeometry(0.48, 0.006, 0.48);
  disposables.push(gauzeFrameGeo);
  const gauzeMesh = new THREE.Mesh(gauzeFrameGeo, mats.steelSpring);
  gauzeMesh.castShadow = true;
  gauzeGroup.add(gauzeMesh);

  const ceramicCenterGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.01, 36);
  disposables.push(ceramicCenterGeo);
  const ceramicCenter = new THREE.Mesh(ceramicCenterGeo, mats.wireGauzeCeramic);
  ceramicCenter.receiveShadow = true;
  gauzeGroup.add(ceramicCenter);

  // 3. Spirit Lamp (hidden in idle)
  const lampGroup = new THREE.Group();
  lampGroup.visible = false;
  const lampRestPos = new THREE.Vector3(0.42, 0, -0.22);
  lampGroup.position.copy(lampRestPos);
  root.add(lampGroup);

  const lampPts: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.115, 0),
    new THREE.Vector2(0.135, 0.05),
    new THREE.Vector2(0.125, 0.12),
    new THREE.Vector2(0.052, 0.175),
    new THREE.Vector2(0.052, 0.205),
    new THREE.Vector2(0.044, 0.205),
    new THREE.Vector2(0.044, 0.17),
    new THREE.Vector2(0.11, 0.115),
    new THREE.Vector2(0.105, 0.012),
    new THREE.Vector2(0, 0.012),
  ];
  const lampBodyGeo = new THREE.LatheGeometry(lampPts, 32);
  disposables.push(lampBodyGeo);
  const lampGlass = new THREE.Mesh(lampBodyGeo, mats.glassClear);
  lampGlass.castShadow = true;
  lampGlass.renderOrder = 2;
  lampGroup.add(lampGlass);

  const alcGeo = new THREE.CylinderGeometry(0.098, 0.105, 0.095, 24);
  disposables.push(alcGeo);
  const alcMesh = new THREE.Mesh(alcGeo, mats.alcoholLiquid);
  alcMesh.position.y = 0.062;
  alcMesh.renderOrder = 1;
  lampGroup.add(alcMesh);

  const wickHolderGeo = new THREE.CylinderGeometry(0.03, 0.046, 0.032, 20);
  disposables.push(wickHolderGeo);
  const wickHolder = new THREE.Mesh(wickHolderGeo, mats.brassAccent);
  wickHolder.position.y = 0.21;
  lampGroup.add(wickHolder);

  const wickGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.04, 10);
  disposables.push(wickGeo);
  const wickMesh = new THREE.Mesh(wickGeo, mats.porcelainBaseUnglazed);
  wickMesh.position.y = 0.238;
  lampGroup.add(wickMesh);

  const lampHitGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.34, 14);
  disposables.push(lampHitGeo);
  const lampHit = new THREE.Mesh(lampHitGeo, hitMat);
  lampHit.position.y = 0.16;
  lampHit.userData.dishPart = 'lamp';
  lampGroup.add(lampHit);

  const flameGroup = new THREE.Group();
  flameGroup.position.y = 0.255;
  flameGroup.visible = false;
  lampGroup.add(flameGroup);

  const outerFlameGeo = new THREE.ConeGeometry(0.03, 0.12, 16);
  outerFlameGeo.translate(0, 0.06, 0);
  const innerFlameGeo = new THREE.ConeGeometry(0.016, 0.065, 14);
  innerFlameGeo.translate(0, 0.035, 0);
  disposables.push(outerFlameGeo, innerFlameGeo);

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.85,
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  const outerFlame = new THREE.Mesh(outerFlameGeo, outerFlameMat);
  const innerFlame = new THREE.Mesh(innerFlameGeo, innerFlameMat);
  flameGroup.add(outerFlame, innerFlame);

  const flameLight = new THREE.PointLight(0xffb347, 0, 1.8, 2);
  flameLight.position.set(0, 0.08, 0);
  flameGroup.add(flameLight);

  const steamSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(mats.vaporMaterial.clone());
    sp.visible = false;
    root.add(sp);
    steamSprites.push(sp);
  }

  const colGeo = new THREE.BoxGeometry(0.85, 0.55, 0.85);
  disposables.push(colGeo);
  const collider = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ visible: false }));
  collider.position.set(0, 0.26, 0);
  collider.userData.equipmentId = 'evaporatingDish';
  root.add(collider);

  let demoTime = 0;
  let manualActive = false;
  let draggingPart: 'dish' | 'lamp' | null = null;
  let dragStartPos = { x: 0, z: 0 };
  let dishTargetX = 0;
  let dishTargetY = 0;
  let dishTargetZ = 0;
  let dishOnGauze = false;
  let lampTargetX = lampRestPos.x;
  let lampTargetZ = lampRestPos.z;
  let lampLit = false;
  let evapProgress = 0;
  let evapNotified = false;
  let feedbackCb: ((msg: string | null) => void) | null = null;

  return {
    id: 'evaporatingDish',
    root,
    collider,
    interactiveMeshes: [dishHit, lampHit],
    getHoverCursor: (hit) => (hit.userData.dishPart === 'lamp' ? 'pointer' : 'grab'),
    onClickPart: (hit, ctx) => {
      if (manualActive && hit.userData.dishPart === 'lamp') {
        lampLit = !lampLit;
        if (lampLit) {
          lampTargetX = 0;
          lampTargetZ = -0.22;
        }
        ctx.setFeedback(
          lampLit
            ? dishOnGauze
              ? 'Đèn cồn đang cháy — dung dịch bắt đầu bốc hơi và cô đặc.'
              : 'Đèn cồn đã bật! Hãy kéo bát sứ đặt lên lưới tản nhiệt.'
            : 'Đã tắt đèn cồn.',
        );
        return true;
      }
      return false;
    },
    onDragStart: (hit, ctx) => {
      const part = hit.userData.dishPart as 'dish' | 'lamp' | undefined;
      if (!part) return false;

      feedbackCb = ctx.setFeedback;
      manualActive = true;
      draggingPart = part;
      tripodGroup.visible = true;
      lampGroup.visible = true;
      dishLiq.visible = evapProgress < 0.96;

      if (part === 'dish') {
        _planePoint.set(0, 0.26, 0);
        root.localToWorld(_planePoint);
        _dragPlane.setFromNormalAndCoplanarPoint(_up, _planePoint);
        dragStartPos = { x: dishTargetX, z: dishTargetZ };
        dishTargetY = ringY + 0.14;
        ctx.setFeedback('Kéo bát sứ đặt lên lưới tản nhiệt phía trên kiềng ba chân.');
      } else {
        _planePoint.set(0, 0.1, 0);
        root.localToWorld(_planePoint);
        _dragPlane.setFromNormalAndCoplanarPoint(_up, _planePoint);
        dragStartPos = { x: lampTargetX, z: lampTargetZ };
      }
      return true;
    },
    onDragMove: (ctx) => {
      if (!draggingPart) return;
      if (!ctx.raycaster.ray.intersectPlane(_dragPlane, _dragHit)) return;
      root.worldToLocal(_dragLocal.copy(_dragHit));

      if (draggingPart === 'dish') {
        dishTargetX = THREE.MathUtils.clamp(_dragLocal.x, -0.45, 0.45);
        dishTargetZ = THREE.MathUtils.clamp(_dragLocal.z, -0.45, 0.32);
        const nearTripod = Math.hypot(dishTargetX, dishTargetZ + 0.22) < 0.34;
        dishTargetY = nearTripod ? ringY + 0.12 : 0.24;
      } else {
        lampTargetX = THREE.MathUtils.clamp(_dragLocal.x, -0.35, 0.55);
        lampTargetZ = THREE.MathUtils.clamp(_dragLocal.z, -0.42, 0.25);
      }
    },
    onDragEnd: (ctx) => {
      if (draggingPart === 'dish') {
        const dist = Math.hypot(dishTargetX, dishTargetZ + 0.22);
        if (dist < 0.36) {
          dishOnGauze = true;
          dishTargetX = 0;
          dishTargetY = ringY + 0.022;
          dishTargetZ = -0.22;
          ctx.setFeedback(
            lampLit
              ? 'Đang đun cô đặc dung dịch trên lưới tản nhiệt!'
              : 'Đã đặt bát sứ lên lưới! Nhấp vào đèn cồn để châm lửa cô đặc.',
          );
        } else {
          dishOnGauze = false;
          dishTargetY = 0;
          ctx.setFeedback('Kéo bát sứ lên lưới tản nhiệt trên kiềng ba chân để đun.');
        }
      } else if (draggingPart === 'lamp') {
        const moved = Math.hypot(lampTargetX - dragStartPos.x, lampTargetZ - dragStartPos.z);
        if (moved < 0.06) {
          lampLit = !lampLit;
          if (lampLit) {
            lampTargetX = 0;
            lampTargetZ = -0.22;
          }
        } else if (Math.hypot(lampTargetX, lampTargetZ + 0.22) < 0.32) {
          lampTargetX = 0;
          lampTargetZ = -0.22;
          lampLit = true;
        }
        ctx.setFeedback(
          lampLit
            ? dishOnGauze
              ? 'Đèn cồn đang cháy — dung dịch bắt đầu bốc hơi và cô đặc.'
              : 'Đèn cồn đã bật! Hãy kéo bát sứ đặt lên lưới tản nhiệt.'
            : 'Đã tắt đèn cồn.',
        );
      }
      draggingPart = null;
    },
    resetManual: () => {
      manualActive = false;
      draggingPart = null;
      dishOnGauze = false;
      dishTargetX = 0;
      dishTargetY = 0;
      dishTargetZ = 0;
      lampTargetX = lampRestPos.x;
      lampTargetZ = lampRestPos.z;
      lampLit = false;
      evapProgress = 0;
      evapNotified = false;
      feedbackCb = null;
      dishLiqMat.opacity = 0.72;
      dishLiq.scale.setScalar(1);
      dishCrystals.visible = false;
    },
    update: (dt, elapsed, demoActive) => {
      if (demoActive) {
        manualActive = false;
        draggingPart = null;
        dishLiq.visible = true;
        dishLiqMat.opacity = 0.72;
        dishLiq.scale.setScalar(1);
        dishCrystals.visible = false;
        tripodGroup.visible = true;
        lampGroup.visible = true;
        demoTime += dt;

        const seatU = THREE.MathUtils.smoothstep(demoTime, 0, 1.0);
        const targetDishZ = THREE.MathUtils.lerp(0, -0.22, seatU);
        const arcY = Math.sin(seatU * Math.PI) * 0.28;
        const targetDishY = THREE.MathUtils.lerp(0, ringY + 0.022, seatU) + arcY;

        dishGroup.position.x = THREE.MathUtils.damp(dishGroup.position.x, 0, 10, dt);
        dishGroup.position.y = THREE.MathUtils.damp(dishGroup.position.y, targetDishY, 10, dt);
        dishGroup.position.z = THREE.MathUtils.damp(dishGroup.position.z, targetDishZ, 10, dt);

        const lampTargetXDemo = THREE.MathUtils.lerp(lampRestPos.x, 0, seatU);
        lampGroup.position.x = THREE.MathUtils.damp(lampGroup.position.x, lampTargetXDemo, 10, dt);
        lampGroup.position.z = THREE.MathUtils.damp(lampGroup.position.z, -0.22, 10, dt);

        if (demoTime > 0.85) {
          flameGroup.visible = true;
          const flicker = 1 + Math.sin(elapsed * 18) * 0.08 + Math.cos(elapsed * 29) * 0.05;
          flameGroup.scale.set(1, flicker, 1);
          flameLight.intensity = 1.6 * flicker;

          const heatFactor = Math.min(1, (demoTime - 1.2) / 1.8);
          if (heatFactor > 0) {
            steamSprites.forEach((sp, idx) => {
              sp.visible = true;
              const cycle = (demoTime * 0.45 + idx / steamSprites.length) % 1;
              sp.position.set(
                Math.sin(elapsed * 1.8 + idx) * 0.08,
                ringY + 0.16 + cycle * 0.65,
                -0.22 + Math.cos(elapsed * 1.4 + idx) * 0.06,
              );
              const sz = 0.16 + cycle * 0.28;
              sp.scale.set(sz, sz, 1);
              sp.material.opacity = Math.sin(cycle * Math.PI) * 0.48 * heatFactor;
            });
          }
        }
        return true;
      }

      demoTime = 0;

      if (manualActive) {
        dishLiq.visible = evapProgress < 0.96;
        tripodGroup.visible = true;
        lampGroup.visible = true;

        dishGroup.position.x = THREE.MathUtils.damp(dishGroup.position.x, dishTargetX, 14, dt);
        dishGroup.position.y = THREE.MathUtils.damp(dishGroup.position.y, dishTargetY, 14, dt);
        dishGroup.position.z = THREE.MathUtils.damp(dishGroup.position.z, dishTargetZ, 14, dt);

        lampGroup.position.x = THREE.MathUtils.damp(lampGroup.position.x, lampTargetX, 12, dt);
        lampGroup.position.z = THREE.MathUtils.damp(lampGroup.position.z, lampTargetZ, 12, dt);

        const lampUnderTripod = Math.hypot(lampGroup.position.x, lampGroup.position.z + 0.22) < 0.22;
        if (lampLit) {
          flameGroup.visible = true;
          const flicker = 1 + Math.sin(elapsed * 18) * 0.08 + Math.cos(elapsed * 29) * 0.05;
          flameGroup.scale.set(1, flicker, 1);
          flameLight.intensity = 1.6 * flicker;
        } else {
          flameGroup.visible = false;
          flameLight.intensity = 0;
        }

        const heating = lampLit && lampUnderTripod && dishOnGauze;
        if (heating) {
          evapProgress = Math.min(1, evapProgress + dt * 0.16);
          dishLiq.scale.set(1, Math.max(0.15, 1 - evapProgress * 0.85), 1);
          dishLiqMat.opacity = Math.max(0.1, 0.72 * (1 - evapProgress));
          dishCrystals.visible = evapProgress > 0.35;
          const crystalGrow = THREE.MathUtils.smoothstep(evapProgress, 0.35, 1);
          dishCrystals.scale.setScalar(crystalGrow);

          if (evapProgress >= 1 && !evapNotified) {
            evapNotified = true;
            feedbackCb?.('Dung dịch đã bay hơi hoàn toàn, thu được tinh thể trắng trong bát sứ!');
          }

          steamSprites.forEach((sp, idx) => {
            sp.visible = true;
            const cycle = (elapsed * 0.45 + idx / steamSprites.length) % 1;
            sp.position.set(
              Math.sin(elapsed * 1.8 + idx) * 0.08,
              ringY + 0.16 + cycle * 0.65,
              -0.22 + Math.cos(elapsed * 1.4 + idx) * 0.06,
            );
            const sz = 0.16 + cycle * 0.28;
            sp.scale.set(sz, sz, 1);
            sp.material.opacity = Math.sin(cycle * Math.PI) * 0.48 * (1 - evapProgress * 0.35);
          });
        } else {
          steamSprites.forEach((sp) => (sp.visible = false));
        }

        const moving =
          draggingPart !== null ||
          lampLit ||
          Math.abs(dishGroup.position.x - dishTargetX) > 0.002 ||
          Math.abs(dishGroup.position.y - dishTargetY) > 0.002 ||
          Math.abs(lampGroup.position.x - lampTargetX) > 0.002;
        return moving;
      }

      dishLiq.visible = false;
      dishCrystals.visible = false;
      tripodGroup.visible = false;
      lampGroup.visible = false;
      flameGroup.visible = false;
      flameLight.intensity = 0;
      steamSprites.forEach((sp) => (sp.visible = false));

      dishGroup.position.x = THREE.MathUtils.damp(dishGroup.position.x, 0, 7, dt);
      dishGroup.position.y = THREE.MathUtils.damp(dishGroup.position.y, 0, 7, dt);
      dishGroup.position.z = THREE.MathUtils.damp(dishGroup.position.z, 0, 7, dt);

      lampGroup.position.x = THREE.MathUtils.damp(lampGroup.position.x, lampRestPos.x, 7, dt);
      lampGroup.position.z = THREE.MathUtils.damp(lampGroup.position.z, lampRestPos.z, 7, dt);
      return (
        Math.abs(dishGroup.position.y) > 0.002 ||
        Math.abs(dishGroup.position.z) > 0.002
      );
    },
    dispose: () => {
      hitMat.dispose();
      dishLiqMat.dispose();
      outerFlameMat.dispose();
      innerFlameMat.dispose();
      steamSprites.forEach((sp) => sp.material.dispose());
      (collider.material as THREE.Material).dispose();
    },
  };
}

export function buildAllEquipmentModels(
  mats: LabMaterialLibrary,
  textures: LabTextureSet,
): {
  models: Record<EquipmentId, EquipmentModelHandle>;
  disposables: THREE.BufferGeometry[];
} {
  const disposables: THREE.BufferGeometry[] = [];
  const models: Record<EquipmentId, EquipmentModelHandle> = {
    rack: buildTestTubeRack(mats, disposables),
    clamp: buildWoodenClamp(mats, textures, disposables),
    watchGlass: buildWatchGlass(mats, disposables),
    stirringRod: buildStirringRods(mats, disposables),
    evaporatingDish: buildEvaporatingDish(mats, disposables),
  };

  return { models, disposables };
}
