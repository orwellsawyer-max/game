import * as THREE from 'three';
import { CityNpcRole } from '../types';

export interface CitizenRig {
  root: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  jawMesh: THREE.Mesh;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  gunMesh?: THREE.Mesh;
}

const SKIN_TONES = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
const SHIRT_COLORS = [0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed, 0x0f766e, 0xe2e8f0, 0xbe185d];
const PANTS_COLORS = [0x1e293b, 0x0f172a, 0x334155, 0x475569, 0x292524];
const HAIR_COLORS = [0x1c1917, 0x451a03, 0x78350f, 0xd97706, 0x57534e];

export function createCitizenRig(
  role: CityNpcRole,
  variantSeed: number,
  shadowsEnabled: boolean,
  customJacketColor?: number,
): CitizenRig {
  const root = new THREE.Group();
  const s = Math.abs(Math.round(variantSeed));

  const skinHex = SKIN_TONES[s % SKIN_TONES.length];
  const shirtHex =
    customJacketColor ??
    (role === 'cop'
      ? 0x1d4ed8
      : role === 'swat'
        ? 0x0f172a
        : role === 'clerk'
          ? 0x059669
          : role === 'gang'
            ? 0x991b1b
            : SHIRT_COLORS[s % SHIRT_COLORS.length]);
  const pantsHex =
    role === 'cop' || role === 'swat' ? 0x0f172a : PANTS_COLORS[(s + 2) % PANTS_COLORS.length];
  const hairHex = HAIR_COLORS[(s + 1) % HAIR_COLORS.length];

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72, metalness: 0.04 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.68, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.8, metalness: 0.05 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85, metalness: 0.1 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.82, metalness: 0.05 });

  // Legs (hip pivot at y = 0.84)
  const legGeo = new THREE.BoxGeometry(0.16, 0.72, 0.17);
  const shoeGeo = new THREE.BoxGeometry(0.17, 0.12, 0.24);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, 0.84, 0);
  const lLeg = new THREE.Mesh(legGeo, pantsMat);
  lLeg.position.y = -0.36;
  lLeg.castShadow = shadowsEnabled;
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.78, 0.03);
  leftLegPivot.add(lLeg, lShoe);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.11, 0.84, 0);
  const rLeg = new THREE.Mesh(legGeo, pantsMat);
  rLeg.position.y = -0.36;
  rLeg.castShadow = shadowsEnabled;
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.78, 0.03);
  rightLegPivot.add(rLeg, rShoe);
  root.add(rightLegPivot);

  // Torso group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.84, 0);
  root.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.24), shirtMat);
  chest.position.y = 0.29;
  chest.castShadow = shadowsEnabled;
  torsoGroup.add(chest);

  // Role-specific details (Apron, Police Badge/Belt, Vest)
  if (role === 'clerk') {
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.54, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }),
    );
    apron.position.set(0, 0.26, 0.13);
    torsoGroup.add(apron);
  } else if (role === 'cop' || role === 'swat') {
    const vest = new THREE.Mesh(
      new THREE.BoxGeometry(0.47, 0.44, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.2 }),
    );
    vest.position.set(0, 0.32, 0);
    torsoGroup.add(vest);
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.09, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 }),
    );
    badge.position.set(0.12, 0.42, 0.145);
    torsoGroup.add(badge);
  }

  // Arms (pivoted at shoulders)
  const armGeo = new THREE.BoxGeometry(0.13, 0.52, 0.14);
  const handGeo = new THREE.BoxGeometry(0.11, 0.12, 0.11);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 0.54, 0);
  const lArm = new THREE.Mesh(armGeo, shirtMat);
  lArm.position.y = -0.24;
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.y = -0.52;
  leftArmPivot.add(lArm, lHand);
  torsoGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 0.54, 0);
  const rArm = new THREE.Mesh(armGeo, shirtMat);
  rArm.position.y = -0.24;
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.y = -0.52;
  rightArmPivot.add(rArm, rHand);
  torsoGroup.add(rightArmPivot);

  let gunMesh: THREE.Mesh | undefined;
  if (role === 'cop' || role === 'swat' || role === 'gang') {
    gunMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.8, roughness: 0.35 }),
    );
    gunMesh.position.set(0, -0.52, 0.14);
    gunMesh.visible = false;
    rightArmPivot.add(gunMesh);
  }

  // Neck + Articulated Head + Eyes + Talking Jaw + Hair/Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.62, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.1, 8), skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.28, 0.26), skinMat);
  head.position.y = 0.2;
  head.castShadow = shadowsEnabled;
  headGroup.add(head);

  // Eyes + Sunglasses on gang/contact
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  if (role === 'gang' || role === 'contact') {
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), eyeMat);
    shades.position.set(0, 0.23, 0.13);
    headGroup.add(shades);
  } else {
    for (const ex of [-0.06, 0.06]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.02), eyeMat);
      eye.position.set(ex, 0.23, 0.132);
      headGroup.add(eye);
    }
  }

  // Animated Talking Jaw
  const jawMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.04, 0.03),
    new THREE.MeshStandardMaterial({ color: 0x3f1d1d, roughness: 0.8 }),
  );
  jawMesh.position.set(0, 0.12, 0.13);
  headGroup.add(jawMesh);

  // Hair or Police Cap / SWAT Helmet
  if (role === 'cop') {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.29),
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 }),
    );
    cap.position.set(0, 0.36, 0.01);
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.03, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
    );
    brim.position.set(0, 0.32, 0.17);
    headGroup.add(cap, brim);
  } else if (role === 'swat') {
    const helmet = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.14, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 }),
    );
    helmet.position.set(0, 0.35, 0);
    headGroup.add(helmet);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.28), hairMat);
    hair.position.set(0, 0.35, -0.01);
    headGroup.add(hair);
  }

  return {
    root,
    torsoGroup,
    headGroup,
    jawMesh,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    gunMesh,
  };
}

export function animateCitizenRig(
  rig: CitizenRig,
  dt: number,
  elapsed: number,
  speed: number,
  state: 'idle' | 'walk' | 'work' | 'hands_up' | 'aiming' | 'talking' | 'sit' | 'dead',
  isSpeakingNow: boolean,
): void {
  if (state === 'dead') {
    rig.root.rotation.x = THREE.MathUtils.damp(rig.root.rotation.x, -Math.PI * 0.48, 10, dt);
    rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, 0.22, 10, dt);
    if (rig.gunMesh) rig.gunMesh.visible = false;
    return;
  }

  rig.root.rotation.x = THREE.MathUtils.damp(rig.root.rotation.x, 0, 12, dt);

  if (state === 'sit') {
    rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(rig.leftLegPivot.rotation.x, -Math.PI * 0.42, 10, dt);
    rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(rig.rightLegPivot.rotation.x, -Math.PI * 0.42, 10, dt);
    rig.torsoGroup.position.y = THREE.MathUtils.damp(rig.torsoGroup.position.y, 0.62, 10, dt);
  } else {
    rig.torsoGroup.position.y = THREE.MathUtils.damp(rig.torsoGroup.position.y, 0.84, 12, dt);
    const walkSwing = speed > 0.25 ? Math.sin(elapsed * Math.max(5.5, speed * 2.2)) * 0.62 : 0;
    rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(rig.leftLegPivot.rotation.x, walkSwing, 14, dt);
    rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(rig.rightLegPivot.rotation.x, -walkSwing, 14, dt);
  }

  if (rig.gunMesh) {
    rig.gunMesh.visible = state === 'aiming';
  }

  if (state === 'hands_up') {
    rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, -2.65, 10, dt);
    rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, -2.65, 10, dt);
  } else if (state === 'aiming') {
    rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, -Math.PI * 0.48, 14, dt);
    rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, -Math.PI * 0.38, 14, dt);
  } else if (state === 'work') {
    const busy = Math.sin(elapsed * 4.5) * 0.35 - 0.85;
    rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, busy, 10, dt);
    rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, -busy - 1.5, 10, dt);
  } else if (isSpeakingNow || state === 'talking') {
    const gesture = Math.sin(elapsed * 6.5) * 0.35 - 0.55;
    rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, gesture, 10, dt);
    rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, -0.25, 10, dt);
  } else {
    const armSwing = speed > 0.25 ? Math.sin(elapsed * Math.max(5.5, speed * 2.2)) * 0.48 : Math.sin(elapsed * 1.4) * 0.04;
    rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(rig.leftArmPivot.rotation.x, -armSwing, 12, dt);
    rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(rig.rightArmPivot.rotation.x, armSwing, 12, dt);
  }

  // Talking jaw & head nod animation when speaking
  if (isSpeakingNow) {
    const jawOpen = 1 + Math.abs(Math.sin(elapsed * 14)) * 1.6;
    rig.jawMesh.scale.y = jawOpen;
    rig.headGroup.rotation.x = Math.sin(elapsed * 5.2) * 0.09;
    rig.headGroup.rotation.y = Math.sin(elapsed * 3.1) * 0.12;
  } else {
    rig.jawMesh.scale.y = THREE.MathUtils.damp(rig.jawMesh.scale.y, 1, 14, dt);
    rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, 0, 10, dt);
    rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, 0, 10, dt);
  }
}

export function disposeCitizenRig(rig: CitizenRig): void {
  rig.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material?.dispose();
    }
  });
}
