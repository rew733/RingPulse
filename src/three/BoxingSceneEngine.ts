import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type {
  ArenaTheme,
  BoxerSkin,
  CameraPreset,
  MoveId,
  Stance,
  StickAttackType,
  TrainingMode,
} from '../types/boxing';
import { BRAND_ASSETS } from '../data/boxingData';
import { BoxerRig } from './BoxerRig';
import { BoxingRingStage, FocusMitts3D, HeavyBag3D, SparringSticks3D } from './TrainingProps';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 1.56, 3.15], target: [0, 1.24, 0] },
  corner: { pos: [2.25, 1.65, 2.35], target: [0, 1.18, 0] },
  pov: { pos: [0, 1.54, 2.38], target: [0, 1.38, 0.7] },
  side: { pos: [-2.65, 1.48, 0.85], target: [0, 1.2, 0.2] },
};

// Reusable module-scope math objects (zero GC in render loop)
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export interface SceneCallbacks {
  onInteractiveHit?: (tag: 'mitt_left' | 'mitt_right' | 'heavy_bag') => void;
}

export class BoxingSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // Lighting rig
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private envTexture: THREE.Texture;

  // 3D Actors & Props
  private ringStage: BoxingRingStage;
  private boxer: BoxerRig;
  private focusMitts: FocusMitts3D;
  private heavyBag: HeavyBag3D;
  private sparringSticks: SparringSticks3D;

  // Optional custom uploaded GLB model
  private customModel: THREE.Group | null = null;
  private customMixer: THREE.AnimationMixer | null = null;

  // Camera damping transition
  private transitioningCamera = false;
  private callbacks: SceneCallbacks;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    // 1. Detect software WebGL cleanly via renderer probe
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer with ACESFilmic + SRGB + transparent backdrop blend
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);

    container.appendChild(this.renderer.domElement);

    // 3. Scene + Studio PMREM RoomEnvironment (mandatory PBR reflections!)
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070a0f, 0.085);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    // 4. Camera + OrbitControls
    const aspect = (container.clientWidth || 800) / Math.max(1, container.clientHeight || 520);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 40);
    this.camera.position.set(...CAMERA_PRESETS.front.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.front.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.85;
    this.controls.maxDistance = 5.4;
    this.controls.minPolarAngle = 0.45;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.addEventListener('start', () => {
      // Cancel scripted transition immediately when user orbits manually
      this.transitioningCamera = false;
    });

    // 5. Three-Point Championship Lighting Rig (Warm Key, Cool Hemi Fill, Crimson/Gold Rim)
    this.hemiLight = new THREE.HemisphereLight(0x94a3b8, 0x18181b, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3e0, 2.35);
    this.keyLight.position.set(2.4, 5.2, 3.2);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 14;
    const d = 3.6;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdc2626, 1.35);
    this.rimLight.position.set(-2.6, 2.8, -2.5);
    this.scene.add(this.rimLight);

    // 6. Build 3D Ring, Articulated Boxer, and 3D Props
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.ringStage = new BoxingRingStage(maxAniso);
    this.scene.add(this.ringStage.group);

    this.boxer = new BoxerRig();
    this.scene.add(this.boxer.root);

    this.focusMitts = new FocusMitts3D(maxAniso);
    this.scene.add(this.focusMitts.group);

    this.heavyBag = new HeavyBag3D(maxAniso);
    this.scene.add(this.heavyBag.group);

    this.sparringSticks = new SparringSticks3D();
    this.scene.add(this.sparringSticks.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Attach pointer interaction for directly tapping 3D mitts / heavy bag
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);

    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handlePointerDown = (e: PointerEvent) => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    _raycaster.setFromCamera(_pointerNdc, this.camera);
    const targets: THREE.Object3D[] = [];
    if (this.focusMitts.group.visible) targets.push(this.focusMitts.group);
    if (this.heavyBag.group.visible) targets.push(this.heavyBag.group);
    if (targets.length === 0) return;

    const hits = _raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      const tag = hit.object.userData?.interactiveTag as
        | 'mitt_left'
        | 'mitt_right'
        | 'heavy_bag'
        | undefined;
      if (tag) {
        this.callbacks.onInteractiveHit?.(tag);
        break;
      }
    }
  };

  public handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 520;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setArenaTheme(theme: ArenaTheme) {
    const cfg = BRAND_ASSETS.arenas[theme];
    if (!cfg) return;
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, 0.082);
    this.keyLight.color.setHex(cfg.keyColor);
    this.rimLight.color.setHex(cfg.rimColor);
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
  }

  public setStance(stance: Stance) {
    this.boxer.setStance(stance);
  }

  public setSkin(skin: BoxerSkin) {
    this.boxer.setSkin(skin);
  }

  public setSpeed(speed: number) {
    this.boxer.setSpeed(speed);
  }

  public setCameraPreset(preset: CameraPreset) {
    const cfg = CAMERA_PRESETS[preset];
    _camGoalPos.set(...cfg.pos);
    _camGoalTarget.set(...cfg.target);
    this.transitioningCamera = true;
  }

  public setTrainingMode(mode: TrainingMode) {
    const showMitts = mode === 'mitts' || mode === 'counter';
    const showBag = mode === 'heavybag';
    const showSticks = mode === 'sticks' || mode === 'counter';

    this.focusMitts.group.visible = showMitts;
    this.heavyBag.group.visible = showBag;
    this.sparringSticks.group.visible = showSticks;

    // Position boxer naturally depending on prop presence
    if (showBag) {
      this.boxer.root.visible = !this.customModel;
      this.boxer.root.position.set(0, 0, -0.35);
      if (this.customModel) this.customModel.position.set(0, 0, -0.35);
    } else if (showMitts || showSticks) {
      // Keep boxer as subtle coach silhouette behind mitts/sticks
      this.boxer.root.visible = !this.customModel;
      this.boxer.root.position.set(0, 0, -0.15);
      if (this.customModel) this.customModel.position.set(0, 0, -0.15);
    } else {
      this.boxer.root.visible = !this.customModel;
      this.boxer.root.position.set(0, 0, 0);
      if (this.customModel) this.customModel.position.set(0, 0, 0);
    }
  }

  public triggerMove(move: MoveId) {
    this.boxer.triggerMove(move);
  }

  public setMittPrompt(move: Exclude<MoveId, 'idle'>, label: string, side: 'left' | 'right') {
    this.focusMitts.setTargetPrompt(move, label, side);
  }

  public triggerMittHit(side?: 'left' | 'right') {
    this.focusMitts.triggerHit(side);
  }

  public strikeHeavyBag(power = 1.0, lateral = 0) {
    this.heavyBag.strike(power, lateral);
  }

  public setStickAttack(type: StickAttackType | null, progress: number) {
    this.sparringSticks.setAttack(type, progress);
  }

  /** Optional custom GLB fighter loader */
  public async loadCustomGlb(file: File): Promise<string> {
    const url = URL.createObjectURL(file);
    const loader = new GLTFLoader();
    try {
      const gltf = await loader.loadAsync(url);
      this.clearCustomGlb();

      const model = gltf.scene;
      // Auto-scale to 1.82m athletic fighter height & ground feet to y=0
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.y > 0.01 ? 1.82 / size.y : 1;
      model.scale.setScalar(scale);

      const boxScaled = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      boxScaled.getCenter(center);
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= boxScaled.min.y;

      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          obj.castShadow = !this.isSoftwareGl;
          obj.receiveShadow = true;
        }
      });

      this.customModel = model;
      this.scene.add(model);
      this.boxer.root.visible = false;

      if (gltf.animations.length > 0) {
        this.customMixer = new THREE.AnimationMixer(model);
        const action = this.customMixer.clipAction(gltf.animations[0]);
        action.play();
      }
      return file.name;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public clearCustomGlb() {
    if (this.customModel) {
      this.scene.remove(this.customModel);
      this.customModel = null;
    }
    if (this.customMixer) {
      this.customMixer.stopAllAction();
      this.customMixer = null;
    }
    this.boxer.root.visible = true;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const delta = this.clock.getDelta();
      const elapsed = this.clock.elapsedTime;

      // Smooth damped camera preset transitions
      if (this.transitioningCamera) {
        const dt = Math.min(delta, 0.05);
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 7, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 7, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 7, dt);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, 7, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, 7, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, 7, dt);

        if (
          this.camera.position.distanceTo(_camGoalPos) < 0.015 &&
          this.controls.target.distanceTo(_camGoalTarget) < 0.015
        ) {
          this.transitioningCamera = false;
        }
      }

      this.controls.update();
      this.boxer.update(delta, elapsed);
      this.focusMitts.update(delta, elapsed);
      this.heavyBag.update(delta);
      this.sparringSticks.update(delta, elapsed);
      this.customMixer?.update(delta);

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('resize', this.handleResize);

    this.clearCustomGlb();
    this.boxer.dispose();
    this.ringStage.dispose();
    this.focusMitts.dispose();
    this.heavyBag.dispose();
    this.sparringSticks.dispose();
    this.envTexture.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
