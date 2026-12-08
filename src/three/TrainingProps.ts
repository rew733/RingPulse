import * as THREE from 'three';
import type {
  DoubleEndTension,
  MittColorTone,
  MoveId,
  SparringRange,
  StickAttackType,
  TacticsSignalType,
  TimingRopeSpeed,
} from '../types/boxing';
import {
  createContactShadowTexture,
  createFocusMittTexture,
  createHeavyBagTexture,
  createRingCanvasTexture,
} from './proceduralTextures';

/** Grounded 3D Championship Ring floor, corner posts, tensioned ropes, and tactical range floor zones */
export class BoxingRingStage {
  public readonly group = new THREE.Group();
  private readonly rangeZonesGroup = new THREE.Group();
  private readonly rangeFillMats: Record<SparringRange, THREE.MeshBasicMaterial>;
  private readonly rangeBorderMats: Record<SparringRange, THREE.MeshBasicMaterial>;
  private activeRange: SparringRange | null = null;

  constructor(maxAnisotropy: number) {
    const canvasTex = createRingCanvasTexture(maxAnisotropy);
    const floorGeo = new THREE.PlaneGeometry(7.2, 7.2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: canvasTex,
      roughness: 0.86,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    this.group.add(floor);

    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(7.35, 0.35, 7.35),
      new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.78, metalness: 0.1 })
    );
    skirt.position.y = -0.18;
    this.group.add(skirt);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
    const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    this.group.add(contactShadow);

    const postMat = new THREE.MeshStandardMaterial({
      color: 0x272a33,
      roughness: 0.32,
      metalness: 0.78,
    });
    const redPadMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      roughness: 0.45,
      metalness: 0.08,
    });
    const slatePadMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.08,
    });

    const corners: [number, number, boolean][] = [
      [-3.25, -3.25, true],
      [3.25, -3.25, false],
      [-3.25, 3.25, false],
      [3.25, 3.25, true],
    ];

    corners.forEach(([x, z, isCrimson]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.55, 14), postMat);
      post.position.set(x, 0.775, z);
      this.group.add(post);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, 1.25, 14),
        isCrimson ? redPadMat : slatePadMat
      );
      pad.position.set(x, 0.8, z);
      this.group.add(pad);
    });

    const ropeHeights = [0.46, 0.88, 1.3];
    const ropeColors = [0xdc2626, 0xe2e8f0, 0xdc2626];
    ropeHeights.forEach((y, idx) => {
      const ropeMat = new THREE.MeshStandardMaterial({
        color: ropeColors[idx],
        roughness: 0.55,
        metalness: 0.1,
      });

      const backRope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.5, 8), ropeMat);
      backRope.rotation.z = Math.PI / 2;
      backRope.position.set(0, y, -3.25);
      this.group.add(backRope);

      const leftRope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.5, 8), ropeMat);
      leftRope.rotation.x = Math.PI / 2;
      leftRope.position.set(-3.25, y, 0);
      this.group.add(leftRope);

      const rightRope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.5, 8), ropeMat);
      rightRope.rotation.x = Math.PI / 2;
      rightRope.position.set(3.25, y, 0);
      this.group.add(rightRope);
    });

    // 3D Tactical Floor Range Zones centered on viewer's POV stance (z = 1.58)
    // Arcs sweep across -Z (toward opponent): theta around Math.PI / 2 in local RingGeometry rotated -PI/2 around X
    this.rangeZonesGroup.position.set(0, 0.028, 1.58);
    this.rangeZonesGroup.visible = false;

    const makeZoneMat = (hex: number, initialOpacity: number) =>
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: initialOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

    this.rangeFillMats = {
      close: makeZoneMat(0xef4444, 0.06),
      mid: makeZoneMat(0xf59e0b, 0.06),
      long: makeZoneMat(0x38bdf8, 0.06),
    };
    this.rangeBorderMats = {
      close: makeZoneMat(0xf87171, 0.2),
      mid: makeZoneMat(0xfbbf24, 0.2),
      long: makeZoneMat(0x7dd3fc, 0.2),
    };

    const arcStart = Math.PI * 0.24;
    const arcLen = Math.PI * 0.52;
    const zoneSpecs: { id: SparringRange; inner: number; outer: number }[] = [
      { id: 'close', inner: 0.94, outer: 1.28 },
      { id: 'mid', inner: 1.32, outer: 1.68 },
      { id: 'long', inner: 1.72, outer: 2.14 },
    ];

    zoneSpecs.forEach(({ id, inner, outer }) => {
      const fillGeo = new THREE.RingGeometry(inner, outer, 44, 1, arcStart, arcLen);
      const fillMesh = new THREE.Mesh(fillGeo, this.rangeFillMats[id]);
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.renderOrder = 2;
      this.rangeZonesGroup.add(fillMesh);

      const borderGeo = new THREE.RingGeometry(outer - 0.028, outer, 44, 1, arcStart, arcLen);
      const borderMesh = new THREE.Mesh(borderGeo, this.rangeBorderMats[id]);
      borderMesh.rotation.x = -Math.PI / 2;
      borderMesh.position.y = 0.002;
      borderMesh.renderOrder = 3;
      this.rangeZonesGroup.add(borderMesh);
    });

    this.group.add(this.rangeZonesGroup);
  }

  public setActiveRange(range: SparringRange | null) {
    this.activeRange = range;
    this.rangeZonesGroup.visible = range !== null;
  }

  public update(delta: number) {
    if (!this.rangeZonesGroup.visible) return;
    const dt = Math.min(delta, 0.05);
    const ranges: SparringRange[] = ['close', 'mid', 'long'];
    for (const r of ranges) {
      const isSelected = this.activeRange === r;
      const targetFill = isSelected ? 0.3 : 0.055;
      const targetBorder = isSelected ? 0.85 : 0.18;
      this.rangeFillMats[r].opacity = THREE.MathUtils.damp(
        this.rangeFillMats[r].opacity,
        targetFill,
        8,
        dt
      );
      this.rangeBorderMats[r].opacity = THREE.MathUtils.damp(
        this.rangeBorderMats[r].opacity,
        targetBorder,
        8,
        dt
      );
    }
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/** True POV 3D Coach Focus Mitts with numbered targets, realistic punch angles, and Tactics Feint tones */
export class FocusMitts3D {
  public readonly group = new THREE.Group();
  public readonly leftMitt = new THREE.Group();
  public readonly rightMitt = new THREE.Group();

  private leftFaceMat: THREE.MeshStandardMaterial;
  private rightFaceMat: THREE.MeshStandardMaterial;
  private leftRingMat: THREE.MeshBasicMaterial;
  private rightRingMat: THREE.MeshBasicMaterial;
  private maxAnisotropy: number;

  // Real boxing pad work (facing coach): coach's left mitt (catches boxer's left / Mitt 1) is on viewer's right (+X),
  // and coach's right mitt (catches boxer's right / Mitt 2) is on viewer's left (-X).
  private leftTargetPos = new THREE.Vector3(0.34, 1.48, 1.02);
  private rightTargetPos = new THREE.Vector3(-0.34, 1.48, 1.02);
  private leftTargetRot = new THREE.Euler(0, -0.14, 0);
  private rightTargetRot = new THREE.Euler(0, 0.14, 0);

  private leftRecoil = 0;
  private rightRecoil = 0;
  private hitFlashTimer = 0;
  private activeSide: 'left' | 'right' | 'both' | 'none' = 'left';
  private activeLabel = '1';
  private activeTone: MittColorTone = 'default';

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.leftFaceMat = new THREE.MeshStandardMaterial({
      map: createFocusMittTexture('1', true, false, maxAnisotropy, 'default'),
      roughness: 0.42,
      metalness: 0.05,
    });
    this.rightFaceMat = new THREE.MeshStandardMaterial({
      map: createFocusMittTexture('2', false, false, maxAnisotropy, 'default'),
      roughness: 0.42,
      metalness: 0.05,
    });

    this.leftRingMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.rightRingMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
    });

    this.buildMitt(this.leftMitt, this.leftFaceMat, this.leftRingMat, 'mitt_left');
    this.buildMitt(this.rightMitt, this.rightFaceMat, this.rightRingMat, 'mitt_right');

    this.leftMitt.position.copy(this.leftTargetPos);
    this.rightMitt.position.copy(this.rightTargetPos);
    this.group.add(this.leftMitt, this.rightMitt);
    this.group.visible = false;
  }

  private buildMitt(
    container: THREE.Group,
    faceMat: THREE.MeshStandardMaterial,
    ringMat: THREE.MeshBasicMaterial,
    hitTag: string
  ) {
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a1c22,
      roughness: 0.36,
      metalness: 0.08,
      clearcoat: 0.35,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.35,
      metalness: 0.12,
    });

    const bodyGeo = new THREE.CylinderGeometry(0.185, 0.15, 0.105, 22);
    bodyGeo.rotateX(Math.PI / 2);
    bodyGeo.scale(0.92, 1.2, 1.0);
    const body = new THREE.Mesh(bodyGeo, shellMat);
    body.userData.interactiveTag = hitTag;
    container.add(body);

    const rimGeo = new THREE.TorusGeometry(0.175, 0.024, 10, 26);
    rimGeo.scale(0.92, 1.18, 1.0);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.z = 0.04;
    container.add(rim);

    const faceGeo = new THREE.CircleGeometry(0.168, 26);
    faceGeo.scale(0.92, 1.16, 1.0);
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.z = 0.056;
    face.userData.interactiveTag = hitTag;
    container.add(face);

    const ringGeo = new THREE.RingGeometry(0.205, 0.228, 30);
    ringGeo.scale(0.92, 1.16, 1.0);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.06;
    container.add(ring);
  }

  public setTargetPrompt(
    move: Exclude<MoveId, 'idle'>,
    label: string,
    side: 'left' | 'right',
    tone: MittColorTone = 'default'
  ) {
    this.activeSide = side;
    this.activeLabel = label;
    this.activeTone = tone;

    this.leftTargetPos.set(0.36, 1.44, 0.92);
    this.rightTargetPos.set(-0.36, 1.44, 0.92);
    this.leftTargetRot.set(0, -0.16, 0);
    this.rightTargetRot.set(0, 0.16, 0);

    const activePos = side === 'left' ? this.leftTargetPos : this.rightTargetPos;
    const activeRot = side === 'left' ? this.leftTargetRot : this.rightTargetRot;

    if (move === 'jab' || move === 'cross') {
      activePos.set(side === 'left' ? 0.2 : -0.2, 1.54, 1.32);
      activeRot.set(-0.04, side === 'left' ? -0.08 : 0.08, 0);
    } else if (move === 'lead_hook' || move === 'rear_hook') {
      activePos.set(side === 'left' ? 0.46 : -0.46, 1.52, 1.24);
      activeRot.set(0, side === 'left' ? -0.9 : 0.9, 0);
    } else if (move === 'lead_uppercut' || move === 'rear_uppercut') {
      activePos.set(side === 'left' ? 0.18 : -0.18, 1.38, 1.34);
      activeRot.set(0.86, 0, 0);
    } else if (move === 'body_left' || move === 'body_right') {
      activePos.set(side === 'left' ? 0.34 : -0.34, 1.08, 1.22);
      activeRot.set(-0.22, side === 'left' ? -0.62 : 0.62, 0);
    }

    // Coach snaps the active mitt sharply forward into the strike zone
    if (side === 'left') {
      this.leftRecoil = -0.14;
    } else {
      this.rightRecoil = -0.14;
    }

    this.refreshTextures(false);
  }

  public restGuard() {
    this.activeSide = 'none';
    this.activeLabel = '·';
    this.activeTone = 'default';
    this.leftTargetPos.set(0.36, 1.44, 0.94);
    this.rightTargetPos.set(-0.36, 1.44, 0.94);
    this.leftTargetRot.set(0, -0.16, 0);
    this.rightTargetRot.set(0, 0.16, 0);
    this.refreshTextures(false);
  }

  public setTacticsSignal(signal: TacticsSignalType) {
    if (signal === 'green_left') {
      this.setTargetPrompt('jab', '1', 'left', 'green');
    } else if (signal === 'green_right') {
      this.setTargetPrompt('cross', '2', 'right', 'green');
    } else if (signal === 'red_evade') {
      this.activeSide = 'both';
      this.activeLabel = '✕';
      this.activeTone = 'red';
      this.leftTargetPos.set(0.26, 1.52, 1.3);
      this.rightTargetPos.set(-0.26, 1.52, 1.3);
      this.leftTargetRot.set(0, -0.08, 0);
      this.rightTargetRot.set(0, 0.08, 0);
      this.refreshTextures(false);
    } else if (signal === 'yellow_back') {
      this.activeSide = 'both';
      this.activeLabel = '↓';
      this.activeTone = 'yellow';
      this.leftTargetPos.set(0.28, 1.46, 1.38);
      this.rightTargetPos.set(-0.28, 1.46, 1.38);
      this.leftTargetRot.set(-0.16, -0.12, 0);
      this.rightTargetRot.set(-0.16, 0.12, 0);
      this.refreshTextures(false);
    }
  }

  private refreshTextures(hitFlash: boolean) {
    const oldL = this.leftFaceMat.map;
    const oldR = this.rightFaceMat.map;

    const lActive = this.activeSide === 'left' || this.activeSide === 'both';
    const rActive = this.activeSide === 'right' || this.activeSide === 'both';

    this.leftFaceMat.map = createFocusMittTexture(
      lActive ? this.activeLabel : '·',
      lActive,
      hitFlash && lActive,
      this.maxAnisotropy,
      lActive ? this.activeTone : 'default'
    );
    this.rightFaceMat.map = createFocusMittTexture(
      rActive ? this.activeLabel : '·',
      rActive,
      hitFlash && rActive,
      this.maxAnisotropy,
      rActive ? this.activeTone : 'default'
    );

    this.leftFaceMat.needsUpdate = true;
    this.rightFaceMat.needsUpdate = true;
    oldL?.dispose();
    oldR?.dispose();

    const toneColor =
      this.activeTone === 'green'
        ? 0x10b981
        : this.activeTone === 'red'
          ? 0xef4444
          : this.activeTone === 'yellow'
            ? 0xf59e0b
            : 0xef4444;

    this.leftRingMat.color.setHex(
      hitFlash && lActive ? 0x10b981 : lActive ? toneColor : 0x475569
    );
    this.leftRingMat.opacity = lActive ? 0.95 : 0.14;

    this.rightRingMat.color.setHex(
      hitFlash && rActive
        ? 0x10b981
        : rActive
          ? this.activeTone === 'default'
            ? 0xf59e0b
            : toneColor
          : 0x475569
    );
    this.rightRingMat.opacity = rActive ? 0.95 : 0.14;
  }

  public triggerHit(side?: 'left' | 'right') {
    const target = side ?? (this.activeSide === 'right' ? 'right' : 'left');
    if (target === 'left') this.leftRecoil = 0.26;
    else this.rightRecoil = 0.26;
    this.hitFlashTimer = 0.22;
    this.refreshTextures(true);
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        this.refreshTextures(false);
      }
    }

    this.leftRecoil = THREE.MathUtils.damp(this.leftRecoil, 0, 14, dt);
    this.rightRecoil = THREE.MathUtils.damp(this.rightRecoil, 0, 14, dt);

    const bob = Math.sin(elapsed * 3.4) * 0.022;

    this.leftMitt.position.x = THREE.MathUtils.damp(this.leftMitt.position.x, this.leftTargetPos.x, 12, dt);
    this.leftMitt.position.y = THREE.MathUtils.damp(this.leftMitt.position.y, this.leftTargetPos.y + bob, 12, dt);
    this.leftMitt.position.z = THREE.MathUtils.damp(
      this.leftMitt.position.z,
      this.leftTargetPos.z - this.leftRecoil,
      16,
      dt
    );
    this.leftMitt.rotation.x = THREE.MathUtils.damp(this.leftMitt.rotation.x, this.leftTargetRot.x - this.leftRecoil * 1.4, 12, dt);
    this.leftMitt.rotation.y = THREE.MathUtils.damp(this.leftMitt.rotation.y, this.leftTargetRot.y, 12, dt);

    this.rightMitt.position.x = THREE.MathUtils.damp(this.rightMitt.position.x, this.rightTargetPos.x, 12, dt);
    this.rightMitt.position.y = THREE.MathUtils.damp(this.rightMitt.position.y, this.rightTargetPos.y - bob, 12, dt);
    this.rightMitt.position.z = THREE.MathUtils.damp(
      this.rightMitt.position.z,
      this.rightTargetPos.z - this.rightRecoil,
      16,
      dt
    );
    this.rightMitt.rotation.x = THREE.MathUtils.damp(this.rightMitt.rotation.x, this.rightTargetRot.x - this.rightRecoil * 1.4, 12, dt);
    this.rightMitt.rotation.y = THREE.MathUtils.damp(this.rightMitt.rotation.y, this.rightTargetRot.y, 12, dt);
  }

  public dispose() {
    this.leftFaceMat.map?.dispose();
    this.rightFaceMat.map?.dispose();
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/** Suspended 3D Leather Heavy Bag in POV with pendulum physics, phase glow ring & impact squash */
export class HeavyBag3D {
  public readonly group = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private readonly bagBody: THREE.Mesh;
  private readonly impactRing: THREE.Mesh;
  private readonly impactRingMat: THREE.MeshBasicMaterial;
  private readonly zoneBandMat: THREE.MeshBasicMaterial;

  private angleX = 0;
  private angleZ = 0;
  private velX = 0;
  private velZ = 0;
  private squash = 0;
  private ringFlash = 0;

  constructor(maxAnisotropy: number) {
    this.pivot.position.set(0, 2.95, 0.92);
    this.group.add(this.pivot);

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.24,
      metalness: 0.9,
    });

    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 14), metalMat);
    this.pivot.add(mount);

    const chainTopY = -0.05;
    const chainBotY = -0.82;
    const angles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    angles.forEach((a) => {
      const top = new THREE.Vector3(0, chainTopY, 0);
      const bot = new THREE.Vector3(Math.cos(a) * 0.23, chainBotY, Math.sin(a) * 0.23);
      const curve = new THREE.LineCurve3(top, bot);
      const chainGeo = new THREE.TubeGeometry(curve, 6, 0.011, 6, false);
      this.pivot.add(new THREE.Mesh(chainGeo, metalMat));

      const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12), metalMat);
      dRing.position.copy(bot);
      this.pivot.add(dRing);
    });

    const bagTex = createHeavyBagTexture(maxAnisotropy);
    const bagMat = new THREE.MeshPhysicalMaterial({
      map: bagTex,
      roughness: 0.44,
      metalness: 0.06,
      clearcoat: 0.22,
    });
    const bagGeo = new THREE.CapsuleGeometry(0.26, 1.06, 12, 24);
    this.bagBody = new THREE.Mesh(bagGeo, bagMat);
    this.bagBody.position.y = -1.56;
    this.bagBody.userData.interactiveTag = 'heavy_bag';
    this.pivot.add(this.bagBody);

    // Subtle phase-colored collar band around strike zone
    this.zoneBandMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.65,
    });
    const zoneRing = new THREE.Mesh(new THREE.TorusGeometry(0.264, 0.012, 10, 32), this.zoneBandMat);
    zoneRing.rotation.x = Math.PI / 2;
    zoneRing.position.y = -1.36;
    this.pivot.add(zoneRing);

    this.impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.impactRing = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.33, 30), this.impactRingMat);
    this.impactRing.position.set(0, -1.45, 0.27);
    this.pivot.add(this.impactRing);

    this.group.visible = false;
  }

  public setPhaseColor(hex: number) {
    this.zoneBandMat.color.setHex(hex);
    this.impactRingMat.color.setHex(hex);
  }

  public strike(power = 1.0, lateral = 0) {
    this.velX -= 3.1 * power;
    this.velZ += lateral * 2.2 * power;
    this.squash = Math.min(0.15, 0.095 * power);
    this.ringFlash = 1.0;
  }

  public update(delta: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);

    const stiffness = 14.0;
    const damping = 2.6;

    const accX = -stiffness * this.angleX - damping * this.velX;
    const accZ = -stiffness * this.angleZ - damping * this.velZ;

    this.velX += accX * dt;
    this.velZ += accZ * dt;
    this.angleX = THREE.MathUtils.clamp(this.angleX + this.velX * dt, -0.58, 0.58);
    this.angleZ = THREE.MathUtils.clamp(this.angleZ + this.velZ * dt, -0.45, 0.45);

    this.pivot.rotation.x = this.angleX;
    this.pivot.rotation.z = this.angleZ;

    this.squash = THREE.MathUtils.damp(this.squash, 0, 14, dt);
    this.bagBody.scale.set(1 + this.squash * 0.5, 1, 1 - this.squash);

    if (this.ringFlash > 0.01) {
      this.ringFlash = THREE.MathUtils.damp(this.ringFlash, 0, 10, dt);
      this.impactRingMat.opacity = this.ringFlash * 0.85;
      const sc = 1 + (1 - this.ringFlash) * 0.85;
      this.impactRing.scale.set(sc, sc, 1);
    } else {
      this.impactRingMat.opacity = 0;
    }
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/** True POV 3D Coach Sparring Sticks executing all 5 real punch trajectories (Jab, Cross, Lead Hook, Rear Hook, Uppercut) */
export class SparringSticks3D {
  public readonly group = new THREE.Group();
  private readonly leftStick = new THREE.Group();
  private readonly rightStick = new THREE.Group();

  private activeType: StickAttackType | null = null;
  private attackProgress = 0;

  constructor() {
    // Sleek padded coach sparring sticks (crimson left lead / cyan-amber right rear)
    this.buildStick(this.leftStick, 0xdc2626, 0x38bdf8);
    this.buildStick(this.rightStick, 0xea580c, 0xf59e0b);

    this.leftStick.rotation.order = 'YXZ';
    this.rightStick.rotation.order = 'YXZ';

    this.leftStick.position.set(-0.48, 1.38, 0.76);
    this.leftStick.rotation.set(-0.14, 0.26, 0.1);

    this.rightStick.position.set(0.48, 1.38, 0.76);
    this.rightStick.rotation.set(-0.14, -0.26, -0.1);

    this.group.add(this.leftStick, this.rightStick);
    this.group.visible = false;
  }

  private buildStick(container: THREE.Group, foamColor: number, stripeColor: number) {
    const foamMat = new THREE.MeshPhysicalMaterial({
      color: 0x161922,
      roughness: 0.42,
      metalness: 0.08,
      clearcoat: 0.25,
    });
    const tipMat = new THREE.MeshPhysicalMaterial({
      color: foamColor,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.25,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: stripeColor,
      emissive: stripeColor,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x090b0f,
      roughness: 0.75,
    });

    // Main padded stick shaft extending along +Z toward viewer
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.68, 16), foamMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.28;
    container.add(shaft);

    // High-visibility striking tip zone
    const tipShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.22, 16), tipMat);
    tipShaft.rotation.x = Math.PI / 2;
    tipShaft.position.z = 0.56;
    container.add(tipShaft);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.041, 14, 12), tipMat);
    tipCap.position.z = 0.67;
    container.add(tipCap);

    // Glowing depth-cue rings near tip
    [0.46, 0.52].forEach((zPos) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.018, 16), stripeMat);
      band.rotation.x = Math.PI / 2;
      band.position.z = zPos;
      container.add(band);
    });

    // Coach grip handle
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.2, 14), gripMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = -0.14;
    container.add(grip);
  }

  public setAttack(type: StickAttackType | null, progress: number) {
    this.activeType = type;
    this.attackProgress = THREE.MathUtils.clamp(progress, 0, 1.2);
  }

  /** Realistic boxing straight-punch extension curve: brief chamber -> explosive snap -> peak hang -> crisp recoil */
  private straightPunchCurve(p: number): number {
    if (p <= 0 || p >= 1) return 0;
    if (p < 0.14) {
      // Subtle shoulder chamber telegraph before firing straight down the pipe
      const t = p / 0.14;
      return -0.07 * Math.sin(t * Math.PI);
    }
    if (p < 0.52) {
      // Explosive snap into target centerline
      const t = (p - 0.14) / 0.38;
      return 1 - Math.pow(1 - t, 3);
    }
    if (p < 0.64) {
      // Brief peak extension at full reach
      return 1;
    }
    // Crisp retraction back along the exact same diagonal line to guard
    const t = (p - 0.64) / 0.36;
    return Math.pow(1 - t, 2);
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);
    const idleBob = Math.sin(elapsed * 3.8) * 0.024;

    // Tip distance along local +Z from stick origin to striking tip center
    const TIP_LEN = 0.67;

    // Neutral boxing coach guard posture (tips held up & slightly angled toward centerline)
    let lX = -0.48;
    let lY = 1.38 + idleBob;
    let lZ = 0.76;
    let lRx = -0.14;
    let lRy = 0.26;
    let lRz = 0.1;

    let rX = 0.48;
    let rY = 1.38 - idleBob;
    let rZ = 0.76;
    let rRx = -0.14;
    let rRy = -0.26;
    let rRz = -0.1;

    const p = Math.min(1, this.attackProgress);
    const thrust = this.activeType ? Math.sin(p * Math.PI) : 0;

    if (this.activeType === 'jab') {
      // True boxing Jab: launches from left shoulder guard and drives diagonally straight into opponent's centerline face (0, 1.51, 2.24)
      const ext = this.straightPunchCurve(p);
      const startX = -0.48;
      const startY = 1.40;
      const startZ = 0.72;
      const targetX = 0.0;
      const targetY = 1.51;
      const targetZ = 2.24;

      const dx = targetX - startX;
      const dy = targetY - startY;
      const dz = targetZ - startZ;
      const dist = Math.hypot(dx, dy, dz);
      const dirX = dx / dist;
      const dirY = dy / dist;
      const dirZ = dz / dist;

      // Exact YXZ angles aiming local +Z straight along the diagonal shoulder-to-chin vector
      const aimRy = Math.atan2(dx, dz);
      const aimRx = -Math.atan2(dy, Math.hypot(dx, dz));

      // Full-extension base stops so tip lands dead-center right in front of POV camera (z = 2.24 vs cam z = 2.42)
      const endBaseX = targetX - dirX * TIP_LEN;
      const endBaseY = targetY - dirY * TIP_LEN;
      const endBaseZ = targetZ - dirZ * TIP_LEN;

      lX = startX + (endBaseX - startX) * ext;
      lY = startY + (endBaseY - startY) * ext;
      lZ = startZ + (endBaseZ - startZ) * ext;
      lRx = aimRx;
      lRy = aimRy;
      lRz = THREE.MathUtils.lerp(0.1, -0.18, Math.max(0, ext));

      // Non-punching rear hand tightens slightly to protect chin during jab
      rX = THREE.MathUtils.lerp(0.48, 0.38, Math.max(0, ext));
      rZ = THREE.MathUtils.lerp(0.76, 0.66, Math.max(0, ext));
    } else if (this.activeType === 'cross') {
      // True boxing Cross: launches from right rear shoulder and drives diagonally straight down the pipe into opponent's centerline chin (0, 1.51, 2.26)
      const ext = this.straightPunchCurve(p);
      const startX = 0.52;
      const startY = 1.40;
      const startZ = 0.66;
      const targetX = 0.0;
      const targetY = 1.51;
      const targetZ = 2.26;

      const dx = targetX - startX;
      const dy = targetY - startY;
      const dz = targetZ - startZ;
      const dist = Math.hypot(dx, dy, dz);
      const dirX = dx / dist;
      const dirY = dy / dist;
      const dirZ = dz / dist;

      const aimRy = Math.atan2(dx, dz);
      const aimRx = -Math.atan2(dy, Math.hypot(dx, dz));

      const endBaseX = targetX - dirX * TIP_LEN;
      const endBaseY = targetY - dirY * TIP_LEN;
      const endBaseZ = targetZ - dirZ * TIP_LEN;

      rX = startX + (endBaseX - startX) * ext;
      rY = startY + (endBaseY - startY) * ext;
      rZ = startZ + (endBaseZ - startZ) * ext;
      rRx = aimRx;
      rRy = aimRy;
      rRz = THREE.MathUtils.lerp(-0.1, 0.22, Math.max(0, ext));

      // Non-punching lead hand pulls back to guard as shoulders rotate into cross
      lX = THREE.MathUtils.lerp(-0.48, -0.40, Math.max(0, ext));
      lZ = THREE.MathUtils.lerp(0.76, 0.64, Math.max(0, ext));
    } else if (this.activeType === 'lead_hook') {
      // Wide horizontal sweeping hook from left -> right across eye-level (tip sweeps cleanly across center at z ≈ 2.24)
      lX = THREE.MathUtils.lerp(-0.78, 0.34, p);
      lY = 1.54;
      lZ = THREE.MathUtils.lerp(1.06, 1.62, thrust);
      lRx = -0.02;
      lRy = THREE.MathUtils.lerp(1.22, -0.55, p);
      lRz = 0.06;
    } else if (this.activeType === 'rear_hook') {
      // Wide horizontal sweeping hook from right -> left across eye-level (tip sweeps cleanly across center at z ≈ 2.24)
      rX = THREE.MathUtils.lerp(0.78, -0.34, p);
      rY = 1.54;
      rZ = THREE.MathUtils.lerp(1.06, 1.62, thrust);
      rRx = -0.02;
      rRy = THREE.MathUtils.lerp(-1.22, 0.55, p);
      rRz = -0.06;
    } else if (this.activeType === 'uppercut') {
      // Rising uppercut thrust from low torso straight up into center chin (0, 1.54, 2.22)
      const ext = this.straightPunchCurve(p);
      const extPos = Math.max(0, ext);
      rX = THREE.MathUtils.lerp(0.36, 0.04, extPos);
      rY = THREE.MathUtils.lerp(0.94, 1.24, extPos);
      rZ = THREE.MathUtils.lerp(0.92, 1.64, extPos);
      rRx = THREE.MathUtils.lerp(0.18, -0.46, extPos);
      rRy = THREE.MathUtils.lerp(-0.24, -0.06, extPos);
      rRz = THREE.MathUtils.lerp(-0.1, 0.12, extPos);
    }

    const followLambda = this.activeType ? 28 : 16;

    this.leftStick.position.x = THREE.MathUtils.damp(this.leftStick.position.x, lX, followLambda, dt);
    this.leftStick.position.y = THREE.MathUtils.damp(this.leftStick.position.y, lY, followLambda, dt);
    this.leftStick.position.z = THREE.MathUtils.damp(this.leftStick.position.z, lZ, followLambda, dt);
    this.leftStick.rotation.x = THREE.MathUtils.damp(this.leftStick.rotation.x, lRx, followLambda, dt);
    this.leftStick.rotation.y = THREE.MathUtils.damp(this.leftStick.rotation.y, lRy, followLambda, dt);
    this.leftStick.rotation.z = THREE.MathUtils.damp(this.leftStick.rotation.z, lRz, followLambda, dt);

    this.rightStick.position.x = THREE.MathUtils.damp(this.rightStick.position.x, rX, followLambda, dt);
    this.rightStick.position.y = THREE.MathUtils.damp(this.rightStick.position.y, rY, followLambda, dt);
    this.rightStick.position.z = THREE.MathUtils.damp(this.rightStick.position.z, rZ, followLambda, dt);
    this.rightStick.rotation.x = THREE.MathUtils.damp(this.rightStick.rotation.x, rRx, followLambda, dt);
    this.rightStick.rotation.y = THREE.MathUtils.damp(this.rightStick.rotation.y, rRy, followLambda, dt);
    this.rightStick.rotation.z = THREE.MathUtils.damp(this.rightStick.rotation.z, rRz, followLambda, dt);
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/** 3D Spring-Mounted Cobra / Double-End Reflex Bag with realistic snap-back rebound physics */
export class CobraBag3D {
  public readonly group = new THREE.Group();
  private readonly flexPivot = new THREE.Group();
  private readonly ballMesh: THREE.Mesh;
  private readonly haloMat: THREE.MeshBasicMaterial;

  private angleX = 0;
  private angleZ = 0;
  private velX = 0;
  private velZ = 0;
  private squash = 0;
  private warningActive = false;

  constructor() {
    // Grounded weighted steel pedestal sitting flush at y = 0
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.72,
      metalness: 0.25,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.22,
      metalness: 0.92,
    });
    const springMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.32,
      metalness: 0.85,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.42,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.45,
      metalness: 0.05,
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 24), baseMat);
    base.position.set(0, 0.07, 1.02);
    this.group.add(base);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.12, 16), chromeMat);
    collar.position.set(0, 0.18, 1.02);
    this.group.add(collar);

    // Flexible spring pivot at top of collar
    this.flexPivot.position.set(0, 0.24, 1.02);
    this.group.add(this.flexPivot);

    // Coiled reflex spring rings
    for (let i = 0; i < 6; i++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.011, 8, 18), springMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.03 + i * 0.028;
      this.flexPivot.add(coil);
    }

    // Telescoping steel shaft up to head-level target
    const lowerShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.56, 14), baseMat);
    lowerShaft.position.y = 0.46;
    this.flexPivot.add(lowerShaft);

    const upperShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.54, 14), chromeMat);
    upperShaft.position.y = 0.96;
    this.flexPivot.add(upperShaft);

    // Stitched leather cobra reflex ball at eye-level (~1.52m)
    const ballGeo = new THREE.SphereGeometry(0.145, 24, 20);
    ballGeo.scale(0.95, 1.18, 0.95);
    this.ballMesh = new THREE.Mesh(ballGeo, leatherMat);
    this.ballMesh.position.y = 1.28;
    this.ballMesh.userData.interactiveTag = 'cobra_bag';
    this.flexPivot.add(this.ballMesh);

    const equatorBand = new THREE.Mesh(new THREE.TorusGeometry(0.138, 0.013, 8, 24), bandMat);
    equatorBand.rotation.x = Math.PI / 2;
    equatorBand.position.y = 1.28;
    this.flexPivot.add(equatorBand);

    // Dynamic rebound warning ring facing boxer
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.165, 0.192, 28), this.haloMat);
    halo.position.set(0, 1.28, 0.14);
    this.flexPivot.add(halo);

    this.group.visible = false;
  }

  public strike(power = 1.0, lateral = 0) {
    // Punch knocks cobra bag backward (-X rotation), storing high spring potential so it whips back at your face!
    this.velX -= 8.8 * power;
    this.velZ += lateral * 4.5;
    this.squash = Math.min(1, this.squash + 0.65 * power);
  }

  public setReboundWarning(active: boolean) {
    this.warningActive = active;
    if (active) {
      // Snap forward toward boxer's centerline to prompt real slip/duck!
      this.velX = Math.max(this.velX, 6.2);
    }
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);

    // High-stiffness spring oscillator for snappy cobra whip-back
    const stiffness = 42.0;
    const damping = 3.2;

    this.velX += (-stiffness * this.angleX - damping * this.velX) * dt;
    this.velZ += (-stiffness * this.angleZ - damping * this.velZ) * dt;

    this.angleX = THREE.MathUtils.clamp(this.angleX + this.velX * dt, -0.58, 0.44);
    this.angleZ = THREE.MathUtils.clamp(this.angleZ + this.velZ * dt, -0.45, 0.45);

    const idleMicro = Math.sin(elapsed * 4.2) * 0.014;
    this.flexPivot.rotation.x = this.angleX + idleMicro;
    this.flexPivot.rotation.z = this.angleZ;

    this.squash = THREE.MathUtils.damp(this.squash, 0, 14, dt);
    this.ballMesh.scale.set(1 + this.squash * 0.14, 1 - this.squash * 0.08, 1 - this.squash * 0.18);

    this.haloMat.color.setHex(this.warningActive ? 0xef4444 : 0xf59e0b);
    this.haloMat.opacity = this.warningActive
      ? 0.72 + Math.sin(elapsed * 22) * 0.24
      : 0.28 + Math.abs(this.angleX) * 0.9;
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/**
 * Interactive 3D Speed Bag hanging from an overhead wooden swivel platform
 * with rapid triple-bounce harmonic oscillation & glowing rhythm halo.
 */
export class SpeedBag3D {
  public readonly group = new THREE.Group();
  private readonly swivelPivot = new THREE.Group();
  private readonly bagMesh: THREE.Mesh;
  private readonly rhythmRingMat: THREE.MeshBasicMaterial;

  private angleX = 0;
  private angleZ = 0;
  private velX = 0;
  private velZ = 0;
  private impactFlash = 0;

  constructor() {
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x3f2a1d,
      roughness: 0.62,
      metalness: 0.08,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd4d4d8,
      roughness: 0.2,
      metalness: 0.92,
    });
    const darkBracketMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.45,
      metalness: 0.7,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.08,
      clearcoat: 0.55,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.45,
      metalness: 0.1,
    });

    // Overhead circular wooden speed-bag platform at y = 1.98, z = 0.96
    const platform = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.045, 32), woodMat);
    platform.position.set(0, 1.98, 0.96);
    this.group.add(platform);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.018, 10, 32), darkBracketMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 1.98, 0.96);
    this.group.add(rim);

    // Wall/ceiling support struts
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.65), darkBracketMat);
    strutL.position.set(-0.22, 2.02, 0.64);
    this.group.add(strutL);

    const strutR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.65), darkBracketMat);
    strutR.position.set(0.22, 2.02, 0.64);
    this.group.add(strutR);

    // Chrome ball-bearing swivel
    const swivelMount = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.04, 18), steelMat);
    swivelMount.position.set(0, 1.94, 0.96);
    this.group.add(swivelMount);

    this.swivelPivot.position.set(0, 1.92, 0.96);
    this.group.add(this.swivelPivot);

    const swivelLink = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.075, 10), steelMat);
    swivelLink.position.y = -0.04;
    this.swivelPivot.add(swivelLink);

    // Teardrop speed bag body
    const bagGeo = new THREE.SphereGeometry(0.145, 24, 20);
    bagGeo.scale(0.88, 1.38, 0.88);
    this.bagMesh = new THREE.Mesh(bagGeo, leatherMat);
    this.bagMesh.position.y = -0.27;
    this.bagMesh.userData.interactiveTag = 'speed_bag';
    this.swivelPivot.add(this.bagMesh);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.072, 0.08, 16), stripeMat);
    collar.position.y = -0.105;
    this.swivelPivot.add(collar);

    const centerBand = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.012, 8, 24), stripeMat);
    centerBand.rotation.x = Math.PI / 2;
    centerBand.position.y = -0.27;
    this.swivelPivot.add(centerBand);

    // Rhythm glow ring underneath the platform
    this.rhythmRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.215, 28), this.rhythmRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 1.952, 0.96);
    this.group.add(ring);

    this.group.visible = false;
  }

  public strike(side: 'left' | 'right' = 'right', power = 1.0) {
    // High-frequency rebound impulse toward back of board so it double/triple bounces realistically
    this.velX = -15.5 * power;
    this.velZ += (side === 'left' ? 4.2 : -4.2) * power;
    this.impactFlash = 1.0;
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);

    // Fast harmonic speed-bag oscillation with board-bounce restitution
    const stiffness = 118.0;
    const damping = 3.8;
    this.velX += (-stiffness * this.angleX - damping * this.velX) * dt;
    this.velZ += (-stiffness * 0.65 * this.angleZ - damping * this.velZ) * dt;

    this.angleX += this.velX * dt;
    this.angleZ += this.velZ * dt;

    // Simulate lively bounce off wooden platform ceiling
    if (this.angleX < -0.78) {
      this.angleX = -0.78;
      this.velX = Math.abs(this.velX) * 0.88;
    } else if (this.angleX > 0.72) {
      this.angleX = 0.72;
      this.velX = -Math.abs(this.velX) * 0.88;
    }
    this.angleZ = THREE.MathUtils.clamp(this.angleZ, -0.45, 0.45);

    this.swivelPivot.rotation.x = this.angleX + Math.sin(elapsed * 5.2) * 0.015;
    this.swivelPivot.rotation.z = this.angleZ;

    this.impactFlash = THREE.MathUtils.damp(this.impactFlash, 0, 11, dt);
    this.bagMesh.scale.set(
      1 + this.impactFlash * 0.14,
      1 - this.impactFlash * 0.1,
      1 - this.impactFlash * 0.14
    );
    this.rhythmRingMat.color.setHex(this.impactFlash > 0.35 ? 0x10b981 : 0x38bdf8);
    this.rhythmRingMat.opacity = 0.25 + this.impactFlash * 0.65;
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/**
 * Interactive 3D Maize / Slip Bag hanging on a ceiling rope.
 * Continuously swings side-to-side across the boxer's centerline for real rhythm head movement + counters!
 */
export class SlipBag3D {
  public readonly group = new THREE.Group();
  private readonly ropePivot = new THREE.Group();
  private readonly bagMesh: THREE.Mesh;
  private readonly guideRingMat: THREE.MeshBasicMaterial;

  private swingPhase = 0;
  private extraVelX = 0;
  private extraAngleX = 0;
  private extraVelZ = 0;
  private extraAngleZ = 0;
  private squash = 0;
  private hitFlash = 0;
  private currentSwingSide: 'left' | 'right' | 'center' = 'center';

  constructor() {
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.85,
      metalness: 0.05,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.12,
      clearcoat: 0.42,
    });
    const accentBandMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.25,
    });

    this.ropePivot.position.set(0, 3.05, 1.04);
    this.group.add(this.ropePivot);

    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.48, 10), ropeMat);
    rope.position.y = -0.74;
    this.ropePivot.add(rope);

    // Classic pear-shaped maize slip bag at chin/head level (~1.46m)
    const bagGeo = new THREE.SphereGeometry(0.165, 24, 20);
    bagGeo.scale(0.95, 1.24, 0.95);
    this.bagMesh = new THREE.Mesh(bagGeo, leatherMat);
    this.bagMesh.position.y = -1.58;
    this.bagMesh.userData.interactiveTag = 'slip_bag';
    this.ropePivot.add(this.bagMesh);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.158, 0.015, 8, 24), accentBandMat);
    goldRing.rotation.x = Math.PI / 2;
    goldRing.position.y = -1.58;
    this.ropePivot.add(goldRing);

    this.guideRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const guideHalo = new THREE.Mesh(new THREE.RingGeometry(0.185, 0.215, 28), this.guideRingMat);
    guideHalo.position.set(0, -1.58, 0.16);
    this.ropePivot.add(guideHalo);

    this.group.visible = false;
  }

  public strike(power = 1.0, lateralDir = 0) {
    this.extraVelX -= 8.8 * power;
    this.extraVelZ += lateralDir * 6.2 * power;
    this.squash = Math.min(1, this.squash + 0.85 * power);
    this.hitFlash = 1.0;
  }

  public getSwingSide(): 'left' | 'right' | 'center' {
    return this.currentSwingSide;
  }

  public update(delta: number, _elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);
    this.swingPhase += dt * 2.15;

    // Continuous smooth side-to-side pendulum arc (~0.34 rad each way)
    const lateralAngle = Math.sin(this.swingPhase) * 0.34;
    if (lateralAngle > 0.11) this.currentSwingSide = 'right';
    else if (lateralAngle < -0.11) this.currentSwingSide = 'left';
    else this.currentSwingSide = 'center';

    // Spring recovery from counter strikes along depth & lateral axes
    this.extraVelX += (-22 * this.extraAngleX - 3.2 * this.extraVelX) * dt;
    this.extraAngleX = THREE.MathUtils.clamp(this.extraAngleX + this.extraVelX * dt, -0.88, 0.42);

    this.extraVelZ += (-20 * this.extraAngleZ - 3.4 * this.extraVelZ) * dt;
    this.extraAngleZ = THREE.MathUtils.clamp(this.extraAngleZ + this.extraVelZ * dt, -0.65, 0.65);

    this.ropePivot.rotation.z = lateralAngle + this.extraAngleZ;
    this.ropePivot.rotation.x = this.extraAngleX + Math.cos(this.swingPhase * 2) * 0.04;

    this.squash = THREE.MathUtils.damp(this.squash, 0, 12, dt);
    this.bagMesh.scale.set(1 + this.squash * 0.16, 1 - this.squash * 0.10, 1 - this.squash * 0.18);

    this.hitFlash = THREE.MathUtils.damp(this.hitFlash, 0, 10, dt);
    if (this.hitFlash > 0.08) {
      this.guideRingMat.color.setHex(0x34d399);
      this.guideRingMat.opacity = Math.min(1, 0.65 + this.hitFlash * 0.35);
    } else {
      this.guideRingMat.color.setHex(
        this.currentSwingSide === 'center' ? 0x10b981 : 0xf59e0b
      );
      this.guideRingMat.opacity = 0.35 + Math.abs(Math.sin(this.swingPhase)) * 0.45;
    }
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

/** 3D Orbiting Timing Rope sweeping continuously around the Heavy Bag while the coach attacks with sparring sticks */
export class TimingRope3D {
  public readonly group = new THREE.Group();
  private readonly orbitRig = new THREE.Group();
  private readonly ropeBranch = new THREE.Group();
  private readonly ropeMat: THREE.MeshPhysicalMaterial;
  private readonly sleeveMat: THREE.MeshStandardMaterial;
  private readonly trailMat: THREE.MeshBasicMaterial;
  private readonly trackRingMat: THREE.MeshBasicMaterial;

  private angle = Math.PI; // Start behind the bag (open window)
  private currentOmega = 3.1;
  private targetOmega = 3.1;
  private breakTimer = 0;
  private wobblePhase = 0;
  private cleanFlash = 0;

  private static readonly SPEED_RAD_PER_SEC: Record<TimingRopeSpeed, number> = {
    slow: 2.05,
    medium: 3.15,
    fast: 4.45,
    pro: 5.95,
  };

  constructor() {
    // Centered on HeavyBag3D vertical axis (x = 0, z = 0.92)
    this.orbitRig.position.set(0, 1.38, 0.92);
    this.group.add(this.orbitRig);

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.25,
      metalness: 0.88,
    });

    // Overhead swivel collar seated just beneath the heavy bag mount
    const swivelCollar = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 10, 24), metalMat);
    swivelCollar.rotation.x = Math.PI / 2;
    swivelCollar.position.y = 1.48;
    this.orbitRig.add(swivelCollar);

    // Subtle circular timing orbit track around the heavy bag at punch height (radius 0.54 vs bag radius 0.26)
    this.trackRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const trackRing = new THREE.Mesh(new THREE.RingGeometry(0.515, 0.555, 48), this.trackRingMat);
    trackRing.rotation.x = -Math.PI / 2;
    trackRing.position.y = 0;
    this.orbitRig.add(trackRing);

    // Rotating rope assembly: local +Z = angle 0 (directly in front of the heavy bag between player & bag!)
    this.orbitRig.add(this.ropeBranch);

    this.ropeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.45,
      metalness: 0.06,
      clearcoat: 0.2,
    });
    this.sleeveMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.48,
      roughness: 0.32,
      metalness: 0.1,
    });

    // Curved braided whip rope arcing from overhead swivel down around the heavy bag at r = 0.54
    const ropeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 1.48, 0.08),
      new THREE.Vector3(-0.08, 0.92, 0.44),
      new THREE.Vector3(-0.04, 0.28, 0.56),
      new THREE.Vector3(0.0, 0.0, 0.54),
      new THREE.Vector3(0.05, -0.44, 0.48),
      new THREE.Vector3(0.09, -0.78, 0.32),
    ]);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, 32, 0.022, 12, false);
    const ropeMesh = new THREE.Mesh(ropeGeo, this.ropeMat);
    this.ropeBranch.add(ropeMesh);

    // High-visibility weighted foam marker sleeve right at chest/chin punch level
    const sleeveMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.26, 8, 14), this.sleeveMat);
    sleeveMesh.position.set(0, 0.02, 0.54);
    sleeveMesh.rotation.z = 0.08;
    this.ropeBranch.add(sleeveMesh);

    // Bright reflective depth rings on the sleeve so speed & arc read cleanly on mobile
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    [-0.08, 0.08].forEach((dy) => {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 8, 18), bandMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.02 + dy, 0.54);
      this.ropeBranch.add(band);
    });

    // Weighted rubber knot at bottom tip of rope
    const endWeight = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), metalMat);
    endWeight.position.set(0.09, -0.78, 0.32);
    this.ropeBranch.add(endWeight);

    // Translucent motion-blur wake arc trailing behind the orbiting rope
    this.trailMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const trailGeo = new THREE.TorusGeometry(0.54, 0.014, 8, 28, Math.PI * 0.48);
    const trailMesh = new THREE.Mesh(trailGeo, this.trailMat);
    trailMesh.rotation.x = Math.PI / 2;
    trailMesh.rotation.z = Math.PI * 0.5 - Math.PI * 0.48;
    trailMesh.position.y = 0.02;
    this.ropeBranch.add(trailMesh);

    this.group.visible = false;
  }

  public setSpeed(speed: TimingRopeSpeed) {
    this.targetOmega = TimingRope3D.SPEED_RAD_PER_SEC[speed] ?? 3.15;
  }

  public reset() {
    this.angle = Math.PI;
    this.breakTimer = 0;
    this.cleanFlash = 0;
    this.currentOmega = this.targetOmega;
    this.ropeBranch.rotation.set(0, this.angle, 0);
  }

  /** True when the orbiting rope is sweeping directly across the front punching lane of the heavy bag */
  public isFrontBlocked(): boolean {
    if (this.breakTimer > 0) return true;
    return Math.cos(this.angle) > 0.36;
  }

  public getWindowState(): 'open' | 'blocked' | 'broken' {
    if (this.breakTimer > 0) return 'broken';
    return Math.cos(this.angle) > 0.36 ? 'blocked' : 'open';
  }

  /** Player punched while the rope was in front of the bag -> snag & break rotation briefly */
  public triggerBreak() {
    this.breakTimer = 0.68;
    this.currentOmega = -this.targetOmega * 0.65;
    this.wobblePhase = 0;
  }

  /** Player threaded a clean punch through the open window -> crisp emerald pulse */
  public triggerCleanPass() {
    this.cleanFlash = 1.0;
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);

    if (this.breakTimer > 0) {
      this.breakTimer = Math.max(0, this.breakTimer - dt);
      this.wobblePhase += dt * 34;
      // Snag recoil then gradual recovery
      this.currentOmega = THREE.MathUtils.damp(this.currentOmega, 0, 8, dt);
      this.angle += this.currentOmega * dt;

      const shake = Math.sin(this.wobblePhase) * 0.24 * (this.breakTimer / 0.68);
      this.ropeBranch.rotation.y = this.angle;
      this.ropeBranch.rotation.x = shake;
      this.ropeBranch.rotation.z = shake * 1.15;

      this.sleeveMat.color.setHex(0xff1e1e);
      this.sleeveMat.emissive.setHex(0xff1e1e);
      this.sleeveMat.emissiveIntensity = 1.25;
      this.trackRingMat.color.setHex(0xef4444);
      this.trackRingMat.opacity = 0.78;
      this.trailMat.color.setHex(0xef4444);
      this.trailMat.opacity = 0.22;
      return;
    }

    // Smoothly ramp back up to target rotation speed
    this.currentOmega = THREE.MathUtils.damp(this.currentOmega, this.targetOmega, 4.5, dt);
    this.angle = (this.angle + this.currentOmega * dt) % (Math.PI * 2);

    // Subtle natural vertical whip heave as the assistant spins the rope
    const whipTilt = Math.sin(elapsed * 4.5) * 0.035;
    this.ropeBranch.rotation.y = this.angle;
    this.ropeBranch.rotation.x = THREE.MathUtils.damp(this.ropeBranch.rotation.x, whipTilt, 10, dt);
    this.ropeBranch.rotation.z = THREE.MathUtils.damp(this.ropeBranch.rotation.z, 0, 10, dt);

    const blocked = Math.cos(this.angle) > 0.36;
    const approaching = !blocked && Math.cos(this.angle) > 0.04 && Math.sin(this.angle) < 0;

    if (this.cleanFlash > 0.01) {
      this.cleanFlash = THREE.MathUtils.damp(this.cleanFlash, 0, 8, dt);
    }

    if (blocked) {
      this.sleeveMat.color.setHex(0xef4444);
      this.sleeveMat.emissive.setHex(0xef4444);
      this.sleeveMat.emissiveIntensity = 0.85;
      this.trackRingMat.color.setHex(0xef4444);
      this.trackRingMat.opacity = 0.56;
      this.trailMat.color.setHex(0xef4444);
      this.trailMat.opacity = 0.52;
    } else if (approaching) {
      this.sleeveMat.color.setHex(0xf59e0b);
      this.sleeveMat.emissive.setHex(0xf59e0b);
      this.sleeveMat.emissiveIntensity = 0.55;
      this.trackRingMat.color.setHex(0xf59e0b);
      this.trackRingMat.opacity = 0.42;
      this.trailMat.color.setHex(0xf59e0b);
      this.trailMat.opacity = 0.42;
    } else {
      this.sleeveMat.color.setHex(0xf97316);
      this.sleeveMat.emissive.setHex(0xea580c);
      this.sleeveMat.emissiveIntensity = 0.42;
      this.trackRingMat.color.setHex(0x10b981);
      this.trackRingMat.opacity = 0.34 + this.cleanFlash * 0.52;
      this.trailMat.color.setHex(0xf59e0b);
      this.trailMat.opacity = 0.36;
    }
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}

// Pre-allocated vectors/quaternions for zero per-frame GC pressure in DoubleEndBag3D
const _debUp = new THREE.Vector3(0, 1, 0);
const _debStart = new THREE.Vector3();
const _debEnd = new THREE.Vector3();
const _debMid = new THREE.Vector3();
const _debDir = new THREE.Vector3();
const _debQuat = new THREE.Quaternion();

/**
 * Interactive 3D Double-End Bag suspended between ceiling and floor elastic bungee cords.
 * Uses multi-axis nonlinear spring-damper physics so every punch whips the ball back and laterally
 * for authentic hand-eye accuracy, rapid 1-2 snaps, and slip-the-rebound rhythm.
 */
export class DoubleEndBag3D {
  public readonly group = new THREE.Group();
  private readonly ballGroup = new THREE.Group();
  private readonly ballMesh: THREE.Mesh;
  private readonly upperCordMesh: THREE.Mesh;
  private readonly lowerCordMesh: THREE.Mesh;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly equatorMat: THREE.MeshStandardMaterial;

  private readonly baseY = 1.48;
  private readonly baseZ = 0.96;
  private readonly ceilingY = 2.66;
  private readonly floorY = 0.06;
  private readonly strapOffset = 0.165;

  private posX = 0;
  private posY = 0;
  private posZ = 0;
  private velX = 0;
  private velY = 0;
  private velZ = 0;
  private squash = 0;
  private snapGlow = 0;
  private reboundCue = false;
  private tension: DoubleEndTension = 'standard';

  private static readonly TENSION_PHYSICS: Record<
    DoubleEndTension,
    { stiffness: number; damping: number; idleAmp: number }
  > = {
    loose: { stiffness: 36, damping: 2.5, idleAmp: 0.022 },
    standard: { stiffness: 62, damping: 3.15, idleAmp: 0.015 },
    tight: { stiffness: 96, damping: 3.85, idleAmp: 0.01 },
  };

  constructor() {
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.24,
      metalness: 0.88,
    });
    const darkAnchorMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.62,
      metalness: 0.35,
    });
    const cordMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.78,
      metalness: 0.06,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.56,
      metalness: 0.12,
    });
    this.equatorMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x10b981,
      emissiveIntensity: 0.0,
      roughness: 0.3,
      metalness: 0.12,
    });

    // 1. Ceiling mount plate + swivel carabiner ring
    const ceilingPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.115, 0.032, 20),
      darkAnchorMat
    );
    ceilingPlate.position.set(0, this.ceilingY + 0.04, this.baseZ);
    this.group.add(ceilingPlate);

    const ceilingRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 10, 18), steelMat);
    ceilingRing.position.set(0, this.ceilingY, this.baseZ);
    this.group.add(ceilingRing);

    // 2. Weighted floor anchor puck + chrome anchor eye
    const floorWeight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.22, 0.065, 24),
      darkAnchorMat
    );
    floorWeight.position.set(0, 0.032, this.baseZ);
    this.group.add(floorWeight);

    const floorRim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.012, 8, 24), steelMat);
    floorRim.rotation.x = Math.PI / 2;
    floorRim.position.set(0, 0.062, this.baseZ);
    this.group.add(floorRim);

    const floorRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 10, 18), steelMat);
    floorRing.position.set(0, this.floorY + 0.02, this.baseZ);
    this.group.add(floorRing);

    // 3. Upper & lower elastic bungee cords (unit-height cylinders stretched each frame)
    const cordGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 1.0, 10);
    this.upperCordMesh = new THREE.Mesh(cordGeo, cordMat);
    this.lowerCordMesh = new THREE.Mesh(cordGeo.clone(), cordMat);
    this.group.add(this.upperCordMesh);
    this.group.add(this.lowerCordMesh);

    // 4. Composite leather double-end ball assembly
    this.ballGroup.position.set(0, this.baseY, this.baseZ);
    this.group.add(this.ballGroup);

    const ballGeo = new THREE.SphereGeometry(0.128, 28, 22);
    ballGeo.scale(1.0, 1.08, 1.0);
    this.ballMesh = new THREE.Mesh(ballGeo, leatherMat);
    this.ballMesh.userData.interactiveTag = 'double_end_bag';
    this.ballGroup.add(this.ballMesh);

    // Contrasting white/emerald equator seam & center sweet-spot stripe
    const equatorBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.127, 0.011, 10, 28),
      this.equatorMat
    );
    equatorBand.rotation.x = Math.PI / 2;
    equatorBand.userData.interactiveTag = 'double_end_bag';
    this.ballGroup.add(equatorBand);

    // Side seam ribs for realistic 8-panel stitched leather depth
    const seamRingA = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.0045, 8, 28), strapMat);
    seamRingA.scale.set(1.0, 1.08, 1.0);
    this.ballGroup.add(seamRingA);

    const seamRingB = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.0045, 8, 28), strapMat);
    seamRingB.rotation.y = Math.PI / 2;
    seamRingB.scale.set(1.0, 1.08, 1.0);
    this.ballGroup.add(seamRingB);

    // Top & bottom leather straps + chrome D-rings
    const topStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.042, 0.045, 14), strapMat);
    topStrap.position.y = 0.145;
    this.ballGroup.add(topStrap);

    const topDRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 8, 16), steelMat);
    topDRing.position.y = this.strapOffset;
    this.ballGroup.add(topDRing);

    const botStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.022, 0.045, 14), strapMat);
    botStrap.position.y = -0.145;
    this.ballGroup.add(botStrap);

    const botDRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0055, 8, 16), steelMat);
    botDRing.position.y = -this.strapOffset;
    this.ballGroup.add(botDRing);

    // Sweet-spot / rebound halo facing the boxer
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const haloRing = new THREE.Mesh(new THREE.RingGeometry(0.155, 0.178, 32), this.haloMat);
    haloRing.position.set(0, 0, 0.14);
    haloRing.userData.interactiveTag = 'double_end_bag';
    this.ballGroup.add(haloRing);

    this.syncCords();
    this.group.visible = false;
  }

  public setTension(tension: DoubleEndTension) {
    this.tension = tension;
  }

  public setReboundCue(active: boolean) {
    this.reboundCue = active;
  }

  public isInSweetSpot(): boolean {
    return Math.abs(this.posX) < 0.18 && this.posZ > -0.2 && this.posZ < 0.26;
  }

  public strike(power = 1.0, lateralX = 0, verticalY = 0) {
    const p = THREE.MathUtils.clamp(power, 0.6, 1.5);
    // Drive ball away along -Z and whip laterally so user tracks a genuinely moving target
    this.velZ -= 6.4 * p;
    this.velX += lateralX * 3.9 * p;
    this.velY += verticalY * 1.4 * p;
    this.squash = 1.0;
    this.snapGlow = 1.0;
  }

  private alignCord(mesh: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3) {
    _debMid.addVectors(start, end).multiplyScalar(0.5);
    _debDir.subVectors(end, start);
    const len = Math.max(0.05, _debDir.length());
    _debDir.divideScalar(len);
    _debQuat.setFromUnitVectors(_debUp, _debDir);
    mesh.position.copy(_debMid);
    mesh.quaternion.copy(_debQuat);
    // Slight elastic thinning as the cord stretches
    const stretchRatio = THREE.MathUtils.clamp(1.04 / len, 0.72, 1.08);
    mesh.scale.set(stretchRatio, len, stretchRatio);
  }

  private syncCords() {
    const bx = this.ballGroup.position.x;
    const by = this.ballGroup.position.y;
    const bz = this.ballGroup.position.z;

    // Upper cord: ceiling carabiner -> ball top D-ring
    _debStart.set(0, this.ceilingY, this.baseZ);
    _debEnd.set(bx, by + this.strapOffset, bz);
    this.alignCord(this.upperCordMesh, _debStart, _debEnd);

    // Lower cord: floor weight ring -> ball bottom D-ring
    _debStart.set(0, this.floorY + 0.02, this.baseZ);
    _debEnd.set(bx, by - this.strapOffset, bz);
    this.alignCord(this.lowerCordMesh, _debStart, _debEnd);
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);
    const cfg = DoubleEndBag3D.TENSION_PHYSICS[this.tension];

    // Nonlinear bungee restoring stiffness increases quadratically with horizontal stretch
    const rSq = this.posX * this.posX + this.posZ * this.posZ;
    const effStiffness = cfg.stiffness * (1 + 2.35 * rSq);

    const accX = -effStiffness * this.posX - cfg.damping * this.velX;
    const accZ = -effStiffness * this.posZ - cfg.damping * this.velZ;
    const accY = -(cfg.stiffness * 1.35) * this.posY - (cfg.damping * 1.45) * this.velY;

    this.velX += accX * dt;
    this.velZ += accZ * dt;
    this.velY += accY * dt;

    this.posX += this.velX * dt;
    this.posZ += this.velZ * dt;
    this.posY += this.velY * dt;

    // Safety bounds: keep ball strictly well in front of POV camera (z = 2.42)
    // Max world Z = baseZ (0.96) + 0.56 + radius (0.13) = 1.65 << 2.42
    if (this.posZ > 0.56) {
      this.posZ = 0.56;
      this.velZ = -Math.abs(this.velZ) * 0.72;
    } else if (this.posZ < -0.58) {
      this.posZ = -0.58;
      this.velZ = Math.abs(this.velZ) * 0.72;
    }
    this.posX = THREE.MathUtils.clamp(this.posX, -0.54, 0.54);
    this.posY = THREE.MathUtils.clamp(this.posY, -0.14, 0.14);

    // Subtle organic idle micro-sway so the suspended ball always feels alive
    const idleX = Math.sin(elapsed * 2.4) * cfg.idleAmp;
    const idleZ = Math.cos(elapsed * 1.9) * (cfg.idleAmp * 0.6);

    this.ballGroup.position.set(
      this.posX + idleX,
      this.baseY + this.posY,
      this.baseZ + this.posZ + idleZ
    );

    // Realistic cord-pull tilt toward anchor vector
    this.ballGroup.rotation.z = THREE.MathUtils.clamp(-this.posX * 0.75, -0.42, 0.42);
    this.ballGroup.rotation.x = THREE.MathUtils.clamp(this.posZ * 0.75, -0.42, 0.42);

    // Snappy leather squash-and-stretch on impact
    this.squash = THREE.MathUtils.damp(this.squash, 0, 14, dt);
    this.snapGlow = THREE.MathUtils.damp(this.snapGlow, 0, 7, dt);
    this.ballMesh.scale.set(
      1 + this.squash * 0.16,
      1 + this.squash * 0.08,
      1 - this.squash * 0.22
    );

    this.syncCords();

    // Dynamic visual target cue: crimson on rebound warning, emerald on clean snap / sweet spot
    const sweet = this.isInSweetSpot();
    if (this.reboundCue) {
      const pulse = 0.52 + Math.sin(elapsed * 22) * 0.34;
      this.haloMat.color.setHex(0xef4444);
      this.haloMat.opacity = pulse;
      this.equatorMat.emissive.setHex(0xef4444);
      this.equatorMat.emissiveIntensity = 0.45;
    } else if (this.snapGlow > 0.22 || sweet) {
      this.haloMat.color.setHex(0x10b981);
      this.haloMat.opacity = 0.36 + this.snapGlow * 0.55;
      this.equatorMat.emissive.setHex(0x10b981);
      this.equatorMat.emissiveIntensity = this.snapGlow * 0.65;
    } else {
      this.haloMat.color.setHex(0x38bdf8);
      this.haloMat.opacity = 0.32;
      this.equatorMat.emissiveIntensity = 0.0;
    }
  }

  public dispose() {
    this.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
  }
}



