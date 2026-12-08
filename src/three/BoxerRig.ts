import * as THREE from 'three';
import type { BoxerSkin, MoveId, SparringVisualAction, Stance } from '../types/boxing';
import { BOXING_MOVES } from '../data/boxingData';

interface LimbPose {
  shoulderX: number;
  shoulderY: number;
  shoulderZ: number;
  elbowX: number;
  elbowZ: number;
}

interface BodyPose {
  rootX: number;
  rootY: number;
  rootZ: number;
  rootYaw: number;
  pelvisY: number;
  pelvisYaw: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  leftArm: LimbPose;
  rightArm: LimbPose;
  leftKnee: number;
  rightKnee: number;
}

function clonePose(p: BodyPose): BodyPose {
  return {
    ...p,
    leftArm: { ...p.leftArm },
    rightArm: { ...p.rightArm },
  };
}

// Orthodox guard stance (left foot/hand forward, facing +Z toward viewer)
const BASE_GUARD_POSE: BodyPose = {
  rootX: 0,
  rootY: 0,
  rootZ: 0,
  rootYaw: -0.34,
  pelvisY: 0.96,
  pelvisYaw: 0,
  torsoPitch: 0.1,
  torsoYaw: 0.08,
  torsoRoll: 0.03,
  headYaw: 0.24,
  headPitch: 0.08,
  headRoll: 0.04,
  leftArm: {
    shoulderX: -0.82,
    shoulderY: 0.26,
    shoulderZ: 0.24,
    elbowX: -1.78,
    elbowZ: -0.18,
  },
  rightArm: {
    shoulderX: -0.74,
    shoulderY: -0.32,
    shoulderZ: -0.26,
    elbowX: -1.96,
    elbowZ: 0.22,
  },
  leftKnee: 0.16,
  rightKnee: 0.2,
};

function lerpVal(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export class BoxerRig {
  public readonly root = new THREE.Group();

  // Hierarchical rig joints
  private readonly pelvis = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly neck = new THREE.Group();
  private readonly headGroup = new THREE.Group();

  private readonly leftShoulder = new THREE.Group();
  private readonly leftElbow = new THREE.Group();
  private readonly leftGlove = new THREE.Group();

  private readonly rightShoulder = new THREE.Group();
  private readonly rightElbow = new THREE.Group();
  private readonly rightGlove = new THREE.Group();

  private readonly leftHip = new THREE.Group();
  private readonly leftKnee = new THREE.Group();
  private readonly rightHip = new THREE.Group();
  private readonly rightKnee = new THREE.Group();

  // Materials for instant skin toggle (athletic PBR vs cyber-holo simulator)
  private skinMat: THREE.MeshPhysicalMaterial;
  private shortsMat: THREE.MeshStandardMaterial;
  private shortsTrimMat: THREE.MeshStandardMaterial;
  private gloveLeatherMat: THREE.MeshPhysicalMaterial;
  private leftGloveMat: THREE.MeshPhysicalMaterial;
  private rightGloveMat: THREE.MeshPhysicalMaterial;
  private gloveGoldMat: THREE.MeshStandardMaterial;
  private wrapMat: THREE.MeshStandardMaterial;
  private bootMat: THREE.MeshStandardMaterial;
  private hairMat: THREE.MeshStandardMaterial;
  private jointRings: THREE.Mesh[] = [];
  private jointRingMat: THREE.MeshStandardMaterial;

  // Kinetic strike trail arcs
  private leftTrailMesh: THREE.Mesh;
  private rightTrailMesh: THREE.Mesh;
  private trailMatLeft: THREE.MeshBasicMaterial;
  private trailMatRight: THREE.MeshBasicMaterial;

  private stance: Stance = 'orthodox';
  private skin: BoxerSkin = 'athletic';

  private activeMove: MoveId = 'idle';
  private moveElapsed = 0;
  private moveDuration = 0.45;
  private speedMultiplier = 1.0;

  // Close-up POV Sparring live kinematics
  private sparringMode = false;
  private sparringAction: SparringVisualAction = 'idle';
  private sparringActionTimer = 0;
  private sparringTargetDepthZ = 0;
  private sparringCurrentDepthZ = 0;
  private sparringTargetX = 0;
  private sparringCurrentX = 0;
  private sparringTargetYaw = -0.18;
  private sparringCurrentYaw = -0.18;
  private hitRecoilImpulse = 0;

  private currentPose: BodyPose = clonePose(BASE_GUARD_POSE);
  private targetPose: BodyPose = clonePose(BASE_GUARD_POSE);

  constructor() {
    this.skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xc68b67,
      roughness: 0.56,
      metalness: 0.02,
      clearcoat: 0.08,
      clearcoatRoughness: 0.55,
    });

    this.shortsMat = new THREE.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.62,
      metalness: 0.12,
    });

    this.shortsTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.24,
      metalness: 0.84,
    });

    this.gloveLeatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      roughness: 0.3,
      metalness: 0.06,
      clearcoat: 0.55,
      clearcoatRoughness: 0.25,
    });
    this.leftGloveMat = this.gloveLeatherMat.clone();
    this.rightGloveMat = this.gloveLeatherMat.clone();

    this.gloveGoldMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.22,
      metalness: 0.88,
    });

    this.wrapMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.85,
      metalness: 0.02,
    });

    this.bootMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.45,
      metalness: 0.15,
    });

    this.hairMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.82,
      metalness: 0.04,
    });

    this.jointRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.8,
      transparent: true,
      opacity: 0,
    });

    this.trailMatLeft = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.trailMatRight = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.leftTrailMesh = this.createStrikeTrail(this.trailMatLeft);
    this.rightTrailMesh = this.createStrikeTrail(this.trailMatRight);

    this.buildAnatomy();
    this.applyPoseToHierarchy(this.currentPose);
  }

  private createStrikeTrail(mat: THREE.MeshBasicMaterial): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.04, -0.22),
      new THREE.Vector3(0, -0.02, -0.48),
    ]);
    const geo = new THREE.TubeGeometry(curve, 14, 0.028, 8, false);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    return mesh;
  }

  private addJointRing(parent: THREE.Object3D, radius: number, rx = Math.PI / 2) {
    const geo = new THREE.TorusGeometry(radius, 0.008, 10, 28);
    const ring = new THREE.Mesh(geo, this.jointRingMat);
    ring.rotation.x = rx;
    parent.add(ring);
    this.jointRings.push(ring);
  }

  private createSculptedGlove(isLeft: boolean): THREE.Group {
    const g = new THREE.Group();
    const mirror = isLeft ? 1 : -1;
    const mat = isLeft ? this.leftGloveMat : this.rightGloveMat;

    // Wrist tape cuff
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.09, 16), this.wrapMat);
    tape.position.y = -0.03;
    tape.castShadow = true;
    g.add(tape);

    // Leather wrist cuff
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.06, 0.11, 18),
      mat
    );
    cuff.position.y = 0.035;
    cuff.castShadow = true;
    g.add(cuff);

    // Satin gold championship wrist band
    const goldBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.071, 0.068, 0.032, 20),
      this.gloveGoldMat
    );
    goldBand.position.y = 0.015;
    g.add(goldBand);

    // Sculpted padded fist dome (layered ellipsoid)
    const fistGeo = new THREE.SphereGeometry(0.095, 22, 18);
    fistGeo.scale(1.02, 1.18, 0.92);
    const fist = new THREE.Mesh(fistGeo, mat);
    fist.position.set(0, 0.135, 0.012);
    fist.castShadow = true;
    g.add(fist);

    // Knuckle ridge cap
    const knuckleGeo = new THREE.SphereGeometry(0.076, 18, 14);
    knuckleGeo.scale(1.08, 0.65, 0.88);
    const knuckle = new THREE.Mesh(knuckleGeo, mat);
    knuckle.position.set(0, 0.205, 0.024);
    knuckle.castShadow = true;
    g.add(knuckle);

    // Attached padded thumb
    const thumbGeo = new THREE.CapsuleGeometry(0.032, 0.065, 8, 12);
    const thumb = new THREE.Mesh(thumbGeo, mat);
    thumb.position.set(-mirror * 0.074, 0.125, 0.038);
    thumb.rotation.z = mirror * 0.38;
    thumb.rotation.x = 0.25;
    thumb.castShadow = true;
    g.add(thumb);

    return g;
  }

  private buildAnatomy() {
    // Pelvis / Shorts core (grounded via leg heights so feet sit at y=0)
    this.pelvis.position.set(0, 0.96, 0);
    this.root.add(this.pelvis);

    // Satin gold championship waistband
    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.172, 0.175, 0.075, 24),
      this.shortsTrimMat
    );
    waistband.position.y = 0.06;
    waistband.scale.set(1.12, 1, 0.78);
    waistband.castShadow = true;
    this.pelvis.add(waistband);

    // Boxing shorts pelvis block
    const shortsMain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.178, 0.195, 0.2, 24),
      this.shortsMat
    );
    shortsMain.position.y = -0.06;
    shortsMain.scale.set(1.12, 1, 0.8);
    shortsMain.castShadow = true;
    this.pelvis.add(shortsMain);

    // Torso group pivoting at waist
    this.torso.position.set(0, 0.09, 0);
    this.pelvis.add(this.torso);

    // Sculpted V-taper torso via LatheGeometry
    const torsoPts = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.155, 0.01),
      new THREE.Vector2(0.148, 0.12), // athletic waist
      new THREE.Vector2(0.176, 0.26), // lats flare
      new THREE.Vector2(0.215, 0.42), // broad chest
      new THREE.Vector2(0.185, 0.5),  // traps/clavicle
      new THREE.Vector2(0.08, 0.53),
      new THREE.Vector2(0.01, 0.54),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 28);
    torsoGeo.scale(1.14, 1, 0.72);
    const torsoMesh = new THREE.Mesh(torsoGeo, this.skinMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    this.torso.add(torsoMesh);

    // Sculpted pectoral accents for athletic depth
    [-0.085, 0.085].forEach((px) => {
      const pecGeo = new THREE.SphereGeometry(0.092, 18, 14);
      pecGeo.scale(1.05, 0.8, 0.62);
      const pec = new THREE.Mesh(pecGeo, this.skinMat);
      pec.position.set(px, 0.37, 0.11);
      pec.castShadow = true;
      this.torso.add(pec);
    });

    // Subtle athletic shoulder-trap bridge
    const traps = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.16, 0.11, 20), this.skinMat);
    traps.position.set(0, 0.5, -0.01);
    traps.scale.set(1.35, 1, 0.68);
    this.torso.add(traps);

    // Neck & Head
    this.neck.position.set(0, 0.53, 0.01);
    this.torso.add(this.neck);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.074, 0.12, 18), this.skinMat);
    neckMesh.position.y = 0.05;
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);

    this.headGroup.position.set(0, 0.15, 0.01);
    this.neck.add(this.headGroup);

    // Sculpted cranium + jaw
    const craniumGeo = new THREE.SphereGeometry(0.112, 24, 20);
    craniumGeo.scale(0.92, 1.12, 1.0);
    const cranium = new THREE.Mesh(craniumGeo, this.skinMat);
    cranium.position.y = 0.04;
    cranium.castShadow = true;
    this.headGroup.add(cranium);

    const jawGeo = new THREE.CylinderGeometry(0.082, 0.06, 0.09, 18);
    const jaw = new THREE.Mesh(jawGeo, this.skinMat);
    jaw.position.set(0, -0.032, 0.025);
    jaw.scale.set(0.95, 1, 0.92);
    jaw.castShadow = true;
    this.headGroup.add(jaw);

    // Athletic cropped hair cap
    const hairGeo = new THREE.SphereGeometry(0.115, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.54);
    hairGeo.scale(0.94, 1.1, 1.02);
    const hair = new THREE.Mesh(hairGeo, this.hairMat);
    hair.position.set(0, 0.048, -0.008);
    this.headGroup.add(hair);

    // Sleek crimson athletic headband
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.104, 0.014, 10, 28),
      this.gloveLeatherMat
    );
    band.rotation.x = Math.PI / 2 - 0.12;
    band.position.set(0, 0.088, 0.002);
    band.scale.set(0.94, 1.02, 1);
    this.headGroup.add(band);

    // Subtle brow & nose bridge silhouette for unmistakable facing direction
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.046, 10), this.skinMat);
    nose.position.set(0, 0.022, 0.112);
    nose.rotation.x = Math.PI * 0.42;
    this.headGroup.add(nose);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.018, 0.03), this.hairMat);
    brow.position.set(0, 0.056, 0.096);
    this.headGroup.add(brow);

    // Arms (Left & Right)
    this.buildArm(true, this.leftShoulder, this.leftElbow, this.leftGlove, this.leftTrailMesh);
    this.buildArm(false, this.rightShoulder, this.rightElbow, this.rightGlove, this.rightTrailMesh);

    // Legs (Left & Right)
    this.buildLeg(true, this.leftHip, this.leftKnee);
    this.buildLeg(false, this.rightHip, this.rightKnee);
  }

  private buildArm(
    isLeft: boolean,
    shoulder: THREE.Group,
    elbow: THREE.Group,
    gloveMount: THREE.Group,
    trail: THREE.Mesh
  ) {
    const side = isLeft ? 1 : -1;
    shoulder.position.set(side * 0.255, 0.455, 0.0);
    this.torso.add(shoulder);

    // Sculpted deltoid cap
    const deltGeo = new THREE.SphereGeometry(0.082, 18, 16);
    deltGeo.scale(0.96, 1.12, 0.96);
    const delt = new THREE.Mesh(deltGeo, this.skinMat);
    delt.castShadow = true;
    shoulder.add(delt);
    this.addJointRing(shoulder, 0.086);

    // Upper arm (bicep/tricep)
    const upperGeo = new THREE.CapsuleGeometry(0.055, 0.2, 10, 16);
    const upper = new THREE.Mesh(upperGeo, this.skinMat);
    upper.position.y = -0.155;
    upper.castShadow = true;
    shoulder.add(upper);

    // Elbow pivot
    elbow.position.set(0, -0.3, 0);
    shoulder.add(elbow);
    this.addJointRing(elbow, 0.058);

    // Forearm
    const foreGeo = new THREE.CylinderGeometry(0.048, 0.038, 0.24, 16);
    const fore = new THREE.Mesh(foreGeo, this.skinMat);
    fore.position.y = -0.125;
    fore.castShadow = true;
    elbow.add(fore);

    // Glove mounted at wrist
    gloveMount.position.set(0, -0.255, 0);
    gloveMount.rotation.x = Math.PI; // orient fist outward along forearm
    elbow.add(gloveMount);

    const glove = this.createSculptedGlove(isLeft);
    gloveMount.add(glove);

    trail.position.set(0, 0.16, 0.02);
    gloveMount.add(trail);
  }

  private buildLeg(isLeft: boolean, hip: THREE.Group, knee: THREE.Group) {
    const side = isLeft ? 1 : -1;
    // Staggered boxing stance foot placement
    hip.position.set(side * 0.118, -0.1, isLeft ? 0.14 : -0.16);
    this.pelvis.add(hip);

    // Shorts leg sleeve
    const shortLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.098, 0.26, 18),
      this.shortsMat
    );
    shortLeg.position.y = -0.12;
    shortLeg.castShadow = true;
    hip.add(shortLeg);

    // Crimson athletic side stripe on shorts
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.24, 0.045),
      this.gloveLeatherMat
    );
    stripe.position.set(side * 0.098, -0.12, 0);
    hip.add(stripe);

    // Lower thigh
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.2, 8, 16), this.skinMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    hip.add(thigh);

    // Knee pivot
    knee.position.set(0, -0.42, 0);
    hip.add(knee);
    this.addJointRing(knee, 0.066);

    // Calf
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.042, 0.34, 16), this.skinMat);
    calf.position.y = -0.18;
    calf.castShadow = true;
    knee.add(calf);

    // High-top boxing boot
    const bootShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.048, 0.16, 16),
      this.bootMat
    );
    bootShaft.position.y = -0.33;
    bootShaft.castShadow = true;
    knee.add(bootShaft);

    const bootTrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.051, 0.022, 16),
      this.gloveGoldMat
    );
    bootTrim.position.y = -0.255;
    knee.add(bootTrim);

    // Boot foot planted flush on y=0
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.062, 0.21), this.bootMat);
    foot.position.set(0, -0.415, 0.055);
    foot.castShadow = true;
    knee.add(foot);
  }

  public setStance(stance: Stance) {
    this.stance = stance;
  }

  public setSpeed(speed: number) {
    this.speedMultiplier = THREE.MathUtils.clamp(speed, 0.25, 1.5);
  }

  public setSkin(skin: BoxerSkin) {
    this.skin = skin;
    if (skin === 'holo') {
      this.skinMat.color.setHex(0x1e293b);
      this.skinMat.roughness = 0.22;
      this.skinMat.metalness = 0.72;
      this.skinMat.clearcoat = 0.85;

      this.shortsMat.color.setHex(0x0f172a);
      this.shortsTrimMat.color.setHex(0x38bdf8);

      this.gloveLeatherMat.color.setHex(0xef4444);
      this.gloveLeatherMat.emissive.setHex(0x7f1d1d);
      this.gloveLeatherMat.emissiveIntensity = 0.55;
      this.leftGloveMat.color.setHex(0xef4444);
      this.rightGloveMat.color.setHex(0xef4444);
      this.gloveGoldMat.color.setHex(0x38bdf8);

      this.jointRingMat.opacity = 0.9;
    } else {
      this.skinMat.color.setHex(0xc68b67);
      this.skinMat.roughness = 0.56;
      this.skinMat.metalness = 0.02;
      this.skinMat.clearcoat = 0.08;

      this.shortsMat.color.setHex(0x161922);
      this.shortsTrimMat.color.setHex(0xd97706);

      this.gloveLeatherMat.color.setHex(0xb91c1c);
      this.gloveLeatherMat.emissive.setHex(0x000000);
      this.gloveLeatherMat.emissiveIntensity = 0;
      this.leftGloveMat.color.setHex(0xb91c1c);
      this.rightGloveMat.color.setHex(0xb91c1c);
      this.gloveGoldMat.color.setHex(0xeab308);

      this.jointRingMat.opacity = 0;
    }
  }

  public setSparringMode(active: boolean) {
    this.sparringMode = active;
    if (!active) {
      this.sparringAction = 'idle';
      this.sparringTargetDepthZ = 0;
      this.sparringTargetX = 0;
      this.sparringTargetYaw = -0.18;
      this.hitRecoilImpulse = 0;
    }
  }

  public setSparringRangeDepth(zOffset: number) {
    this.sparringTargetDepthZ = THREE.MathUtils.clamp(zOffset, -0.45, 0.48);
  }

  public setSparringVisualAction(action: SparringVisualAction) {
    this.sparringAction = action;
    this.sparringActionTimer = 0;
    if (action === 'hit_react') {
      this.hitRecoilImpulse = 1.0;
    } else if (action === 'stunned') {
      this.hitRecoilImpulse = 1.25;
    } else if (action === 'circle_left') {
      this.sparringTargetX = -0.34;
      this.sparringTargetYaw = -0.02;
    } else if (action === 'circle_right') {
      this.sparringTargetX = 0.34;
      this.sparringTargetYaw = -0.34;
    } else if (action === 'pivot_left') {
      this.sparringTargetX = -0.26;
      this.sparringTargetYaw = 0.24;
    } else if (action === 'pivot_right') {
      this.sparringTargetX = 0.26;
      this.sparringTargetYaw = -0.52;
    } else if (action === 'step_back') {
      this.sparringTargetX = 0;
      this.sparringTargetYaw = -0.18;
    } else if (action === 'idle') {
      this.sparringTargetX = 0;
      this.sparringTargetYaw = -0.18;
    }
  }

  public triggerMove(move: MoveId) {
    if (move === 'idle') {
      this.activeMove = 'idle';
      this.moveElapsed = 0;
      return;
    }
    const def = BOXING_MOVES[move];
    this.activeMove = move;
    this.moveElapsed = 0;
    this.moveDuration = (def.durationMs / 1000) / Math.max(0.25, this.speedMultiplier);
  }

  /** Computes strike peak curve: snappy acceleration (0->0.34), brief extension (0.34->0.5), crisp retraction (0.5->1.0) */
  private computeEnvelope(p: number): number {
    if (p < 0.34) {
      const t = p / 0.34;
      return 1 - Math.pow(1 - t, 3);
    }
    if (p < 0.52) {
      return 1;
    }
    const t = (p - 0.52) / 0.48;
    return 1 - Math.pow(t, 2);
  }

  public update(delta: number, elapsed: number) {
    const dt = Math.min(delta, 0.05);
    const mirror = this.stance === 'southpaw' ? -1 : 1;

    // 1. Start from breathing + rhythm guard bounce
    const bounce = Math.sin(elapsed * 5.2 * this.speedMultiplier);
    const sway = Math.sin(elapsed * 2.6 * this.speedMultiplier);

    const p = clonePose(BASE_GUARD_POSE);
    p.pelvisY = BASE_GUARD_POSE.pelvisY + bounce * 0.018;
    p.torsoPitch = BASE_GUARD_POSE.torsoPitch + bounce * 0.02;
    p.torsoRoll = BASE_GUARD_POSE.torsoRoll + sway * 0.03;
    p.leftArm.shoulderX += bounce * 0.04;
    p.rightArm.shoulderX -= bounce * 0.03;

    // Live Sparring Face-to-Face Footwork, Telegraphing, Blocking & Recoil
    let leftGlow = this.skin === 'holo' ? 0.55 : 0;
    let rightGlow = this.skin === 'holo' ? 0.55 : 0;
    let leftGlowHex = this.skin === 'holo' ? 0x7f1d1d : 0x000000;
    let rightGlowHex = this.skin === 'holo' ? 0x7f1d1d : 0x000000;

    if (this.sparringMode) {
      this.sparringActionTimer += dt;
      this.sparringCurrentDepthZ = THREE.MathUtils.damp(
        this.sparringCurrentDepthZ,
        this.sparringTargetDepthZ,
        5.5,
        dt
      );
      this.sparringCurrentX = THREE.MathUtils.damp(this.sparringCurrentX, this.sparringTargetX, 5.2, dt);
      this.sparringCurrentYaw = THREE.MathUtils.damp(
        this.sparringCurrentYaw,
        this.sparringTargetYaw,
        5.5,
        dt
      );
      this.hitRecoilImpulse = THREE.MathUtils.damp(this.hitRecoilImpulse, 0, 9.5, dt);

      // Active ring footwork + dynamic range Z + lateral circling X
      p.rootZ += this.sparringCurrentDepthZ;
      p.rootX += this.sparringCurrentX + Math.sin(elapsed * 1.45) * 0.08;
      p.rootYaw = this.sparringCurrentYaw + Math.sin(elapsed * 1.1) * 0.05;
      p.headYaw = 0.14;

      if (this.sparringAction === 'telegraph_left') {
        const w = Math.min(1, this.sparringActionTimer / 0.18);
        p.torsoYaw -= w * 0.24;
        p.leftArm.shoulderX -= w * 0.22;
        p.leftArm.shoulderZ += w * 0.16;
        leftGlow = 0.95;
        leftGlowHex = 0xf59e0b;
      } else if (this.sparringAction === 'telegraph_right') {
        const w = Math.min(1, this.sparringActionTimer / 0.18);
        p.torsoYaw += w * 0.26;
        p.rightArm.shoulderX -= w * 0.24;
        p.rightArm.shoulderZ -= w * 0.16;
        rightGlow = 0.95;
        rightGlowHex = 0xef4444;
      } else if (this.sparringAction === 'feint') {
        const twitch = Math.sin(Math.min(1, this.sparringActionTimer / 0.3) * Math.PI);
        p.rootZ += twitch * 0.15;
        p.torsoPitch += twitch * 0.13;
        p.leftArm.shoulderX -= twitch * 0.36;
        p.leftArm.elbowX += twitch * 0.45;
        leftGlow = twitch * 0.7;
        leftGlowHex = 0x38bdf8;
      } else if (this.sparringAction === 'block' || this.sparringAction === 'shell_guard') {
        // Authentic high earmuff shell guard + tucked chin + subtle defensive sway
        const shellSway = Math.sin(elapsed * 3.8) * 0.05;
        p.pelvisY -= 0.05;
        p.torsoPitch += 0.17;
        p.torsoRoll += shellSway;
        p.headPitch += 0.16;
        p.leftArm.shoulderX = -1.28;
        p.leftArm.shoulderY = 0.52;
        p.leftArm.elbowX = -2.3;
        p.rightArm.shoulderX = -1.28;
        p.rightArm.shoulderY = -0.52;
        p.rightArm.elbowX = -2.3;
        leftGlow = this.sparringAction === 'block' ? 0.55 : 0.25;
        rightGlow = this.sparringAction === 'block' ? 0.55 : 0.25;
        leftGlowHex = 0x38bdf8;
        rightGlowHex = 0x38bdf8;
      } else if (this.sparringAction === 'slip_left' || this.sparringAction === 'slip_right') {
        const dir = this.sparringAction === 'slip_left' ? 1 : -1;
        const env = Math.sin(Math.min(1, this.sparringActionTimer / 0.55) * Math.PI);
        p.rootX += dir * env * 0.24;
        p.pelvisY -= env * 0.12;
        p.torsoRoll += dir * env * 0.38;
        p.torsoYaw -= dir * env * 0.28;
        p.torsoPitch += env * 0.14;
        p.headRoll -= dir * env * 0.14;
        p.leftKnee += env * 0.26;
        p.rightKnee += env * 0.26;
      } else if (this.sparringAction === 'roll_left') {
        const t = Math.min(1, this.sparringActionTimer / 0.65);
        const depth = Math.sin(t * Math.PI);
        const sideShift = Math.sin(t * Math.PI * 2) * 0.22;
        p.rootX += sideShift;
        p.pelvisY -= depth * 0.28;
        p.leftKnee += depth * 0.62;
        p.rightKnee += depth * 0.62;
        p.torsoPitch += depth * 0.32;
        p.torsoRoll += sideShift * 0.85;
      } else if (this.sparringAction === 'step_back') {
        const env = Math.sin(Math.min(1, this.sparringActionTimer / 0.7) * Math.PI);
        p.rootZ -= 0.26 + env * 0.18;
        p.torsoPitch -= env * 0.12;
        p.leftKnee += env * 0.18;
        p.rightKnee += env * 0.28;
        p.leftArm.shoulderX = lerpVal(p.leftArm.shoulderX, -1.2, env * 0.55);
        p.leftArm.elbowX = lerpVal(p.leftArm.elbowX, -0.75, env * 0.55);
      } else if (this.sparringAction === 'circle_left' || this.sparringAction === 'circle_right') {
        const stepWave = Math.abs(Math.sin(this.sparringActionTimer * 7.5));
        p.pelvisY += stepWave * 0.035;
        p.leftKnee += stepWave * 0.18;
        p.rightKnee += (1 - stepWave) * 0.18;
        p.torsoRoll += (this.sparringAction === 'circle_left' ? 0.08 : -0.08);
      } else if (this.sparringAction === 'pivot_left' || this.sparringAction === 'pivot_right') {
        const env = Math.sin(Math.min(1, this.sparringActionTimer / 0.72) * Math.PI);
        p.pelvisY -= env * 0.07;
        p.pelvisYaw += (this.sparringAction === 'pivot_left' ? 0.36 : -0.36) * env;
        p.leftKnee += env * 0.24;
        p.rightKnee += env * 0.24;
      } else if (this.sparringAction === 'counter_open') {
        p.torsoPitch += 0.18;
        p.leftArm.shoulderX = -0.58;
        p.rightArm.shoulderX = -0.52;
      } else if (this.sparringAction === 'stunned') {
        const wobble = Math.sin(elapsed * 13);
        p.rootZ -= 0.12;
        p.torsoPitch -= 0.16;
        p.torsoRoll += wobble * 0.16;
        p.headRoll -= wobble * 0.22;
        p.headPitch -= 0.2;
        p.leftArm.shoulderX = -0.44;
        p.rightArm.shoulderX = -0.42;
      }

      if (this.hitRecoilImpulse > 0.03) {
        p.rootZ -= this.hitRecoilImpulse * 0.14;
        p.torsoPitch -= this.hitRecoilImpulse * 0.24;
        p.headPitch -= this.hitRecoilImpulse * 0.34;
        p.headYaw += this.hitRecoilImpulse * 0.28;
      }
    } else {
      this.sparringCurrentDepthZ = THREE.MathUtils.damp(
        this.sparringCurrentDepthZ,
        this.sparringTargetDepthZ,
        5.5,
        dt
      );
      p.rootZ += this.sparringCurrentDepthZ;
    }

    this.leftGloveMat.emissive.setHex(leftGlowHex);
    this.leftGloveMat.emissiveIntensity = leftGlow;
    this.rightGloveMat.emissive.setHex(rightGlowHex);
    this.rightGloveMat.emissiveIntensity = rightGlow;

    let leftTrailAlpha = 0;
    let rightTrailAlpha = 0;

    // 2. Apply active boxing move envelope
    if (this.activeMove !== 'idle') {
      this.moveElapsed += dt;
      const progress = Math.min(1, this.moveElapsed / Math.max(0.14, this.moveDuration));
      const k = this.computeEnvelope(progress);

      switch (this.activeMove) {
        case 'jab':
          p.rootZ += k * 0.14;
          p.torsoYaw += k * 0.34;
          p.torsoPitch += k * 0.07;
          p.leftArm.shoulderX = lerpVal(p.leftArm.shoulderX, -1.52, k);
          p.leftArm.shoulderY = lerpVal(p.leftArm.shoulderY, -0.05, k);
          p.leftArm.shoulderZ = lerpVal(p.leftArm.shoulderZ, 0.08, k);
          p.leftArm.elbowX = lerpVal(p.leftArm.elbowX, -0.08, k);
          // Rear hand glues tightly to chin
          p.rightArm.elbowX = lerpVal(p.rightArm.elbowX, -2.15, k);
          leftTrailAlpha = k * (this.skin === 'holo' ? 0.72 : 0.32);
          break;

        case 'cross':
          p.rootZ += k * 0.22;
          p.pelvisYaw -= k * 0.44;
          p.torsoYaw -= k * 0.62;
          p.torsoPitch += k * 0.14;
          p.rightArm.shoulderX = lerpVal(p.rightArm.shoulderX, -1.56, k);
          p.rightArm.shoulderY = lerpVal(p.rightArm.shoulderY, 0.12, k);
          p.rightArm.shoulderZ = lerpVal(p.rightArm.shoulderZ, -0.05, k);
          p.rightArm.elbowX = lerpVal(p.rightArm.elbowX, -0.06, k);
          // Lead hand pulls tightly to temple
          p.leftArm.shoulderX = lerpVal(p.leftArm.shoulderX, -0.95, k);
          p.leftArm.elbowX = lerpVal(p.leftArm.elbowX, -2.2, k);
          rightTrailAlpha = k * (this.skin === 'holo' ? 0.8 : 0.42);
          break;

        case 'lead_hook':
          p.rootZ += k * 0.12;
          p.pelvisYaw += k * 0.42;
          p.torsoYaw += k * 0.68;
          p.leftArm.shoulderX = lerpVal(p.leftArm.shoulderX, -1.48, k);
          p.leftArm.shoulderY = lerpVal(p.leftArm.shoulderY, -0.82, k);
          p.leftArm.shoulderZ = lerpVal(p.leftArm.shoulderZ, 1.12, k);
          p.leftArm.elbowX = lerpVal(p.leftArm.elbowX, -1.42, k);
          leftTrailAlpha = k * (this.skin === 'holo' ? 0.78 : 0.4);
          break;

        case 'rear_hook':
          p.rootZ += k * 0.16;
          p.pelvisYaw -= k * 0.46;
          p.torsoYaw -= k * 0.72;
          p.rightArm.shoulderX = lerpVal(p.rightArm.shoulderX, -1.48, k);
          p.rightArm.shoulderY = lerpVal(p.rightArm.shoulderY, 0.84, k);
          p.rightArm.shoulderZ = lerpVal(p.rightArm.shoulderZ, -1.12, k);
          p.rightArm.elbowX = lerpVal(p.rightArm.elbowX, -1.42, k);
          rightTrailAlpha = k * (this.skin === 'holo' ? 0.78 : 0.4);
          break;

        case 'lead_uppercut':
          p.pelvisY -= Math.sin(progress * Math.PI) * 0.08;
          p.torsoYaw += k * 0.44;
          p.torsoPitch -= k * 0.12;
          p.leftArm.shoulderX = lerpVal(p.leftArm.shoulderX, -1.35, k);
          p.leftArm.shoulderY = lerpVal(p.leftArm.shoulderY, -0.18, k);
          p.leftArm.shoulderZ = lerpVal(p.leftArm.shoulderZ, 0.15, k);
          p.leftArm.elbowX = lerpVal(p.leftArm.elbowX, -1.25, k);
          leftTrailAlpha = k * (this.skin === 'holo' ? 0.78 : 0.38);
          break;

        case 'rear_uppercut':
          p.pelvisY -= Math.sin(progress * Math.PI) * 0.09;
          p.pelvisYaw -= k * 0.36;
          p.torsoYaw -= k * 0.56;
          p.torsoPitch -= k * 0.14;
          p.rightArm.shoulderX = lerpVal(p.rightArm.shoulderX, -1.38, k);
          p.rightArm.shoulderY = lerpVal(p.rightArm.shoulderY, 0.22, k);
          p.rightArm.shoulderZ = lerpVal(p.rightArm.shoulderZ, -0.14, k);
          p.rightArm.elbowX = lerpVal(p.rightArm.elbowX, -1.2, k);
          rightTrailAlpha = k * (this.skin === 'holo' ? 0.8 : 0.42);
          break;

        case 'body_left':
          p.pelvisY -= k * 0.18;
          p.leftKnee += k * 0.35;
          p.rightKnee += k * 0.32;
          p.torsoYaw += k * 0.55;
          p.torsoPitch += k * 0.24;
          p.leftArm.shoulderX = lerpVal(p.leftArm.shoulderX, -1.05, k);
          p.leftArm.shoulderY = lerpVal(p.leftArm.shoulderY, -0.58, k);
          p.leftArm.shoulderZ = lerpVal(p.leftArm.shoulderZ, 0.82, k);
          p.leftArm.elbowX = lerpVal(p.leftArm.elbowX, -1.28, k);
          leftTrailAlpha = k * 0.45;
          break;

        case 'body_right':
          p.pelvisY -= k * 0.2;
          p.leftKnee += k * 0.38;
          p.rightKnee += k * 0.32;
          p.torsoYaw -= k * 0.58;
          p.torsoPitch += k * 0.28;
          p.rightArm.shoulderX = lerpVal(p.rightArm.shoulderX, -1.22, k);
          p.rightArm.shoulderY = lerpVal(p.rightArm.shoulderY, 0.15, k);
          p.rightArm.elbowX = lerpVal(p.rightArm.elbowX, -0.14, k);
          rightTrailAlpha = k * 0.45;
          break;

        case 'slip_left':
          p.pelvisY -= k * 0.09;
          p.rootX += k * 0.16;
          p.torsoRoll -= k * 0.32;
          p.torsoYaw += k * 0.28;
          p.torsoPitch += k * 0.15;
          break;

        case 'slip_right':
          p.pelvisY -= k * 0.09;
          p.rootX -= k * 0.16;
          p.torsoRoll += k * 0.32;
          p.torsoYaw -= k * 0.28;
          p.torsoPitch += k * 0.15;
          break;

        case 'roll_left': {
          const dip = Math.sin(progress * Math.PI);
          const sweep = Math.cos(progress * Math.PI) * -0.18;
          p.pelvisY -= dip * 0.27;
          p.leftKnee += dip * 0.52;
          p.rightKnee += dip * 0.52;
          p.rootX += sweep;
          p.torsoPitch += dip * 0.26;
          p.torsoRoll -= dip * 0.18;
          break;
        }

        case 'roll_right': {
          const dip = Math.sin(progress * Math.PI);
          const sweep = Math.cos(progress * Math.PI) * 0.18;
          p.pelvisY -= dip * 0.27;
          p.leftKnee += dip * 0.52;
          p.rightKnee += dip * 0.52;
          p.rootX += sweep;
          p.torsoPitch += dip * 0.26;
          p.torsoRoll += dip * 0.18;
          break;
        }

        case 'pull_back':
          p.rootZ -= k * 0.2;
          p.torsoPitch -= k * 0.28;
          p.headPitch -= k * 0.12;
          break;

        case 'step_in':
          p.rootZ += k * 0.28;
          p.pelvisY -= Math.sin(progress * Math.PI) * 0.06;
          p.leftKnee += k * 0.16;
          p.rightKnee += k * 0.12;
          p.torsoPitch += k * 0.08;
          break;

        case 'step_back':
          p.rootZ -= k * 0.28;
          p.pelvisY -= Math.sin(progress * Math.PI) * 0.05;
          p.rightKnee += k * 0.18;
          p.torsoPitch -= k * 0.06;
          break;

        case 'pivot_left':
          p.rootYaw += k * 0.65;
          p.rootX += k * 0.18;
          p.pelvisY -= Math.sin(progress * Math.PI) * 0.05;
          break;

        case 'pivot_right':
          p.rootYaw -= k * 0.65;
          p.rootX -= k * 0.18;
          p.pelvisY -= Math.sin(progress * Math.PI) * 0.05;
          break;
      }

      if (progress >= 1) {
        this.activeMove = 'idle';
      }
    }

    // Apply Orthodox/Southpaw mirror cleanly
    this.targetPose = p;
    this.targetPose.rootX *= mirror;
    this.targetPose.rootYaw *= mirror;
    this.targetPose.pelvisYaw *= mirror;
    this.targetPose.torsoYaw *= mirror;
    this.targetPose.torsoRoll *= mirror;
    this.targetPose.headYaw *= mirror;
    this.targetPose.headRoll *= mirror;

    if (mirror === -1) {
      const tmpL = { ...this.targetPose.leftArm };
      const tmpR = { ...this.targetPose.rightArm };
      this.targetPose.leftArm = {
        shoulderX: tmpR.shoulderX,
        shoulderY: -tmpR.shoulderY,
        shoulderZ: -tmpR.shoulderZ,
        elbowX: tmpR.elbowX,
        elbowZ: -tmpR.elbowZ,
      };
      this.targetPose.rightArm = {
        shoulderX: tmpL.shoulderX,
        shoulderY: -tmpL.shoulderY,
        shoulderZ: -tmpL.shoulderZ,
        elbowX: tmpL.elbowX,
        elbowZ: -tmpL.elbowZ,
      };
      const tl = leftTrailAlpha;
      leftTrailAlpha = rightTrailAlpha;
      rightTrailAlpha = tl;
    }

    // 3. Smooth frame-rate independent damping
    const lambda = 22;
    const c = this.currentPose;
    const t = this.targetPose;

    c.rootX = THREE.MathUtils.damp(c.rootX, t.rootX, lambda, dt);
    c.rootY = THREE.MathUtils.damp(c.rootY, t.rootY, lambda, dt);
    c.rootZ = THREE.MathUtils.damp(c.rootZ, t.rootZ, lambda, dt);
    c.rootYaw = THREE.MathUtils.damp(c.rootYaw, t.rootYaw, lambda, dt);
    c.pelvisY = THREE.MathUtils.damp(c.pelvisY, t.pelvisY, lambda, dt);
    c.pelvisYaw = THREE.MathUtils.damp(c.pelvisYaw, t.pelvisYaw, lambda, dt);
    c.torsoPitch = THREE.MathUtils.damp(c.torsoPitch, t.torsoPitch, lambda, dt);
    c.torsoYaw = THREE.MathUtils.damp(c.torsoYaw, t.torsoYaw, lambda, dt);
    c.torsoRoll = THREE.MathUtils.damp(c.torsoRoll, t.torsoRoll, lambda, dt);
    c.headYaw = THREE.MathUtils.damp(c.headYaw, t.headYaw, lambda, dt);
    c.headPitch = THREE.MathUtils.damp(c.headPitch, t.headPitch, lambda, dt);
    c.headRoll = THREE.MathUtils.damp(c.headRoll, t.headRoll, lambda, dt);
    c.leftKnee = THREE.MathUtils.damp(c.leftKnee, t.leftKnee, lambda, dt);
    c.rightKnee = THREE.MathUtils.damp(c.rightKnee, t.rightKnee, lambda, dt);

    (['leftArm', 'rightArm'] as const).forEach((sideKey) => {
      c[sideKey].shoulderX = THREE.MathUtils.damp(c[sideKey].shoulderX, t[sideKey].shoulderX, lambda, dt);
      c[sideKey].shoulderY = THREE.MathUtils.damp(c[sideKey].shoulderY, t[sideKey].shoulderY, lambda, dt);
      c[sideKey].shoulderZ = THREE.MathUtils.damp(c[sideKey].shoulderZ, t[sideKey].shoulderZ, lambda, dt);
      c[sideKey].elbowX = THREE.MathUtils.damp(c[sideKey].elbowX, t[sideKey].elbowX, lambda, dt);
      c[sideKey].elbowZ = THREE.MathUtils.damp(c[sideKey].elbowZ, t[sideKey].elbowZ, lambda, dt);
    });

    this.applyPoseToHierarchy(c);

    // Update strike trail visibility
    this.trailMatLeft.opacity = THREE.MathUtils.damp(this.trailMatLeft.opacity, leftTrailAlpha, 18, dt);
    this.leftTrailMesh.visible = this.trailMatLeft.opacity > 0.02;
    this.trailMatRight.opacity = THREE.MathUtils.damp(this.trailMatRight.opacity, rightTrailAlpha, 18, dt);
    this.rightTrailMesh.visible = this.trailMatRight.opacity > 0.02;
  }

  private applyPoseToHierarchy(p: BodyPose) {
    const mirror = this.stance === 'southpaw' ? -1 : 1;

    this.root.position.set(p.rootX, p.rootY, p.rootZ);
    this.root.rotation.y = p.rootYaw;

    this.pelvis.position.y = p.pelvisY;
    this.pelvis.rotation.y = p.pelvisYaw;

    this.torso.rotation.set(p.torsoPitch, p.torsoYaw, p.torsoRoll);
    this.headGroup.rotation.set(p.headPitch, p.headYaw, p.headRoll);

    this.leftShoulder.rotation.set(p.leftArm.shoulderX, p.leftArm.shoulderY, p.leftArm.shoulderZ);
    this.leftElbow.rotation.set(p.leftArm.elbowX, 0, p.leftArm.elbowZ);

    this.rightShoulder.rotation.set(p.rightArm.shoulderX, p.rightArm.shoulderY, p.rightArm.shoulderZ);
    this.rightElbow.rotation.set(p.rightArm.elbowX, 0, p.rightArm.elbowZ);

    // Subtle leg stance mirroring & knee flex
    this.leftHip.position.z = mirror * 0.14;
    this.rightHip.position.z = -mirror * 0.16;
    this.leftHip.rotation.x = -p.leftKnee * 0.52;
    this.leftKnee.rotation.x = p.leftKnee;
    this.rightHip.rotation.x = -p.rightKnee * 0.52;
    this.rightKnee.rotation.x = p.rightKnee;
  }

  public dispose() {
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  }
}
