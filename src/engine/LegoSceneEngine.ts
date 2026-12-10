import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { LDrawLoader } from 'three/examples/jsm/loaders/LDrawLoader.js';
import { LDrawConditionalLineMaterial } from 'three/examples/jsm/materials/LDrawConditionalLineMaterial.js';
import {
  getBrickDef,
  getColor,
  getRotatedFootprint,
} from '../data/legoCatalog';
import type { BuilderTool, PlacedBrick } from '../types/lego';

export const STUD_UNIT = 1.0;
export const PLATE_HEIGHT = 0.4;
const BRICK_GAP = 0.025;
const STUD_RADIUS = 0.305;
const STUD_HEIGHT = 0.18;

export interface BuilderPlacementCandidate {
  partId: string;
  colorId: number;
  x: number;
  y: number;
  z: number;
  rotation: 0 | 1 | 2 | 3;
}

export interface EngineCallbacks {
  onPlaceBrick?: (candidate: BuilderPlacementCandidate) => void;
  onDeleteBrick?: (brickId: string) => void;
  onPaintBrick?: (brickId: string) => void;
  onEyedropBrick?: (brick: PlacedBrick) => void;
}

export interface EngineOptions {
  mode: 'viewer' | 'builder';
  baseplateSize?: number;
  callbacks?: EngineCallbacks;
}

export class LegoSceneEngine {
  private container: HTMLElement;
  private mode: 'viewer' | 'builder';
  private baseplateSize: number;
  private callbacks: EngineCallbacks;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls;

  private baseplateGroup: THREE.Group;
  private baseplateHitMesh: THREE.Mesh | null = null;
  private bricksGroup: THREE.Group;
  private ldrawGroup: THREE.Group;
  private ldrawModelRoot: THREE.Group | null = null;
  private ldrawParts: Array<{
    obj: THREE.Object3D;
    origPos: THREE.Vector3;
    explodeOffset: THREE.Vector3;
  }> = [];
  private ghostGroup: THREE.Group;

  private brickMeshes = new Map<string, THREE.Group>();
  private bricksData: PlacedBrick[] = [];
  private sortedIds: string[] = [];

  private explodedFactor = 0;
  private assemblyCount = Infinity;
  private needsRender = true;
  private isAutoRotating = false;

  // Builder interaction state
  private activeTool: BuilderTool = 'place';
  private activePartId = '3001';
  private activeColorId = 4;
  private activeRotation: 0 | 1 | 2 | 3 = 0;
  private canPlaceCurrentPart = true;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private currentCandidate: BuilderPlacementCandidate | null = null;
  private currentCandidateValid = false;
  private hoveredBrickId: string | null = null;

  private sharedStudGeo: THREE.CylinderGeometry;
  private materialCache = new Map<string, THREE.MeshStandardMaterial>();

  private rafId = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement, options: EngineOptions) {
    this.container = container;
    this.mode = options.mode;
    this.baseplateSize = options.baseplateSize ?? 16;
    this.callbacks = options.callbacks ?? {};

    this.scene = new THREE.Scene();
    this.scene.background = null; // Let CSS warm studio gradient show through

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 220);
    this.camera.position.set(14, 13, 16);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.03;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 65;
    this.controls.addEventListener('change', () => {
      this.needsRender = true;
    });

    this.sharedStudGeo = new THREE.CylinderGeometry(
      STUD_RADIUS,
      STUD_RADIUS,
      STUD_HEIGHT,
      16
    );

    this.setupLighting();

    this.baseplateGroup = new THREE.Group();
    this.bricksGroup = new THREE.Group();
    this.ldrawGroup = new THREE.Group();
    this.ghostGroup = new THREE.Group();
    this.scene.add(this.baseplateGroup);
    this.scene.add(this.bricksGroup);
    this.scene.add(this.ldrawGroup);
    this.scene.add(this.ghostGroup);

    this.rebuildBaseplate();

    if (this.mode === 'builder') {
      this.bindBuilderEvents();
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd9d4c7, 0.85);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfffcf5, 1.35);
    key.position.set(16, 28, 18);
    key.castShadow = true;
    key.shadow.mapSize.width = 2048;
    key.shadow.mapSize.height = 2048;
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 80;
    const d = 20;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const fill = new THREE.DirectionalLight(0xe0ecff, 0.5);
    fill.position.set(-18, 14, -12);
    this.scene.add(fill);

    // Subtle shadow catcher plane beneath baseplate/model
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(120, 120),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.22;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);
  }

  private getMaterial(colorId: number, ghost = false, invalid = false): THREE.MeshStandardMaterial {
    const key = `${colorId}:${ghost ? 'g' : 's'}:${invalid ? 'x' : 'ok'}`;
    const cached = this.materialCache.get(key);
    if (cached) return cached;

    const color = getColor(colorId);
    const hex = invalid ? '#ef4444' : color.hex;

    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: color.metallic ? 0.25 : 0.24,
      metalness: color.metallic ? 0.55 : 0.04,
      transparent: ghost || Boolean(color.translucent),
      opacity: ghost ? (invalid ? 0.45 : 0.58) : color.translucent ? 0.68 : 1,
      depthWrite: !ghost && !color.translucent,
    });

    this.materialCache.set(key, mat);
    return mat;
  }

  public setBaseplateSize(size: number): void {
    this.baseplateSize = size;
    this.rebuildBaseplate();
  }

  private rebuildBaseplate(): void {
    while (this.baseplateGroup.children.length > 0) {
      const child = this.baseplateGroup.children[0];
      this.baseplateGroup.remove(child);
    }
    this.baseplateHitMesh = null;

    if (this.mode === 'viewer') {
      // Subtle circular studio pedestal for set viewing
      const discGeo = new THREE.CylinderGeometry(10.5, 11, 0.22, 48);
      const discMat = new THREE.MeshStandardMaterial({
        color: 0xe6e3da,
        roughness: 0.75,
        metalness: 0.02,
      });
      const disc = new THREE.Mesh(discGeo, discMat);
      disc.position.y = -0.11;
      disc.receiveShadow = true;
      this.baseplateGroup.add(disc);
      return;
    }

    const size = this.baseplateSize;
    const thickness = 0.2;
    const plateGeo = new THREE.BoxGeometry(size * STUD_UNIT, thickness, size * STUD_UNIT);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3c8,
      roughness: 0.42,
      metalness: 0.02,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, -thickness / 2, 0);
    plate.receiveShadow = true;
    plate.userData = { isBaseplate: true };
    this.baseplateGroup.add(plate);
    this.baseplateHitMesh = plate;

    // Instanced studs across the entire baseplate
    const totalStuds = size * size;
    const studMat = new THREE.MeshStandardMaterial({
      color: 0xd0cdc1,
      roughness: 0.35,
      metalness: 0.02,
    });
    const instanced = new THREE.InstancedMesh(this.sharedStudGeo, studMat, totalStuds);
    instanced.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const half = size / 2;
    let idx = 0;
    for (let gx = -half; gx < half; gx++) {
      for (let gz = -half; gz < half; gz++) {
        dummy.position.set(gx + 0.5, STUD_HEIGHT / 2, gz + 0.5);
        dummy.updateMatrix();
        instanced.setMatrixAt(idx++, dummy.matrix);
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
    this.baseplateGroup.add(instanced);

    // Crisp subtle border frame
    const edges = new THREE.EdgesGeometry(plateGeo);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xbab5a7 })
    );
    line.position.copy(plate.position);
    this.baseplateGroup.add(line);
  }

  private createBrickMeshGroup(
    partId: string,
    colorId: number,
    rotation: 0 | 1 | 2 | 3,
    brickId: string | null,
    ghost = false,
    invalid = false
  ): THREE.Group {
    const def = getBrickDef(partId);
    const mat = this.getMaterial(colorId, ghost, invalid);
    const group = new THREE.Group();

    const w = def.width * STUD_UNIT;
    const d = def.depth * STUD_UNIT;
    const h = def.heightPlates * PLATE_HEIGHT;

    const inner = new THREE.Group();

    if (def.kind === 'round') {
      const radius = (w / 2) - BRICK_GAP;
      const cylGeo = new THREE.CylinderGeometry(radius, radius, h, 24);
      const body = new THREE.Mesh(cylGeo, mat);
      body.position.y = h / 2;
      body.castShadow = !ghost;
      body.receiveShadow = !ghost;
      body.userData = { brickId };
      inner.add(body);

      // Top studs
      for (let sx = 0; sx < def.width; sx++) {
        for (let sz = 0; sz < def.depth; sz++) {
          const stud = new THREE.Mesh(this.sharedStudGeo, mat);
          stud.position.set(
            -w / 2 + sx + 0.5,
            h + STUD_HEIGHT / 2,
            -d / 2 + sz + 0.5
          );
          stud.castShadow = !ghost;
          stud.receiveShadow = !ghost;
          stud.userData = { brickId };
          inner.add(stud);
        }
      }
    } else if (def.kind === 'slope') {
      // 45-degree LEGO slope wedge along X axis: high on -X (1 stud flat), sloping down to +X
      const shape = new THREE.Shape();
      const bw = w - BRICK_GAP * 2;
      const bh = h;
      const lip = 0.22;
      shape.moveTo(-bw / 2, 0);
      shape.lineTo(bw / 2, 0);
      shape.lineTo(bw / 2, lip);
      shape.lineTo(-bw / 2 + STUD_UNIT - BRICK_GAP, bh);
      shape.lineTo(-bw / 2, bh);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: d - BRICK_GAP * 2,
        bevelEnabled: false,
      });
      extrudeGeo.translate(0, 0, -(d - BRICK_GAP * 2) / 2);

      const body = new THREE.Mesh(extrudeGeo, mat);
      body.castShadow = !ghost;
      body.receiveShadow = !ghost;
      body.userData = { brickId };
      inner.add(body);

      // Single row of studs on the high (-X) edge
      for (let sz = 0; sz < def.depth; sz++) {
        const stud = new THREE.Mesh(this.sharedStudGeo, mat);
        stud.position.set(
          -w / 2 + 0.5,
          h + STUD_HEIGHT / 2,
          -d / 2 + sz + 0.5
        );
        stud.castShadow = !ghost;
        stud.receiveShadow = !ghost;
        stud.userData = { brickId };
        inner.add(stud);
      }
    } else {
      // Standard brick, plate, or tile
      const boxGeo = new THREE.BoxGeometry(
        w - BRICK_GAP * 2,
        h - 0.01,
        d - BRICK_GAP * 2
      );
      const body = new THREE.Mesh(boxGeo, mat);
      body.position.y = h / 2;
      body.castShadow = !ghost;
      body.receiveShadow = !ghost;
      body.userData = { brickId };
      inner.add(body);

      if (def.kind !== 'tile') {
        for (let sx = 0; sx < def.width; sx++) {
          for (let sz = 0; sz < def.depth; sz++) {
            const stud = new THREE.Mesh(this.sharedStudGeo, mat);
            stud.position.set(
              -w / 2 + sx + 0.5,
              h + STUD_HEIGHT / 2,
              -d / 2 + sz + 0.5
            );
            stud.castShadow = !ghost;
            stud.receiveShadow = !ghost;
            stud.userData = { brickId };
            inner.add(stud);
          }
        }
      }
    }

    inner.rotation.y = -(rotation * Math.PI) / 2;
    group.add(inner);
    return group;
  }

  private positionBrickGroup(group: THREE.Group, brick: PlacedBrick): void {
    const { w, d } = getRotatedFootprint(brick.partId, brick.rotation);
    const explodeOffset = brick.y * PLATE_HEIGHT * this.explodedFactor * 0.9;
    group.position.set(
      (brick.x + w / 2) * STUD_UNIT,
      brick.y * PLATE_HEIGHT + explodeOffset,
      (brick.z + d / 2) * STUD_UNIT
    );
  }

  private clearLDrawModel(): void {
    while (this.ldrawGroup.children.length > 0) {
      this.ldrawGroup.remove(this.ldrawGroup.children[0]);
    }
    this.ldrawModelRoot = null;
    this.ldrawParts = [];
  }

  public async loadLDrawModel(opts: {
    url?: string;
    text?: string;
    partsLibraryUrl?: string;
  }): Promise<{ numBuildingSteps: number; partCount: number }> {
    // Clear simple brick meshes and previous LDraw model
    while (this.bricksGroup.children.length > 0) {
      this.bricksGroup.remove(this.bricksGroup.children[0]);
    }
    this.brickMeshes.clear();
    this.bricksData = [];
    this.sortedIds = [];
    this.clearLDrawModel();

    const loader = new LDrawLoader();
    loader.setConditionalLineMaterial(LDrawConditionalLineMaterial as never);
    loader.smoothNormals = true;

    if (opts.partsLibraryUrl) {
      const normalizedLib = opts.partsLibraryUrl.endsWith('/')
        ? opts.partsLibraryUrl
        : `${opts.partsLibraryUrl}/`;
      loader.setPartsLibraryPath(normalizedLib);
      try {
        await loader.preloadMaterials(`${normalizedLib}LDConfig.ldr`);
      } catch {
        // Fallback to embedded colors if LDConfig.ldr is unreachable offline
      }
    }

    const group: THREE.Group = await new Promise((resolve, reject) => {
      if (opts.text) {
        loader.parse(opts.text, (g) => resolve(g), reject);
      } else if (opts.url) {
        loader.load(opts.url, (g) => resolve(g), undefined, reject);
      } else {
        reject(new Error('Lipsește sursa LDraw (url sau text).'));
      }
    });

    if (this.disposed) {
      return { numBuildingSteps: 1, partCount: 0 };
    }

    // LDraw uses +Y down and 20 LDU = 1 stud; scale 0.05 => 1 stud = 1 unit
    group.rotation.x = Math.PI;
    group.scale.setScalar(0.05);

    let meshCount = 0;
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        meshCount += 1;
      }
    });
    const enableShadows = meshCount < 350;
    if (enableShadows) {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
    }

    const wrapper = new THREE.Group();
    wrapper.add(group);
    wrapper.updateMatrixWorld(true);

    // Center XZ and place bottom cleanly at y = 0
    const box = new THREE.Box3().setFromObject(wrapper);
    const center = new THREE.Vector3();
    box.getCenter(center);
    wrapper.position.set(-center.x, -box.min.y, -center.z);
    wrapper.updateMatrixWorld(true);

    // Compute world-space model center after centering
    const centeredBox = new THREE.Box3().setFromObject(wrapper);
    const modelCenterWorld = new THREE.Vector3();
    centeredBox.getCenter(modelCenterWorld);

    // Collect every leaf part group (a Group that directly owns Mesh geometry)
    // so Exploded View spreads every real LEGO brick radially + vertically!
    const parts: typeof this.ldrawParts = [];
    const partBox = new THREE.Box3();
    const partCenterWorld = new THREE.Vector3();
    const parentWorldQuat = new THREE.Quaternion();
    const parentWorldScale = new THREE.Vector3();
    const parentWorldPos = new THREE.Vector3();

    group.traverse((obj) => {
      if (obj === group || !(obj as THREE.Group).isGroup) return;
      const hasDirectMesh = obj.children.some((c) => (c as THREE.Mesh).isMesh);
      if (!hasDirectMesh || !obj.parent) return;

      partBox.setFromObject(obj);
      if (partBox.isEmpty()) return;
      partBox.getCenter(partCenterWorld);

      // Desired world-space explode vector: outward from model center + upward
      const worldDir = partCenterWorld.clone().sub(modelCenterWorld);
      const dist = worldDir.length();
      if (dist < 0.001) {
        worldDir.set(0, 1, 0);
      } else {
        worldDir.multiplyScalar(0.65);
      }
      worldDir.y += Math.max(0, partCenterWorld.y - centeredBox.min.y) * 0.45;

      // Convert world-space offset into obj.parent's local space
      obj.parent.matrixWorld.decompose(parentWorldPos, parentWorldQuat, parentWorldScale);
      const localOffset = worldDir
        .clone()
        .applyQuaternion(parentWorldQuat.clone().invert());
      localOffset.x /= parentWorldScale.x || 1;
      localOffset.y /= parentWorldScale.y || 1;
      localOffset.z /= parentWorldScale.z || 1;

      parts.push({
        obj,
        origPos: obj.position.clone(),
        explodeOffset: localOffset,
      });
    });

    this.ldrawParts = parts;
    this.ldrawGroup.add(wrapper);
    this.ldrawModelRoot = group;

    const numBuildingSteps = Math.max(
      1,
      Number(group.userData?.numBuildingSteps) || 1
    );
    this.assemblyCount = numBuildingSteps;
    this.explodedFactor = 0;
    this.applyAssemblyVisibility();
    this.fitCameraToModel();
    this.needsRender = true;

    return {
      numBuildingSteps,
      partCount: Math.max(parts.length, group.children.length),
    };
  }

  public setBricks(bricks: PlacedBrick[], fitCamera = false): void {
    this.clearLDrawModel();
    this.bricksData = bricks;

    // Clear existing meshes
    while (this.bricksGroup.children.length > 0) {
      this.bricksGroup.remove(this.bricksGroup.children[0]);
    }
    this.brickMeshes.clear();

    // Sort bottom-to-top for realistic assembly order
    const sorted = [...bricks].sort((a, b) => {
      if (a.y !== b.y) return a.y - b.y;
      const da = a.x * a.x + a.z * a.z;
      const db = b.x * b.x + b.z * b.z;
      return da - db;
    });
    this.sortedIds = sorted.map((b) => b.id);

    for (const brick of sorted) {
      const meshGroup = this.createBrickMeshGroup(
        brick.partId,
        brick.colorId,
        brick.rotation,
        brick.id
      );
      this.positionBrickGroup(meshGroup, brick);
      this.bricksGroup.add(meshGroup);
      this.brickMeshes.set(brick.id, meshGroup);
    }

    this.applyAssemblyVisibility();

    if (fitCamera && bricks.length > 0) {
      this.fitCameraToModel();
    }
    this.needsRender = true;
  }

  public setAssemblyCount(count: number): void {
    this.assemblyCount = count;
    this.applyAssemblyVisibility();
    this.needsRender = true;
  }

  private applyAssemblyVisibility(): void {
    if (this.ldrawModelRoot) {
      const root = this.ldrawModelRoot;
      root.traverse((obj) => {
        if (obj === root || !(obj as THREE.Group).isGroup) return;
        const step = obj.userData?.buildingStep;
        if (typeof step === 'number') {
          obj.visible = step < this.assemblyCount;
        }
      });
      return;
    }

    this.sortedIds.forEach((id, index) => {
      const group = this.brickMeshes.get(id);
      if (group) {
        group.visible = index < this.assemblyCount;
      }
    });
  }

  public setExplodedFactor(factor: number): void {
    this.explodedFactor = Math.max(0, Math.min(1, factor));

    if (this.ldrawModelRoot) {
      for (const part of this.ldrawParts) {
        part.obj.position.set(
          part.origPos.x + part.explodeOffset.x * this.explodedFactor,
          part.origPos.y + part.explodeOffset.y * this.explodedFactor,
          part.origPos.z + part.explodeOffset.z * this.explodedFactor
        );
      }
      this.needsRender = true;
      return;
    }

    for (const brick of this.bricksData) {
      const group = this.brickMeshes.get(brick.id);
      if (group) {
        this.positionBrickGroup(group, brick);
      }
    }
    this.needsRender = true;
  }

  public setAutoRotate(enabled: boolean): void {
    this.isAutoRotating = enabled;
    this.controls.autoRotate = enabled;
    this.controls.autoRotateSpeed = 1.8;
    if (enabled) this.needsRender = true;
  }

  public fitCameraToModel(): void {
    const box = new THREE.Box3();
    if (this.ldrawGroup.children.length > 0) {
      box.setFromObject(this.ldrawGroup);
    } else if (this.bricksGroup.children.length > 0) {
      box.setFromObject(this.bricksGroup);
    } else {
      box.set(new THREE.Vector3(-6, 0, -6), new THREE.Vector3(6, 4, 6));
    }

    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);

    const maxDim = Math.max(size.x, size.y, size.z, 6);
    const dist = maxDim * 1.55;

    this.controls.target.copy(center);
    this.camera.position.set(
      center.x + dist * 0.78,
      center.y + dist * 0.56,
      center.z + dist * 0.85
    );
    this.controls.update();
  }

  public resetCamera(): void {
    if (this.mode === 'viewer') {
      this.fitCameraToModel();
    } else {
      this.controls.target.set(0, 1.2, 0);
      this.camera.position.set(14, 13, 16);
      this.controls.update();
    }
  }

  // --- Builder API ---
  public setBuilderState(params: {
    tool: BuilderTool;
    partId: string;
    colorId: number;
    rotation: 0 | 1 | 2 | 3;
    canPlaceCurrentPart: boolean;
  }): void {
    this.activeTool = params.tool;
    this.activePartId = params.partId;
    this.activeColorId = params.colorId;
    this.activeRotation = params.rotation;
    this.canPlaceCurrentPart = params.canPlaceCurrentPart;

    if (this.activeTool !== 'place') {
      this.clearGhost();
    } else if (this.currentCandidate) {
      this.updateGhostAt(
        this.currentCandidate.x,
        this.currentCandidate.y,
        this.currentCandidate.z
      );
    }
  }

  private clearGhost(): void {
    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }
    this.currentCandidate = null;
  }

  private hasCollision(cand: BuilderPlacementCandidate): boolean {
    const cf = getRotatedFootprint(cand.partId, cand.rotation);
    const half = this.baseplateSize / 2;

    if (
      cand.x < -half ||
      cand.z < -half ||
      cand.x + cf.w > half ||
      cand.z + cf.d > half ||
      cand.y < 0
    ) {
      return true;
    }

    for (const other of this.bricksData) {
      const of = getRotatedFootprint(other.partId, other.rotation);
      const overlapX = cand.x < other.x + of.w && cand.x + cf.w > other.x;
      const overlapZ = cand.z < other.z + of.d && cand.z + cf.d > other.z;
      const overlapY = cand.y < other.y + of.h && cand.y + cf.h > other.y;
      if (overlapX && overlapZ && overlapY) {
        return true;
      }
    }
    return false;
  }

  private updateGhostAt(x: number, y: number, z: number): void {
    const candidate: BuilderPlacementCandidate = {
      partId: this.activePartId,
      colorId: this.activeColorId,
      x,
      y,
      z,
      rotation: this.activeRotation,
    };

    const collides = this.hasCollision(candidate);
    const valid = !collides && this.canPlaceCurrentPart;

    this.currentCandidate = candidate;
    this.currentCandidateValid = valid;

    while (this.ghostGroup.children.length > 0) {
      this.ghostGroup.remove(this.ghostGroup.children[0]);
    }

    const ghostMesh = this.createBrickMeshGroup(
      candidate.partId,
      candidate.colorId,
      candidate.rotation,
      null,
      true,
      !valid
    );
    const { w, d } = getRotatedFootprint(candidate.partId, candidate.rotation);
    ghostMesh.position.set(
      (candidate.x + w / 2) * STUD_UNIT,
      candidate.y * PLATE_HEIGHT,
      (candidate.z + d / 2) * STUD_UNIT
    );
    this.ghostGroup.add(ghostMesh);
  }

  private setHoveredBrick(brickId: string | null): void {
    if (this.hoveredBrickId === brickId) return;

    if (this.hoveredBrickId) {
      const prev = this.brickMeshes.get(this.hoveredBrickId);
      if (prev) prev.scale.set(1, 1, 1);
    }

    this.hoveredBrickId = brickId;
    if (brickId && this.activeTool !== 'place') {
      const curr = this.brickMeshes.get(brickId);
      if (curr) curr.scale.set(1.03, 1.03, 1.03);
    }
  }

  private bindBuilderEvents(): void {
    const dom = this.renderer.domElement;

    const onPointerMove = (e: PointerEvent) => {
      if (this.disposed) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);

      const targets: THREE.Object3D[] = [...this.bricksGroup.children];
      if (this.baseplateHitMesh) targets.push(this.baseplateHitMesh);

      const hits = this.raycaster.intersectObjects(targets, true);
      if (hits.length === 0) {
        this.clearGhost();
        this.setHoveredBrick(null);
        return;
      }

      const hit = hits[0];
      const hitBrickId = hit.object.userData?.brickId as string | undefined;

      if (this.activeTool !== 'place') {
        this.clearGhost();
        this.setHoveredBrick(hitBrickId ?? null);
        dom.style.cursor = hitBrickId ? 'pointer' : 'grab';
        return;
      }

      this.setHoveredBrick(null);
      dom.style.cursor = 'crosshair';

      const normal = hit.face
        ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
        : new THREE.Vector3(0, 1, 0);

      const { w, d } = getRotatedFootprint(this.activePartId, this.activeRotation);

      // Nudge slightly along surface normal to determine target grid cell
      const p = hit.point.clone().addScaledVector(normal, 0.08);
      const gridX = Math.floor(p.x / STUD_UNIT - w / 2 + 0.5);
      const gridZ = Math.floor(p.z / STUD_UNIT - d / 2 + 0.5);

      let gridY = 0;
      if (hitBrickId) {
        const hitBrick = this.bricksData.find((b) => b.id === hitBrickId);
        if (hitBrick) {
          const hf = getRotatedFootprint(hitBrick.partId, hitBrick.rotation);
          if (normal.y > 0.5) {
            gridY = hitBrick.y + hf.h;
          } else {
            gridY = hitBrick.y;
          }
        }
      } else {
        gridY = 0;
      }

      this.updateGhostAt(gridX, Math.max(0, gridY), gridZ);
    };

    const onPointerDown = (e: PointerEvent) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button !== 0) return; // Left click only
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Was an orbit drag, not a click

      if (this.activeTool === 'place') {
        if (this.currentCandidate && this.currentCandidateValid) {
          this.callbacks.onPlaceBrick?.({ ...this.currentCandidate });
        }
      } else if (this.hoveredBrickId) {
        if (this.activeTool === 'delete') {
          this.callbacks.onDeleteBrick?.(this.hoveredBrickId);
        } else if (this.activeTool === 'paint') {
          this.callbacks.onPaintBrick?.(this.hoveredBrickId);
        } else if (this.activeTool === 'eyedropper') {
          const found = this.bricksData.find((b) => b.id === this.hoveredBrickId);
          if (found) this.callbacks.onEyedropBrick?.(found);
        }
      }
    };

    const onPointerLeave = () => {
      this.clearGhost();
      this.setHoveredBrick(null);
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointerleave', onPointerLeave);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width === 0 || height === 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.needsRender = true;
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const updated = this.controls.update();
    if (this.mode === 'builder' || this.isAutoRotating || updated || this.needsRender) {
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.sharedStudGeo.dispose();
    this.materialCache.forEach((m) => m.dispose());
    this.renderer.dispose();
  }
}
