import * as THREE from 'three';
import type { MoveId, StickAttackType } from '../types/boxing';
import {
  createContactShadowTexture,
  createFocusMittTexture,
  createHeavyBagTexture,
  createRingCanvasTexture,
} from './proceduralTextures';

/** Grounded 3D Championship Ring floor, corner posts, and tensioned ropes */
export class BoxingRingStage {
  public readonly group = new THREE.Group();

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

    // Subtle platform skirt lip around canvas
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(7.35, 0.35, 7.35),
      new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.78, metalness: 0.1 })
    );
    skirt.position.y = -0.18;
    this.group.add(skirt);

    // Soft radial contact shadow directly beneath fighter (offset Y >= 0.02 to prevent Z-fighting)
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

    // Corner posts (back two corners & far side corners for clear open front sightline)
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
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.55, 16), postMat);
      post.position.set(x, 0.775, z);
      post.castShadow = true;
      this.group.add(post);

      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.115, 0.115, 1.25, 16),
        isCrimson ? redPadMat : slatePadMat
      );
      pad.position.set(x, 0.8, z);
      this.group.add(pad);
    });

    // Three tensioned ring ropes on Back, Left, and Right (Front stays open for clean camera!)
    const ropeHeights = [0.46, 0.88, 1.3];
    const ropeColors = [0xdc2626, 0xe2e8f0, 0xdc2626];
    ropeHeights.forEach((y, idx) => {
      const ropeMat = new THREE.MeshStandardMaterial({
        color: ropeColors[idx],
        roughness: 0.55,
        metalness: 0.1,
      });

      // Back rope
      const backRope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.5, 10), ropeMat);
      backRope.rotation.z = Math.PI / 2;
      backRope.position.set(0, y, -3.25);
      this.group.add(backRope);

      // Left rope
      const leftRope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.5, 10), ropeMat);
      leftRope.rotation.x = Math.PI / 2;
      leftRope.position.set(-3.25, y, 0);
      this.group.add(leftRope);

      // Right rope
      const rightRope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 6.5, 10), ropeMat);
      rightRope.rotation.x = Math.PI / 2;
      rightRope.position.set(3.25, y, 0);
      this.group.add(rightRope);
    });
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

/** True 3D Focus Mitts with dynamic numbered target bullseye & spring impact recoil */
export class FocusMitts3D {
  public readonly group = new THREE.Group();
  public readonly leftMitt = new THREE.Group();
  public readonly rightMitt = new THREE.Group();

  private leftFaceMat: THREE.MeshStandardMaterial;
  private rightFaceMat: THREE.MeshStandardMaterial;
  private leftRingMat: THREE.MeshBasicMaterial;
  private rightRingMat: THREE.MeshBasicMaterial;
  private maxAnisotropy: number;

  private leftTargetPos = new THREE.Vector3(-0.36, 1.42, 0.82);
  private rightTargetPos = new THREE.Vector3(0.36, 1.42, 0.82);
  private leftTargetRot = new THREE.Euler(0, 0.14, 0);
  private rightTargetRot = new THREE.Euler(0, -0.14, 0);

  private leftRecoil = 0;
  private rightRecoil = 0;
  private hitFlashTimer = 0;
  private activeSide: 'left' | 'right' = 'left';
  private activeLabel = '1';

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;
    this.leftFaceMat = new THREE.MeshStandardMaterial({
      map: createFocusMittTexture('1', true, false, maxAnisotropy),
      roughness: 0.42,
      metalness: 0.05,
    });
    this.rightFaceMat = new THREE.MeshStandardMaterial({
      map: createFocusMittTexture('2', false, false, maxAnisotropy),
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
      color: 0x16181e,
      roughness: 0.36,
      metalness: 0.08,
      clearcoat: 0.4,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.35,
      metalness: 0.12,
    });

    // Sculpted teardrop padded mitt body
    const bodyGeo = new THREE.CylinderGeometry(0.165, 0.135, 0.095, 24);
    bodyGeo.rotateX(Math.PI / 2);
    bodyGeo.scale(0.92, 1.18, 1.0);
    const body = new THREE.Mesh(bodyGeo, shellMat);
    body.userData.interactiveTag = hitTag;
    body.castShadow = true;
    container.add(body);

    // Crimson padded edge rim
    const rimGeo = new THREE.TorusGeometry(0.158, 0.022, 12, 28);
    rimGeo.scale(0.92, 1.16, 1.0);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.z = 0.036;
    container.add(rim);

    // Front striking target face disc (textured with crisp numeral)
    const faceGeo = new THREE.CircleGeometry(0.15, 28);
    faceGeo.scale(0.92, 1.15, 1.0);
    const face = new THREE.Mesh(faceGeo, faceMat);
    face.position.z = 0.052;
    face.userData.interactiveTag = hitTag;
    container.add(face);

    // Crisp outer active indicator ring
    const ringGeo = new THREE.RingGeometry(0.185, 0.205, 32);
    ringGeo.scale(0.92, 1.15, 1.0);
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.055;
    container.add(ring);
  }

  public setTargetPrompt(move: Exclude<MoveId, 'idle'>, label: string, side: 'left' | 'right') {
    this.activeSide = side;
    this.activeLabel = label;

    // Reset base resting positions
    this.leftTargetPos.set(-0.34, 1.44, 0.88);
    this.rightTargetPos.set(0.34, 1.44, 0.88);
    this.leftTargetRot.set(0, 0.18, 0);
    this.rightTargetRot.set(0, -0.18, 0);

    // Orient the active mitt to authentic coach angle!
    const activePos = side === 'left' ? this.leftTargetPos : this.rightTargetPos;
    const activeRot = side === 'left' ? this.leftTargetRot : this.rightTargetRot;

    if (move === 'jab' || move === 'cross') {
      activePos.set(side === 'left' ? -0.22 : 0.22, 1.5, 1.08);
      activeRot.set(0, side === 'left' ? 0.1 : -0.1, 0);
    } else if (move === 'lead_hook' || move === 'rear_hook') {
      activePos.set(side === 'left' ? -0.44 : 0.44, 1.48, 1.05);
      activeRot.set(0, side === 'left' ? 0.88 : -0.88, 0);
    } else if (move === 'lead_uppercut' || move === 'rear_uppercut') {
      activePos.set(side === 'left' ? -0.18 : 0.18, 1.38, 1.12);
      activeRot.set(0.85, 0, 0);
    } else if (move === 'body_left' || move === 'body_right') {
      activePos.set(side === 'left' ? -0.32 : 0.32, 1.08, 1.05);
      activeRot.set(-0.18, side === 'left' ? 0.55 : -0.55, 0);
    }

    this.refreshTextures(false);
  }

  private refreshTextures(hitFlash: boolean) {
    const oldL = this.leftFaceMat.map;
    const oldR = this.rightFaceMat.map;

    this.leftFaceMat.map = createFocusMittTexture(
      this.activeSide === 'left' ? this.activeLabel : '·',
      this.activeSide === 'left',
      hitFlash && this.activeSide === 'left',
      this.maxAnisotropy
    );
    this.rightFaceMat.map = createFocusMittTexture(
      this.activeSide === 'right' ? this.activeLabel : '·',
      this.activeSide === 'right',
      hitFlash && this.activeSide === 'right',
      this.maxAnisotropy
    );

    this.leftFaceMat.needsUpdate = true;
    this.rightFaceMat.needsUpdate = true;
    oldL?.dispose();
    oldR?.dispose();

    this.leftRingMat.color.setHex(
      hitFlash && this.activeSide === 'left' ? 0x10b981 : this.activeSide === 'left' ? 0xef4444 : 0x475569
    );
    this.leftRingMat.opacity = this.activeSide === 'left' ? 0.92 : 0.16;

    this.rightRingMat.color.setHex(
      hitFlash && this.activeSide === 'right' ? 0x10b981 : this.activeSide === 'right' ? 0xf59e0b : 0x475569
    );
    this.rightRingMat.opacity = this.activeSide === 'right' ? 0.92 : 0.16;
  }

  public triggerHit(side?: 'left' | 'right') {
    const target = side ?? this.activeSide;
    if (target === 'left') this.leftRecoil = 0.24;
    else this.rightRecoil = 0.24;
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

    const bob = Math.sin(elapsed * 3.4) * 0.025;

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

/** Suspended 3D Leather Heavy Bag with second-order pendulum physics & impact squash */
export class HeavyBag3D {
  public readonly group = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private readonly bagBody: THREE.Mesh;
  private readonly impactRing: THREE.Mesh;
  private readonly impactRingMat: THREE.MeshBasicMaterial;

  private angleX = 0;
  private angleZ = 0;
  private velX = 0;
  private velZ = 0;
  private squash = 0;
  private ringFlash = 0;

  constructor(maxAnisotropy: number) {
    // Pivot point overhead at y = 2.95
    this.pivot.position.set(0, 2.95, 0.72);
    this.group.add(this.pivot);

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.24,
      metalness: 0.9,
    });

    // Overhead swivel mount
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16), metalMat);
    this.pivot.add(mount);

    // 4 heavy steel hanging chains converging to D-rings
    const chainTopY = -0.05;
    const chainBotY = -0.82;
    const angles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
    angles.forEach((a) => {
      const top = new THREE.Vector3(0, chainTopY, 0);
      const bot = new THREE.Vector3(Math.cos(a) * 0.22, chainBotY, Math.sin(a) * 0.22);
      const curve = new THREE.LineCurve3(top, bot);
      const chainGeo = new THREE.TubeGeometry(curve, 8, 0.011, 8, false);
      const chainMesh = new THREE.Mesh(chainGeo, metalMat);
      this.pivot.add(chainMesh);

      const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 16), metalMat);
      dRing.position.copy(bot);
      this.pivot.add(dRing);
    });

    // Sculpted heavy leather punching bag
    const bagTex = createHeavyBagTexture(maxAnisotropy);
    const bagMat = new THREE.MeshPhysicalMaterial({
      map: bagTex,
      roughness: 0.44,
      metalness: 0.06,
      clearcoat: 0.22,
    });
    const bagGeo = new THREE.CapsuleGeometry(0.245, 1.02, 14, 28);
    this.bagBody = new THREE.Mesh(bagGeo, bagMat);
    this.bagBody.position.y = -1.56;
    this.bagBody.castShadow = true;
    this.bagBody.receiveShadow = true;
    this.bagBody.userData.interactiveTag = 'heavy_bag';
    this.pivot.add(this.bagBody);

    // Impact shockwave ring on strike
    this.impactRingMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.impactRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.31, 32), this.impactRingMat);
    this.impactRing.position.set(0, -1.45, 0.25);
    this.pivot.add(this.impactRing);

    this.group.visible = false;
  }

  public strike(power = 1.0, lateral = 0) {
    // Impulse kicks bag away from striker (-Z / -X rotation)
    this.velX -= 2.9 * power;
    this.velZ += lateral * 2.1 * power;
    this.squash = Math.min(0.14, 0.09 * power);
    this.ringFlash = 1.0;
  }

  public update(delta: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);

    // Pendulum spring-damper physics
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

    // Leather squash-and-recover
    this.squash = THREE.MathUtils.damp(this.squash, 0, 14, dt);
    this.bagBody.scale.set(1 + this.squash * 0.5, 1, 1 - this.squash);

    // Impact flash ring expansion
    if (this.ringFlash > 0.01) {
      this.ringFlash = THREE.MathUtils.damp(this.ringFlash, 0, 10, dt);
      this.impactRingMat.opacity = this.ringFlash * 0.8;
      const sc = 1 + (1 - this.ringFlash) * 0.8;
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

/** True 3D Foam Sparring Sticks thrusting along Z-depth toward the viewer */
export class SparringSticks3D {
  public readonly group = new THREE.Group();
  private readonly leftStick = new THREE.Group();
  private readonly rightStick = new THREE.Group();
  private readonly duckBar = new THREE.Group();

  private activeType: StickAttackType | null = null;
  private attackProgress = 0;

  constructor() {
    this.buildStick(this.leftStick, 0xdc2626);
    this.buildStick(this.rightStick, 0xf59e0b);
    this.buildStick(this.duckBar, 0xef4444);

    // Rest positions flanking the coach
    this.leftStick.position.set(-0.62, 1.48, 0.55);
    this.leftStick.rotation.set(0.32, 0.25, 0.15);

    this.rightStick.position.set(0.62, 1.48, 0.55);
    this.rightStick.rotation.set(0.32, -0.25, -0.15);

    // Horizontal overhead sweeping stick for duck / roll
    this.duckBar.position.set(0, 1.98, 0.45);
    this.duckBar.rotation.set(0, 0, Math.PI / 2);
    this.duckBar.visible = false;

    this.group.add(this.leftStick, this.rightStick, this.duckBar);
    this.group.visible = false;
  }

  private buildStick(container: THREE.Group, accentColor: number) {
    const foamMat = new THREE.MeshPhysicalMaterial({
      color: accentColor,
      roughness: 0.48,
      metalness: 0.04,
      clearcoat: 0.2,
    });
    const gripMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.72,
      metalness: 0.1,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.35,
      metalness: 0.1,
    });

    // Main padded foam shaft pointing along +Z
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.62, 18), foamMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.28;
    shaft.castShadow = true;
    container.add(shaft);

    // Rounded foam tip
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 14), foamMat);
    tip.position.z = 0.59;
    container.add(tip);

    // Depth-tracking crisp white stripes near tip
    [0.44, 0.5].forEach((zPos) => {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0375, 0.0375, 0.018, 18), stripeMat);
      band.rotation.x = Math.PI / 2;
      band.position.z = zPos;
      container.add(band);
    });

    // Matte black handle grip
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.18, 16), gripMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.z = -0.1;
    container.add(grip);
  }

  public setAttack(type: StickAttackType | null, progress: number) {
    this.activeType = type;
    this.attackProgress = THREE.MathUtils.clamp(progress, 0, 1.2);
  }

  public update(delta: number, elapsed: number) {
    if (!this.group.visible) return;
    const dt = Math.min(delta, 0.05);
    const idleBob = Math.sin(elapsed * 3.8) * 0.03;

    // Default resting targets
    let lX = -0.58;
    let lY = 1.48 + idleBob;
    let lZ = 0.52;
    let lRx = 0.35;

    let rX = 0.58;
    let rY = 1.48 - idleBob;
    let rZ = 0.52;
    let rRx = 0.35;

    this.duckBar.visible = this.activeType === 'overhead_duck';

    const thrust = this.activeType
      ? Math.sin(Math.min(1, this.attackProgress) * Math.PI)
      : 0;

    if (this.activeType === 'left_high') {
      // Thrusts directly into the left head lane toward viewer!
      lX = THREE.MathUtils.lerp(-0.52, -0.22, thrust);
      lY = THREE.MathUtils.lerp(1.48, 1.56, thrust);
      lZ = THREE.MathUtils.lerp(0.55, 1.92, thrust);
      lRx = THREE.MathUtils.lerp(0.35, 0.02, thrust);
    } else if (this.activeType === 'right_high') {
      rX = THREE.MathUtils.lerp(0.52, 0.22, thrust);
      rY = THREE.MathUtils.lerp(1.48, 1.56, thrust);
      rZ = THREE.MathUtils.lerp(0.55, 1.92, thrust);
      rRx = THREE.MathUtils.lerp(0.35, 0.02, thrust);
    } else if (this.activeType === 'overhead_duck') {
      this.duckBar.position.set(
        THREE.MathUtils.lerp(-0.8, 0.8, Math.min(1, this.attackProgress)),
        1.56,
        THREE.MathUtils.lerp(0.75, 1.85, thrust)
      );
      this.duckBar.rotation.set(0, 0, Math.PI / 2);
    }

    this.leftStick.position.x = THREE.MathUtils.damp(this.leftStick.position.x, lX, 18, dt);
    this.leftStick.position.y = THREE.MathUtils.damp(this.leftStick.position.y, lY, 18, dt);
    this.leftStick.position.z = THREE.MathUtils.damp(this.leftStick.position.z, lZ, 18, dt);
    this.leftStick.rotation.x = THREE.MathUtils.damp(this.leftStick.rotation.x, lRx, 18, dt);

    this.rightStick.position.x = THREE.MathUtils.damp(this.rightStick.position.x, rX, 18, dt);
    this.rightStick.position.y = THREE.MathUtils.damp(this.rightStick.position.y, rY, 18, dt);
    this.rightStick.position.z = THREE.MathUtils.damp(this.rightStick.position.z, rZ, 18, dt);
    this.rightStick.rotation.x = THREE.MathUtils.damp(this.rightStick.rotation.x, rRx, 18, dt);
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
