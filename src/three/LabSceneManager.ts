import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  EQUIPMENT_LIST,
  EQUIPMENT_MAP,
  OVERVIEW_CAMERA,
  type EquipmentId,
} from '../data/equipmentData';
import { createLabMaterials } from './materials';
import {
  buildAllEquipmentModels,
  type EquipmentModelHandle,
  type ManualInteractionContext,
} from './models';
import { createLabTextures } from './textures';

export interface ProjectedLabel {
  id: EquipmentId;
  order: number;
  shortName: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface LabSceneCallbacks {
  onSelectEquipment: (id: EquipmentId | null) => void;
  onHoverEquipment: (id: EquipmentId | null) => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onToggleDemo?: () => void;
  onStopDemo?: () => void;
  onManualFeedback?: (message: string | null) => void;
  onContextLost?: (lost: boolean) => void;
}

// Pre-allocated math helpers (zero GC inside animation loop)
const _targetCamPos = new THREE.Vector3();
const _targetCtrlPos = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _benchDragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.14);
const _benchDragHit = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class LabSceneManager {
  private container: HTMLElement;
  private callbacks: LabSceneCallbacks;
  private isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private textures: ReturnType<typeof createLabTextures>;
  private materials: ReturnType<typeof createLabMaterials>;
  private models: Record<EquipmentId, EquipmentModelHandle>;
  private extraDisposables: THREE.BufferGeometry[] = [];
  private extraMaterials: THREE.Material[] = [];
  private envRT: THREE.WebGLRenderTarget | null = null;

  private raycaster = new THREE.Raycaster();
  private colliders: THREE.Mesh[] = [];

  private selectedId: EquipmentId | null = null;
  private demoActiveId: EquipmentId | null = null;
  private labelsEnabled = true;

  private activeDragId: EquipmentId | null = null;
  private activeBenchDragId: EquipmentId | null = null;
  private benchDragOffset = { x: 0, z: 0 };
  private activePointerId: number | null = null;
  private pendingDrag: {
    id: EquipmentId;
    hitObject: THREE.Object3D;
    pointerId: number;
    mode: 'part' | 'bench';
  } | null = null;
  private lastManualFeedback: string | null = null;
  private manualCtx: ManualInteractionContext;

  private isCameraTransitioning = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastHoverCheck = 0;
  private lastTime = performance.now();
  private elapsed = 0;

  private frameId = 0;
  private isDisposed = false;
  private loopRunning = false;
  private renderBusy = false;
  private renderDirty = false;
  private dampingFramesRemaining = 0;

  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: LabSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.manualCtx = {
      raycaster: this.raycaster,
      camera: undefined as unknown as THREE.Camera,
      setFeedback: (msg: string | null) => {
        if (msg !== this.lastManualFeedback) {
          this.lastManualFeedback = msg;
          this.callbacks.onManualFeedback?.(msg);
        }
      },
    };

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    // Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    // Dark high-contrast studio scene & horizon-matched fog
    this.scene = new THREE.Scene();
    const bgColor = 0x0b111b;
    this.scene.background = new THREE.Color(bgColor);
    this.scene.fog = new THREE.Fog(bgColor, 12, 28);

    // Camera
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    this.manualCtx.camera = this.camera;
    this.applyOverviewGoal(width / height);
    this.camera.position.copy(_targetCamPos);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(_targetCtrlPos);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minPolarAngle = 0.18;
    this.controls.minDistance = 0.85;
    this.controls.maxDistance = 11.5;
    this.controls.enablePan = true;
    this.controls.panSpeed = 0.65;
    this.controls.update();

    // Cancel scripted camera glide immediately when user interacts & keep damping silky smooth
    this.controls.addEventListener('start', () => {
      this.isCameraTransitioning = false;
      this.ensureTicking();
    });
    this.controls.addEventListener('change', () => {
      if (!this.loopRunning) {
        this.scheduleRender();
      }
    });

    // Studio Environment Reflection (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Lighting rig (Warm Key + Cool Hemisphere + Rim + Softbox)
    this.setupLighting();

    // Textures & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createLabTextures(maxAniso);
    this.materials = createLabMaterials(this.textures, this.isSoftwareGl);

    // Build Lab Bench & Environment
    this.buildLabBench();

    // Build 6 Equipment Models
    const built = buildAllEquipmentModels(this.materials, this.textures);
    this.models = built.models;
    this.extraDisposables.push(...built.disposables);

    EQUIPMENT_LIST.forEach((item) => {
      const handle = this.models[item.id];
      handle.root.position.set(...item.worldPosition);
      this.scene.add(handle.root);
      this.colliders.push(handle.collider);
    });

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event bindings
    this.bindEvents();

    // ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Initial render & labels
    this.emitLabels();
    this.scheduleRender();
  }

  private setupLighting() {
    // Cool sky / dark slate bench bounce fill
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.78);
    hemiLight.position.set(0, 8, 0);
    this.scene.add(hemiLight);

    // Crisp warm directional key light
    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(4.5, 7.5, 5.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    keyLight.shadow.camera.left = -6.2;
    keyLight.shadow.camera.right = 6.2;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.radius = 2.5;
    this.scene.add(keyLight);

    // Strong cool rim backlight so glass rims and porcelain pop sharply against dark studio
    const rimLight = new THREE.DirectionalLight(0xbae6fd, 1.35);
    rimLight.position.set(-4.0, 4.5, -5.5);
    this.scene.add(rimLight);

    // Studio softbox overhead panels (GPU only)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffffff, 2.0, 8.8, 2.2);
      softbox.position.set(0, 4.8, 1.2);
      softbox.lookAt(0, 0, 0);
      this.scene.add(softbox);
    }
  }

  private buildLabBench() {
    // Main laboratory phenolic benchtop (top surface strictly at y = 0)
    const benchW = 10.6;
    const benchD = 3.8;
    const benchH = 0.22;

    const topGeo = new THREE.BoxGeometry(benchW, benchH, benchD);
    this.extraDisposables.push(topGeo);
    const benchTop = new THREE.Mesh(topGeo, this.materials.benchSurface);
    benchTop.position.set(0, -benchH / 2, 0.12);
    benchTop.receiveShadow = true;
    this.scene.add(benchTop);

    // Brushed metal/slate edge trim along the front and sides
    const frontTrimGeo = new THREE.BoxGeometry(benchW + 0.02, 0.045, 0.03);
    this.extraDisposables.push(frontTrimGeo);
    const frontTrim = new THREE.Mesh(frontTrimGeo, this.materials.benchEdgeTrim);
    frontTrim.position.set(0, -0.0225, 0.12 + benchD / 2 + 0.01);
    this.scene.add(frontTrim);

    // Under-bench cabinet apron so orbiting low still looks grounded
    const apronGeo = new THREE.BoxGeometry(benchW - 0.5, 1.4, benchD - 0.45);
    this.extraDisposables.push(apronGeo);
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.82,
      metalness: 0.1,
    });
    this.extraMaterials.push(apronMat);
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(0, -benchH - 0.7, 0.12);
    this.scene.add(apron);

    // Subtle dark studio floor far below
    const floorGeo = new THREE.PlaneGeometry(40, 40);
    floorGeo.rotateX(-Math.PI / 2);
    this.extraDisposables.push(floorGeo);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090e17,
      roughness: 0.92,
      metalness: 0,
    });
    this.extraMaterials.push(floorMat);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -1.62;
    this.scene.add(floor);

    // Subtle back reagent ledge / divider strip on back edge of bench
    const backLipGeo = new THREE.BoxGeometry(benchW, 0.09, 0.08);
    this.extraDisposables.push(backLipGeo);
    const backLip = new THREE.Mesh(backLipGeo, this.materials.benchEdgeTrim);
    backLip.position.set(0, 0.045, 0.12 - benchD / 2 + 0.04);
    backLip.receiveShadow = true;
    backLip.castShadow = true;
    this.scene.add(backLip);
  }

  private applyOverviewGoal(aspect: number) {
    const [ox, oy, oz] = OVERVIEW_CAMERA.position;
    // Pull back slightly on portrait mobile screens so all 6 tools fit cleanly
    const portraitScale = aspect < 1 ? Math.min(1.85, 1.05 / Math.max(aspect, 0.48)) : 1;
    _targetCamPos.set(ox, oy * (0.9 + 0.15 * portraitScale), oz * portraitScale);
    _targetCtrlPos.set(...OVERVIEW_CAMERA.target);
  }

  private applyToolGoal(id: EquipmentId, aspect: number) {
    const info = EQUIPMENT_MAP[id];
    const currentPos = this.models[id].root.position;
    const dx = currentPos.x - info.worldPosition[0];
    const dy = currentPos.y - info.worldPosition[1];
    const dz = currentPos.z - info.worldPosition[2];
    const [cx, cy, cz] = info.cameraPosition;
    const [tx, ty, tz] = info.cameraTarget;
    if (aspect < 0.85) {
      // Gently pull back slightly on portrait phones so tool + 1/3 label fit comfortably
      _targetCtrlPos.set(tx + dx, ty + dy, tz + dz);
      _targetCamPos
        .set(cx - tx, cy - ty, cz - tz)
        .multiplyScalar(1.22)
        .add(_targetCtrlPos);
    } else {
      _targetCamPos.set(cx + dx, cy + dy, cz + dz);
      _targetCtrlPos.set(tx + dx, ty + dy, tz + dz);
    }
  }

  public selectEquipment(id: EquipmentId | null, stopDemoIfChanged = true) {
    if (this.selectedId && this.selectedId !== id) {
      this.models[this.selectedId].resetManual?.();
      this.manualCtx.setFeedback(null);
    } else if (id === null) {
      this.manualCtx.setFeedback(null);
    }

    if (stopDemoIfChanged && this.demoActiveId !== id) {
      this.demoActiveId = null;
    }
    this.selectedId = id;
    const aspect = this.camera.aspect || 1.6;
    if (id === null) {
      this.applyOverviewGoal(aspect);
    } else {
      this.applyToolGoal(id, aspect);
    }
    this.isCameraTransitioning = true;
    this.ensureTicking();
  }

  public setDemoActive(id: EquipmentId | null) {
    this.demoActiveId = id;
    if (id) {
      this.models[id].resetManual?.();
      this.manualCtx.setFeedback(null);
    }
    if (id && this.selectedId !== id) {
      this.selectedId = id;
      this.applyToolGoal(id, this.camera.aspect || 1.6);
      this.isCameraTransitioning = true;
    }
    this.ensureTicking();
  }

  public setLabelsEnabled(enabled: boolean) {
    this.labelsEnabled = enabled;
    this.emitLabels();
  }

  public resetAll() {
    this.demoActiveId = null;
    this.selectedId = null;
    this.activeDragId = null;
    this.activeBenchDragId = null;
    this.pendingDrag = null;
    this.controls.enabled = true;
    EQUIPMENT_LIST.forEach((item) => {
      const handle = this.models[item.id];
      handle.resetManual?.();
      handle.root.position.set(...item.worldPosition);
    });
    this.manualCtx.setFeedback(null);
    this.applyOverviewGoal(this.camera.aspect || 1.6);
    this.isCameraTransitioning = true;
    this.ensureTicking();
  }

  private bindEvents() {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('dblclick', this.onDoubleClick);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.(true);
  };

  private onContextRestored = () => {
    this.callbacks.onContextLost?.(false);
    this.scheduleRender();
  };

  private updatePointerNdc(e: PointerEvent | MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onWheel = () => {
    this.isCameraTransitioning = false;
    this.ensureTicking();
  };

  private onDoubleClick = (e: MouseEvent) => {
    if (this.selectedId === null) return;
    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.colliders, false);
    if (hits.length === 0) {
      this.callbacks.onSelectEquipment(null);
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;

    // Left mouse or primary touch/pen can click or drag tools directly
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);

    if (this.selectedId !== null) {
      const handle = this.models[this.selectedId];
      if (handle.interactiveMeshes.length > 0 && handle.onDragStart) {
        const hits = this.raycaster.intersectObjects(handle.interactiveMeshes, true);
        if (hits.length > 0) {
          this.pendingDrag = {
            id: this.selectedId,
            hitObject: hits[0].object,
            pointerId: e.pointerId,
            mode: 'part',
          };
          this.controls.enabled = false;
          return;
        }
      }
      return;
    }

    // Overview mode: pressing & holding any equipment drags it across the bench; short click zooms in
    const hits = this.raycaster.intersectObjects(this.colliders, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.equipmentId as EquipmentId;
      this.pendingDrag = {
        id,
        hitObject: hits[0].object,
        pointerId: e.pointerId,
        mode: 'bench',
      };
      this.controls.enabled = false;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.pendingDrag !== null) {
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (dist <= 5) return;

      const { id, hitObject, pointerId, mode } = this.pendingDrag;
      this.pendingDrag = null;
      const handle = this.models[id];

      if (this.demoActiveId !== null) {
        this.demoActiveId = null;
        this.callbacks.onStopDemo?.();
      }

      this.updatePointerNdc(e);
      this.raycaster.setFromCamera(_pointerNdc, this.camera);

      if (mode === 'bench') {
        this.activeBenchDragId = id;
        this.activePointerId = pointerId;
        this.isCameraTransitioning = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        try {
          this.renderer.domElement.setPointerCapture(pointerId);
        } catch {
          // Ignore synthetic events
        }
        if (this.raycaster.ray.intersectPlane(_benchDragPlane, _benchDragHit)) {
          this.benchDragOffset.x = handle.root.position.x - _benchDragHit.x;
          this.benchDragOffset.z = handle.root.position.z - _benchDragHit.z;
        } else {
          this.benchDragOffset = { x: 0, z: 0 };
        }
        handle.root.position.y = 0.14;
        this.manualCtx.setFeedback(`Đang di chuyển ${EQUIPMENT_MAP[id].shortName} trên mặt bàn.`);
        this.ensureTicking();
        return;
      }

      const started = handle.onDragStart?.(hitObject, this.manualCtx);
      if (started) {
        this.activeDragId = id;
        this.activePointerId = pointerId;
        this.isCameraTransitioning = false;
        this.renderer.domElement.style.cursor = 'grabbing';
        try {
          this.renderer.domElement.setPointerCapture(pointerId);
        } catch {
          // Ignore synthetic events
        }
        handle.onDragMove?.(this.manualCtx);
        this.ensureTicking();
      } else {
        this.controls.enabled = true;
      }
      return;
    }

    if (this.activeBenchDragId !== null) {
      this.updatePointerNdc(e);
      this.raycaster.setFromCamera(_pointerNdc, this.camera);
      if (this.raycaster.ray.intersectPlane(_benchDragPlane, _benchDragHit)) {
        const root = this.models[this.activeBenchDragId].root;
        root.position.x = THREE.MathUtils.clamp(_benchDragHit.x + this.benchDragOffset.x, -4.5, 4.5);
        root.position.z = THREE.MathUtils.clamp(_benchDragHit.z + this.benchDragOffset.z, -1.3, 1.45);
        root.position.y = 0.14;
        this.ensureTicking();
      }
      return;
    }

    if (this.activeDragId !== null) {
      this.updatePointerNdc(e);
      this.raycaster.setFromCamera(_pointerNdc, this.camera);
      this.models[this.activeDragId].onDragMove?.(this.manualCtx);
      this.ensureTicking();
      return;
    }

    const now = performance.now();
    if (now - this.lastHoverCheck < 45) return;
    this.lastHoverCheck = now;

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);

    if (this.selectedId !== null) {
      const handle = this.models[this.selectedId];
      if (handle.interactiveMeshes.length > 0) {
        const partHits = this.raycaster.intersectObjects(handle.interactiveMeshes, true);
        if (partHits.length > 0) {
          const cursor = handle.getHoverCursor?.(partHits[0].object) || 'grab';
          this.renderer.domElement.style.cursor = cursor;
          this.callbacks.onHoverEquipment(this.selectedId);
          return;
        }
      }
    }

    const hits = this.raycaster.intersectObjects(this.colliders, false);
    const hovered = hits.length > 0 ? (hits[0].object.userData.equipmentId as EquipmentId) : null;
    this.renderer.domElement.style.cursor = hovered ? 'grab' : 'default';
    this.callbacks.onHoverEquipment(hovered);
  };

  private finishActiveDrag(e: PointerEvent) {
    if (this.activeBenchDragId !== null) {
      this.models[this.activeBenchDragId].root.position.y = 0;
      this.activeBenchDragId = null;
      this.controls.enabled = true;
      this.renderer.domElement.style.cursor = 'grab';
      this.manualCtx.setFeedback(null);
      if (this.activePointerId !== null) {
        try {
          if (this.renderer.domElement.hasPointerCapture(this.activePointerId)) {
            this.renderer.domElement.releasePointerCapture(this.activePointerId);
          }
        } catch {
          // Ignore
        }
        this.activePointerId = null;
      }
      void e;
      this.ensureTicking();
      return true;
    }

    if (this.activeDragId === null) return false;
    this.models[this.activeDragId].onDragEnd?.(this.manualCtx);
    this.activeDragId = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'grab';
    if (this.activePointerId !== null) {
      try {
        if (this.renderer.domElement.hasPointerCapture(this.activePointerId)) {
          this.renderer.domElement.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // Ignore
      }
      this.activePointerId = null;
    }
    void e;
    this.ensureTicking();
    return true;
  }

  private onPointerCancel = (e: PointerEvent) => {
    if (this.pendingDrag !== null) {
      this.pendingDrag = null;
      this.controls.enabled = true;
    }
    this.finishActiveDrag(e);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.pendingDrag !== null) {
      const { id, hitObject, mode } = this.pendingDrag;
      this.pendingDrag = null;
      this.controls.enabled = true;

      if (mode === 'bench') {
        this.callbacks.onSelectEquipment(id);
        this.ensureTicking();
        return;
      }

      const handledPart = this.models[id].onClickPart?.(hitObject, this.manualCtx);
      if (!handledPart) {
        this.callbacks.onToggleDemo?.();
      }
      this.ensureTicking();
      return;
    }

    if (this.finishActiveDrag(e)) {
      return;
    }

    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Was an orbit/pan drag, not a click

    this.updatePointerNdc(e);
    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.colliders, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.equipmentId as EquipmentId;
      if (id === this.selectedId) {
        this.callbacks.onToggleDemo?.();
      } else {
        this.callbacks.onSelectEquipment(id);
      }
    }
  };

  private handleResize() {
    if (this.isDisposed) return;
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.emitLabels();
    this.scheduleRender();
  }

  private emitLabels() {
    if (!this.labelsEnabled) {
      this.callbacks.onLabelsUpdate([]);
      return;
    }

    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const labels: ProjectedLabel[] = [];

    for (const item of EQUIPMENT_LIST) {
      const pos = this.models[item.id].root.position;
      _projVec.set(
        pos.x + item.labelOffset[0],
        pos.y + item.labelOffset[1],
        pos.z + item.labelOffset[2],
      );
      _projVec.project(this.camera);

      const inFront = _projVec.z < 1 && _projVec.z > -1;
      const sx = ((_projVec.x + 1) / 2) * w;
      const sy = ((-_projVec.y + 1) / 2) * h;

      labels.push({
        id: item.id,
        order: item.order,
        shortName: item.shortName,
        x: sx,
        y: sy,
        visible: inFront && sx > 20 && sx < w - 20 && sy > 20 && sy < h - 20,
      });
    }
    this.callbacks.onLabelsUpdate(labels);
  }

  private stepSimulation(dt: number): boolean {
    let anyActive = false;

    // 1. Smooth camera & target transition
    if (this.isCameraTransitioning) {
      const lambda = 5.8;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        _targetCamPos.x,
        lambda,
        dt,
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        _targetCamPos.y,
        lambda,
        dt,
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        _targetCamPos.z,
        lambda,
        dt,
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        _targetCtrlPos.x,
        lambda,
        dt,
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        _targetCtrlPos.y,
        lambda,
        dt,
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        _targetCtrlPos.z,
        lambda,
        dt,
      );

      const distCam = this.camera.position.distanceTo(_targetCamPos);
      const distCtrl = this.controls.target.distanceTo(_targetCtrlPos);
      if (distCam < 0.008 && distCtrl < 0.008) {
        this.camera.position.copy(_targetCamPos);
        this.controls.target.copy(_targetCtrlPos);
        this.isCameraTransitioning = false;
      } else {
        anyActive = true;
      }
    }

    // 2. Update all 6 models (smoothly animate active demo, manual interaction, or settle back to rest)
    for (const item of EQUIPMENT_LIST) {
      const isDemo = this.demoActiveId === item.id;
      const modelActive = this.models[item.id].update(dt, this.elapsed, isDemo);
      if (isDemo || modelActive) anyActive = true;
    }

    // Also keep settling for a short window after user camera orbit/zoom/pan
    if (this.demoActiveId === null && this.dampingFramesRemaining > 0) {
      this.dampingFramesRemaining--;
      anyActive = true;
    }

    this.controls.update();
    return anyActive;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.isDisposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private ensureTicking() {
    this.dampingFramesRemaining = 45;
    if (this.loopRunning) return;
    this.loopRunning = true;
    this.lastTime = performance.now();

    const tick = () => {
      if (this.isDisposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      this.elapsed += dt;

      const keepRunning = this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);
      this.emitLabels();

      if (keepRunning) {
        if (this.isSoftwareGl) {
          this.afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
      } else {
        this.loopRunning = false;
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private scheduleRender() {
    if (this.loopRunning || this.isDisposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.frameId = requestAnimationFrame(() => {
      if (this.isDisposed) return;
      this.renderDirty = false;
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.emitLabels();

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty) this.scheduleRender();
      };
      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerCancel);
    dom.removeEventListener('dblclick', this.onDoubleClick);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.controls.dispose();
    Object.values(this.models).forEach((m) => m.dispose());
    this.extraDisposables.forEach((g) => g.dispose());
    this.extraMaterials.forEach((m) => m.dispose());
    this.textures.dispose();
    this.materials.dispose();
    this.envRT?.dispose();
    this.renderer.dispose();
    dom.remove();
  }
}
