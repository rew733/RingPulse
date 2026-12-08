import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import type {
  ArenaTheme,
  BoxerSkin,
  CameraPreset,
  DoubleEndTension,
  MittColorTone,
  MoveId,
  SparringRange,
  SparringVisualAction,
  Stance,
  StickAttackType,
  TacticsSignalType,
  TimingRopeSpeed,
  TrainingMode,
} from '../types/boxing';
import { BRAND_ASSETS } from '../data/boxingData';
import { BoxerRig } from './BoxerRig';
import {
  BoxingRingStage,
  CobraBag3D,
  DoubleEndBag3D,
  FocusMitts3D,
  HeavyBag3D,
  SlipBag3D,
  SparringSticks3D,
  SpeedBag3D,
  TimingRope3D,
} from './TrainingProps';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 1.56, 3.15], target: [0, 1.24, 0] },
  corner: { pos: [2.25, 1.65, 2.35], target: [0, 1.18, 0] },
  pov: { pos: [0, 1.52, 2.42], target: [0, 1.44, 0.78] },
  side: { pos: [-2.65, 1.48, 0.85], target: [0, 1.2, 0.2] },
  sparring_pov: { pos: [0, 1.54, 1.58], target: [0, 1.44, 0.0] },
};

const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export interface SceneCallbacks {
  onInteractiveHit?: (
    tag:
      | 'mitt_left'
      | 'mitt_right'
      | 'heavy_bag'
      | 'cobra_bag'
      | 'double_end_bag'
      | 'speed_bag'
      | 'slip_bag'
  ) => void;
}

export class BoxingSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();

  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private frameId = 0;
  private disposed = false;
  private renderPaused = false;

  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private envTexture: THREE.Texture;
  private baseRimColor = 0xdc2626;

  private ringStage: BoxingRingStage;
  private boxer: BoxerRig;
  private focusMitts: FocusMitts3D;
  private heavyBag: HeavyBag3D;
  private cobraBag: CobraBag3D;
  private doubleEndBag: DoubleEndBag3D;
  private speedBag: SpeedBag3D;
  private slipBag: SlipBag3D;
  private sparringSticks: SparringSticks3D;
  private timingRope: TimingRope3D;

  private customModel: THREE.Group | null = null;
  private customMixer: THREE.AnimationMixer | null = null;
  private customTorqueImpulse = 0;
  private customTorqueDir = 1;
  private isPovPropMode = false;

  private transitioningCamera = false;
  private callbacks: SceneCallbacks;

  constructor(container: HTMLElement, callbacks: SceneCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.isMobileDevice = typeof window !== 'undefined' && window.innerWidth < 768;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const useShadows = !this.isSoftwareGl && !this.isMobileDevice;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.isMobileDevice ? 1.35 : 1.75)
    );
    this.renderer.shadowMap.enabled = useShadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 800, container.clientHeight || 520);

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x070a0f, 0.085);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    const aspect = (container.clientWidth || 800) / Math.max(1, container.clientHeight || 520);
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 40);
    this.camera.position.set(...CAMERA_PRESETS.front.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMERA_PRESETS.front.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.25;
    this.controls.maxDistance = 5.2;
    this.controls.minPolarAngle = 0.45;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.addEventListener('start', () => {
      this.transitioningCamera = false;
    });

    this.hemiLight = new THREE.HemisphereLight(0x94a3b8, 0x18181b, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3e0, 2.35);
    this.keyLight.position.set(2.4, 5.2, 3.2);
    this.keyLight.castShadow = useShadows;
    if (useShadows) {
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
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(this.baseRimColor, 1.35);
    this.rimLight.position.set(-2.6, 2.8, -2.5);
    this.scene.add(this.rimLight);

    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.ringStage = new BoxingRingStage(maxAniso);
    this.scene.add(this.ringStage.group);

    this.boxer = new BoxerRig();
    this.scene.add(this.boxer.root);

    this.focusMitts = new FocusMitts3D(maxAniso);
    this.scene.add(this.focusMitts.group);

    this.heavyBag = new HeavyBag3D(maxAniso);
    this.scene.add(this.heavyBag.group);

    this.cobraBag = new CobraBag3D();
    this.scene.add(this.cobraBag.group);

    this.doubleEndBag = new DoubleEndBag3D();
    this.scene.add(this.doubleEndBag.group);

    this.speedBag = new SpeedBag3D();
    this.scene.add(this.speedBag.group);

    this.slipBag = new SlipBag3D();
    this.scene.add(this.slipBag.group);

    this.sparringSticks = new SparringSticks3D();
    this.scene.add(this.sparringSticks.group);

    this.timingRope = new TimingRope3D();
    this.scene.add(this.timingRope.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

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
    if (this.cobraBag.group.visible) targets.push(this.cobraBag.group);
    if (this.doubleEndBag.group.visible) targets.push(this.doubleEndBag.group);
    if (this.speedBag.group.visible) targets.push(this.speedBag.group);
    if (this.slipBag.group.visible) targets.push(this.slipBag.group);
    if (targets.length === 0) return;

    const hits = _raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      const tag = hit.object.userData?.interactiveTag as
        | 'mitt_left'
        | 'mitt_right'
        | 'heavy_bag'
        | 'cobra_bag'
        | 'double_end_bag'
        | 'speed_bag'
        | 'slip_bag'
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
    this.baseRimColor = cfg.rimColor;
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

  public setMirrorView(mirrored: boolean) {
    this.renderer.domElement.style.transform = mirrored ? 'scaleX(-1)' : '';
  }

  /** Pauses WebGL loop cleanly when hidden, Audio-Only, or Video Fighter is active (zero lag!) */
  public setExternalPause(paused: boolean) {
    if (this.renderPaused === paused) return;
    this.renderPaused = paused;
    if (paused) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
    } else if (!this.disposed) {
      this.clock.getDelta();
      this.startLoop();
    }
  }

  public setAudioOnlyMode(paused: boolean) {
    this.setExternalPause(paused);
  }

  public setSparringVisualState(state: 'idle' | 'telegraph' | 'counter' | 'hit') {
    if (state === 'telegraph') {
      this.rimLight.color.setHex(0xef4444);
      this.rimLight.intensity = 2.4;
    } else if (state === 'counter') {
      this.rimLight.color.setHex(0x10b981);
      this.rimLight.intensity = 2.2;
    } else if (state === 'hit') {
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 2.6;
    } else {
      this.rimLight.color.setHex(this.baseRimColor);
      this.rimLight.intensity = 1.35;
    }
  }

  public setSparringAction(action: SparringVisualAction) {
    this.boxer.setSparringVisualAction(action);
    if (action === 'telegraph_left' || action === 'telegraph_right') {
      this.rimLight.color.setHex(0xef4444);
      this.rimLight.intensity = 2.45;
    } else if (action === 'feint') {
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 2.0;
    } else if (action === 'counter_open') {
      this.rimLight.color.setHex(0x10b981);
      this.rimLight.intensity = 2.3;
    } else if (action === 'stunned' || action === 'hit_react') {
      this.rimLight.color.setHex(0xf59e0b);
      this.rimLight.intensity = 2.75;
    } else if (action === 'block' || action === 'shell_guard') {
      this.rimLight.color.setHex(0x60a5fa);
      this.rimLight.intensity = 1.9;
    } else if (
      action === 'slip_left' ||
      action === 'slip_right' ||
      action === 'roll_left' ||
      action === 'step_back' ||
      action === 'pivot_left' ||
      action === 'pivot_right' ||
      action === 'circle_left' ||
      action === 'circle_right'
    ) {
      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.7;
    } else {
      this.rimLight.color.setHex(this.baseRimColor);
      this.rimLight.intensity = 1.35;
    }
  }

  public setSparringRangeDepth(zOffset: number) {
    this.boxer.setSparringRangeDepth(zOffset);
  }

  public setTacticalRangeZone(range: SparringRange | null) {
    this.ringStage.setActiveRange(range);
  }

  public setCameraPreset(preset: CameraPreset) {
    const cfg = CAMERA_PRESETS[preset];
    _camGoalPos.set(...cfg.pos);
    _camGoalTarget.set(...cfg.target);
    this.transitioningCamera = true;
  }

  public setTrainingMode(mode: TrainingMode, preferredPreset: CameraPreset = 'front') {
    const showMitts = mode === 'mitts' || mode === 'counter' || mode === 'tactics';
    const showBag = mode === 'heavybag' || mode === 'timingrope';
    const showCobra = mode === 'cobra';
    const showDoubleEnd = mode === 'doubleend';
    const showSpeedBag = mode === 'speedbag';
    const showSlipBag = mode === 'slipbag';
    const showSticks = mode === 'sticks' || mode === 'counter' || mode === 'timingrope';
    const showTimingRope = mode === 'timingrope';

    // CRITICAL: In all interactive POV modes, the USER is the boxer — hide the 3D boxer completely!
    this.isPovPropMode =
      showMitts ||
      showBag ||
      showCobra ||
      showDoubleEnd ||
      showSpeedBag ||
      showSlipBag ||
      showSticks ||
      showTimingRope ||
      mode === 'reaction' ||
      mode === 'conditioning';

    this.focusMitts.group.visible = showMitts;
    this.heavyBag.group.visible = showBag;
    this.cobraBag.group.visible = showCobra;
    this.doubleEndBag.group.visible = showDoubleEnd;
    this.speedBag.group.visible = showSpeedBag;
    this.slipBag.group.visible = showSlipBag;
    this.sparringSticks.group.visible = showSticks;
    this.timingRope.group.visible = showTimingRope;

    const isSparring = mode === 'sparring' || mode === 'fightiq';
    this.boxer.setSparringMode(isSparring);
    if (!isSparring) {
      this.setSparringVisualState('idle');
    }

    if (this.isPovPropMode) {
      this.boxer.root.visible = false;
      this.ringStage.setActiveRange(null);
      if (this.customModel) this.customModel.visible = false;
      this.setCameraPreset('pov');
    } else {
      this.boxer.root.visible = !this.customModel;
      this.boxer.root.position.set(0, 0, 0);
      if (this.customModel) {
        this.customModel.visible = true;
        this.customModel.position.z = 0;
      }
      this.setCameraPreset(isSparring ? 'sparring_pov' : preferredPreset);
    }
  }

  public triggerMove(move: MoveId) {
    this.boxer.triggerMove(move);
    if (this.customModel && move !== 'idle') {
      this.customTorqueImpulse = 1.0;
      this.customTorqueDir =
        move === 'jab' || move === 'lead_hook' || move === 'slip_left' || move === 'pivot_left'
          ? 1
          : -1;
    }
  }

  public setMittPrompt(
    move: Exclude<MoveId, 'idle'>,
    label: string,
    side: 'left' | 'right',
    tone: MittColorTone = 'default'
  ) {
    this.focusMitts.setTargetPrompt(move, label, side, tone);
  }

  public setTacticsSignal(signal: TacticsSignalType) {
    this.focusMitts.setTacticsSignal(signal);
  }

  public triggerMittHit(side?: 'left' | 'right') {
    this.focusMitts.triggerHit(side);
  }

  public resetMittsToGuard() {
    this.focusMitts.restGuard();
  }

  public setHeavyBagPhaseColor(hex: number) {
    this.heavyBag.setPhaseColor(hex);
  }

  public strikeHeavyBag(power = 1.0, lateral = 0) {
    this.heavyBag.strike(power, lateral);
  }

  public strikeCobraBag(power = 1.0, lateral = 0) {
    this.cobraBag.strike(power, lateral);
  }

  public setCobraReboundWarning(active: boolean) {
    this.cobraBag.setReboundWarning(active);
  }

  public strikeDoubleEndBag(power = 1.0, lateralX = 0, verticalY = 0) {
    this.doubleEndBag.strike(power, lateralX, verticalY);
  }

  public setDoubleEndTension(tension: DoubleEndTension) {
    this.doubleEndBag.setTension(tension);
  }

  public setDoubleEndReboundCue(active: boolean) {
    this.doubleEndBag.setReboundCue(active);
  }

  public isDoubleEndSweetSpot(): boolean {
    return this.doubleEndBag.isInSweetSpot();
  }

  public strikeSpeedBag(side: 'left' | 'right' = 'right', power = 1.0) {
    this.speedBag.strike(side, power);
  }

  public strikeSlipBag(power = 1.0, lateralDir = 0) {
    this.slipBag.strike(power, lateralDir);
  }

  public getSlipBagSide(): 'left' | 'right' | 'center' {
    return this.slipBag.getSwingSide();
  }

  public setStickAttack(type: StickAttackType | null, progress: number) {
    this.sparringSticks.setAttack(type, progress);
  }

  public setTimingRopeSpeed(speed: TimingRopeSpeed) {
    this.timingRope.setSpeed(speed);
  }

  public resetTimingRope() {
    this.timingRope.reset();
  }

  public isTimingRopeBlocked(): boolean {
    return this.timingRope.isFrontBlocked();
  }

  public getTimingRopeState(): 'open' | 'blocked' | 'broken' {
    return this.timingRope.getWindowState();
  }

  public triggerTimingRopeBreak() {
    this.timingRope.triggerBreak();
  }

  public triggerTimingRopeClean() {
    this.timingRope.triggerCleanPass();
  }

  public async loadCustomModel(file: File): Promise<string> {
    const url = URL.createObjectURL(file);
    const lowerName = file.name.toLowerCase();
    const isFbx = lowerName.endsWith('.fbx');

    try {
      let model: THREE.Group;
      let animations: THREE.AnimationClip[] = [];

      if (isFbx) {
        const fbxLoader = new FBXLoader();
        const fbxObj = await fbxLoader.loadAsync(url);
        model = fbxObj;
        animations = fbxObj.animations || [];
      } else {
        const gltfLoader = new GLTFLoader();
        const gltf = await gltfLoader.loadAsync(url);
        model = gltf.scene;
        animations = gltf.animations || [];
      }

      this.clearCustomModel();

      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = size.y > 0.01 ? 1.82 / size.y : 1;
      model.scale.setScalar(scale);

      const boxScaled = new THREE.Box3().setFromObject(model);
      const center = new THREE.Vector3();
      boxScaled.getCenter(center);
      model.position.x -= center.x;
      model.position.z = -center.z;
      model.position.y -= boxScaled.min.y;

      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = !this.isSoftwareGl && !this.isMobileDevice;
          mesh.receiveShadow = true;
        }
      });

      this.customModel = model;
      this.customModel.visible = !this.isPovPropMode;
      this.scene.add(model);
      this.boxer.root.visible = false;

      if (animations.length > 0) {
        this.customMixer = new THREE.AnimationMixer(model);
        const action = this.customMixer.clipAction(animations[0]);
        action.play();
      }
      return file.name;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public clearCustomModel() {
    if (this.customModel) {
      this.scene.remove(this.customModel);
      this.customModel = null;
    }
    if (this.customMixer) {
      this.customMixer.stopAllAction();
      this.customMixer = null;
    }
    this.boxer.root.visible = !this.isPovPropMode;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.renderPaused) return;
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
      if (this.disposed || this.renderPaused) return;
      const delta = this.clock.getDelta();
      const elapsed = this.clock.elapsedTime;
      const dt = Math.min(delta, 0.05);

      if (this.transitioningCamera) {
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, 8, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, 8, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, 8, dt);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camGoalTarget.x, 8, dt);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camGoalTarget.y, 8, dt);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camGoalTarget.z, 8, dt);

        if (
          this.camera.position.distanceTo(_camGoalPos) < 0.015 &&
          this.controls.target.distanceTo(_camGoalTarget) < 0.015
        ) {
          this.transitioningCamera = false;
        }
      }

      this.controls.update();
      this.ringStage.update(delta);
      if (this.boxer.root.visible) {
        this.boxer.update(delta, elapsed);
      }
      this.focusMitts.update(delta, elapsed);
      this.heavyBag.update(delta);
      this.cobraBag.update(delta, elapsed);
      this.doubleEndBag.update(delta, elapsed);
      this.speedBag.update(delta, elapsed);
      this.slipBag.update(delta, elapsed);
      this.sparringSticks.update(delta, elapsed);
      this.timingRope.update(delta, elapsed);

      if (this.customModel && this.customModel.visible) {
        this.customMixer?.update(delta);
        this.customTorqueImpulse = THREE.MathUtils.damp(this.customTorqueImpulse, 0, 8, dt);
        this.customModel.rotation.y = this.customTorqueImpulse * 0.32 * this.customTorqueDir;
        this.customModel.position.z = this.customTorqueImpulse * 0.14;
      }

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
    this.renderPaused = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    window.removeEventListener('resize', this.handleResize);

    this.clearCustomModel();
    this.boxer.dispose();
    this.ringStage.dispose();
    this.focusMitts.dispose();
    this.heavyBag.dispose();
    this.cobraBag.dispose();
    this.doubleEndBag.dispose();
    this.speedBag.dispose();
    this.slipBag.dispose();
    this.sparringSticks.dispose();
    this.timingRope.dispose();
    this.envTexture.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
