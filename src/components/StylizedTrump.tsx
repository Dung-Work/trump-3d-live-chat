import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { AvatarState, LipSyncData } from '../types';
import { EXPRESSION_PRESETS } from '../services/expressionEngine';
import {
  buildRiggedTrumpHead,
  createTrumpTextures,
} from './trumpBustBuilder';

interface StylizedTrumpProps {
  state: AvatarState;
  lipSyncRef: { current: LipSyncData };
  enableGestures: boolean;
}

/**
 * Full-body 3D Donald Trump combining:
 * 1) High-detail sculpted rigged bust head (eyes, upper/lower eyelids, lashes,
 *    brows, nose, mouth, upper/lower teeth, tongue, jaw, layered hair + PBR textures)
 *    ported from the user's rigged Three.js bust HTML file.
 * 2) Full tailored suit body, woven wool texture, long red silk tie, US flag pin,
 *    plus articulated arms, forearms, wrists, and expressive hands/fingers!
 * 3) Choreographed facial expressions + hand/body gestures mapped to Trump's rhetoric.
 */
export function StylizedTrump({
  state,
  lipSyncRef,
  enableGestures,
}: StylizedTrumpProps) {
  const rootRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headAnchorRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftHandRef = useRef<THREE.Group>(null);
  const rightHandRef = useRef<THREE.Group>(null);
  const tieRef = useRef<THREE.Group>(null);

  // Build PBR textures, materials, and rigged bust head once
  const { textures, headRig, bodyMats } = useMemo(() => {
    const tex = createTrumpTextures();
    const headMats = {
      skin: new THREE.MeshStandardMaterial({
        map: tex.skin,
        roughness: 0.54,
        metalness: 0.03,
      }),
      hair: new THREE.MeshStandardMaterial({
        map: tex.hair,
        color: 0xe7d39f,
        roughness: 0.58,
        metalness: 0.08,
      }),
      brow: new THREE.MeshStandardMaterial({
        color: 0xc9b48c,
        roughness: 0.72,
        metalness: 0.04,
      }),
      eyeWhite: new THREE.MeshStandardMaterial({
        color: 0xf6f6f4,
        roughness: 0.16,
        metalness: 0.02,
      }),
      iris: new THREE.MeshStandardMaterial({
        map: tex.iris,
        roughness: 0.12,
        metalness: 0.08,
      }),
      lash: new THREE.MeshStandardMaterial({
        color: 0x453526,
        roughness: 0.75,
        metalness: 0.02,
      }),
      lip: new THREE.MeshStandardMaterial({
        color: 0xc26e5a,
        roughness: 0.44,
        metalness: 0.04,
      }),
      teeth: new THREE.MeshStandardMaterial({
        color: 0xf9f8f4,
        roughness: 0.2,
        metalness: 0.02,
      }),
      tongue: new THREE.MeshStandardMaterial({
        color: 0xb84a4d,
        roughness: 0.55,
        metalness: 0.02,
      }),
      darkMouth: new THREE.MeshStandardMaterial({
        color: 0x2e1010,
        roughness: 0.92,
        metalness: 0,
      }),
    };

    const riggedHead = buildRiggedTrumpHead(headMats);

    const bMats = {
      suit: new THREE.MeshStandardMaterial({
        map: tex.suit,
        color: 0x16223b,
        roughness: 0.74,
        metalness: 0.06,
      }),
      suitDark: new THREE.MeshStandardMaterial({
        map: tex.suit,
        color: 0x0f192d,
        roughness: 0.78,
        metalness: 0.05,
      }),
      shirt: new THREE.MeshStandardMaterial({
        color: 0xf4f5f7,
        roughness: 0.65,
        metalness: 0.02,
      }),
      tie: new THREE.MeshStandardMaterial({
        map: tex.tieBlue,
        roughness: 0.36,
        metalness: 0.14,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xd4af37,
        roughness: 0.24,
        metalness: 0.88,
      }),
      flag: new THREE.MeshStandardMaterial({
        map: tex.flag,
        roughness: 0.35,
        metalness: 0.22,
      }),
      skin: headMats.skin,
    };

    return { textures: tex, headRig: riggedHead, bodyMats: bMats };
  }, []);

  // Cleanup GPU textures on unmount
  useEffect(() => {
    return () => {
      Object.values(textures).forEach((t) => t.dispose());
    };
  }, [textures]);

  const animRef = useRef({
    blinkTimer: 2.0,
    blinkProgress: 0,
    isBlinking: false,
    doubleBlink: false,
    smoothJaw: 0,
    smoothSmile: 0.42,
    smoothPucker: 0,
    smoothBrow: 0.04,
    smoothSquint: 0.05,
    nodImpulse: 0,
    lastPulse: 0,
    gesturePhase: 0,
    gazeX: 0,
    gazeY: 0,
    gazeTimer: 1.6,
    headPitch: 0,
    headYaw: 0,
    headRoll: 0,
  });

  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clockState.clock.getElapsedTime();
    const anim = animRef.current;
    const lip = lipSyncRef.current;

    // Resolve active choreographed expression preset
    const activeExprKey =
      state === 'listening'
        ? 'listen'
        : state === 'thinking'
        ? 'think'
        : state === 'speaking'
        ? lip.expressionMode || 'boast'
        : 'neutral';
    const preset = EXPRESSION_PRESETS[activeExprKey] ?? EXPRESSION_PRESETS.neutral;

    // --- 1. Lip-Sync & Audio Energy ---
    const activeSpeak = state === 'speaking' && lip.isActive;
    const targetJaw = activeSpeak
      ? Math.min(1, lip.volume * 0.72 + lip.low * 0.48)
      : state === 'speaking'
      ? 0.08 + Math.abs(Math.sin(t * 7.2) * Math.cos(t * 3.1)) * 0.56
      : 0.03 + Math.max(0, Math.sin(t * 0.8)) * 0.02;

    const targetPucker = activeSpeak
      ? Math.min(1, preset.pucker * 0.55 + lip.mid * 0.78)
      : preset.pucker;

    const targetSmile = activeSpeak
      ? Math.min(1, preset.smile * (1 - targetPucker * 0.45) + lip.high * 0.25)
      : preset.smile + Math.sin(t * 0.55) * 0.05;

    const targetBrow =
      state === 'speaking'
        ? preset.brow +
          anim.nodImpulse * 0.28 +
          Math.sin(t * 3.4) * 0.16
        : preset.brow + Math.sin(t * 0.45) * 0.08;

    const targetSquint =
      preset.squint + (state === 'speaking' ? targetJaw * 0.08 : 0);

    // Smooth blending so expressions flow naturally like a real actor
    anim.smoothJaw = THREE.MathUtils.lerp(
      anim.smoothJaw,
      targetJaw,
      targetJaw > anim.smoothJaw ? 0.55 : 0.3
    );
    anim.smoothPucker = THREE.MathUtils.lerp(anim.smoothPucker, targetPucker, 0.28);
    anim.smoothSmile = THREE.MathUtils.lerp(anim.smoothSmile, targetSmile, 0.16);
    anim.smoothBrow = THREE.MathUtils.lerp(anim.smoothBrow, targetBrow, 0.14);
    anim.smoothSquint = THREE.MathUtils.lerp(anim.smoothSquint, targetSquint, 0.12);

    // Word boundary emphasis nod
    if (lip.wordPulse > anim.lastPulse) {
      anim.lastPulse = lip.wordPulse;
      anim.nodImpulse = Math.min(1, anim.nodImpulse + 0.62);
    }
    anim.nodImpulse *= Math.pow(0.05, dt);

    // --- 2. Natural Blinking + Double Blink ---
    anim.blinkTimer -= dt;
    if (anim.blinkTimer <= 0 && !anim.isBlinking) {
      anim.isBlinking = true;
      anim.blinkProgress = 0;
      anim.doubleBlink = Math.random() < 0.22;
    }
    let blink = 0;
    if (anim.isBlinking) {
      anim.blinkProgress += dt * 11.5;
      if (anim.blinkProgress >= Math.PI) {
        anim.isBlinking = false;
        if (anim.doubleBlink) {
          anim.doubleBlink = false;
          anim.blinkTimer = 0.13;
        } else {
          anim.blinkTimer = state === 'speaking' ? 1.9 + Math.random() * 2.2 : 2.5 + Math.random() * 2.8;
        }
      } else {
        blink = Math.sin(anim.blinkProgress);
      }
    }

    // --- 3. Apply Rigged Head Face Pose (matching bust HTML rig math!) ---
    // Eye gaze & saccades
    anim.gazeTimer -= dt;
    if (anim.gazeTimer <= 0) {
      anim.gazeTimer = state === 'speaking' ? 1.0 + Math.random() * 1.2 : 2.2 + Math.random() * 2.4;
      if (state === 'thinking') {
        anim.gazeX = 11 + (Math.random() - 0.5) * 6;
        anim.gazeY = -10;
      } else if (state === 'listening') {
        anim.gazeX = 0;
        anim.gazeY = 0;
      } else if (preset.mode === 'attack') {
        anim.gazeX = (Math.random() - 0.5) * 6;
        anim.gazeY = 3;
      } else {
        anim.gazeX = (Math.random() - 0.5) * 14;
        anim.gazeY = (Math.random() - 0.5) * 5;
      }
    }
    headRig.eyes.forEach((ep) => {
      ep.rotation.y = THREE.MathUtils.lerp(
        ep.rotation.y,
        THREE.MathUtils.degToRad(anim.gazeX),
        0.1
      );
      ep.rotation.x = THREE.MathUtils.lerp(
        ep.rotation.x,
        THREE.MathUtils.degToRad(anim.gazeY),
        0.1
      );
    });

    // Eyelids (Blink + Smile squint + Intense squint)
    const blinkRot =
      blink * 0.72 + anim.smoothSmile * 0.06 + anim.smoothSquint * 0.22;
    headRig.upperLids.forEach((l) => {
      l.rotation.x = blinkRot;
    });
    headRig.lowerLids.forEach((l) => {
      l.rotation.x = -(
        blink * 0.22 +
        anim.smoothSmile * 0.16 +
        anim.smoothSquint * 0.14
      );
    });

    // Eyebrows (with subtle asymmetry during "story" / "attack" for extra realism!)
    headRig.brows.forEach((b) => {
      const asym =
        preset.mode === 'story' || preset.mode === 'attack'
          ? b.side * 0.18
          : 0;
      const bVal = THREE.MathUtils.clamp(anim.smoothBrow + asym, -1, 1);
      b.pivot.position.y = 0.195 + bVal * 0.048;
      b.pivot.rotation.z = b.side * bVal * 0.13;
    });

    // Mouth: Jaw Open + Smile Width + Trump Signature "O" Pucker!
    const pucker = anim.smoothPucker;
    const smile = anim.smoothSmile * (1 - pucker * 0.65);
    const scaleX = 1.0 + smile * 0.26 - pucker * 0.44;
    const scaleY = 1.0 + anim.smoothJaw * 0.25 + pucker * 0.28;
    headRig.mouthRoot.scale.set(scaleX, scaleY, 1.0 + pucker * 0.35);
    headRig.jaw.rotation.x = anim.smoothJaw * 0.56 + pucker * 0.14;
    headRig.upLip.position.y = smile * 0.016 + anim.smoothJaw * 0.012;
    headRig.mouthCavity.scale.set(
      1.05 * (1 - pucker * 0.3),
      0.26 + anim.smoothJaw * 0.64 + pucker * 0.22,
      0.55
    );
    headRig.upTeeth.visible =
      (anim.smoothJaw > 0.06 || smile > 0.18) && pucker < 0.72;

    // --- 4. Torso Breathing & Expressive Lean ---
    const breath = Math.sin(t * 1.65) * 0.013;
    if (torsoRef.current) {
      torsoRef.current.position.y = breath;
      const leanX =
        preset.headLeanZ +
        (state === 'speaking' ? anim.smoothJaw * 0.035 : 0);
      const swayY =
        state === 'speaking'
          ? Math.sin(t * 1.4) * 0.08 * preset.gestureEnergy
          : Math.sin(t * 0.48) * 0.025;
      torsoRef.current.rotation.x = THREE.MathUtils.lerp(
        torsoRef.current.rotation.x,
        leanX,
        0.07
      );
      torsoRef.current.rotation.y = THREE.MathUtils.lerp(
        torsoRef.current.rotation.y,
        swayY,
        0.07
      );
    }

    // --- 5. Head Rotation (Choreographed by Rhetoric Mode!) ---
    let targetYaw = Math.sin(t * 0.42) * 7;
    let targetPitch = Math.sin(t * 0.62) * 3 + preset.headPitchBias;
    let targetRoll = Math.sin(t * 0.9) * 1.8 + preset.headTiltBias;

    if (state === 'speaking') {
      targetYaw =
        Math.sin(t * 1.35) * 12 * Math.min(1.2, preset.gestureEnergy) +
        (preset.mode === 'attack' ? Math.sin(t * 2.8) * 6 : 0);
      targetPitch =
        preset.headPitchBias +
        Math.sin(t * 2.5) * 4.5 +
        anim.nodImpulse * 7.5;
      targetRoll =
        preset.headTiltBias +
        Math.sin(t * 1.9) * 4.2;
    } else if (state === 'listening') {
      targetYaw = 5 + Math.sin(t * 0.7) * 3;
      targetPitch = 4 + Math.sin(t * 1.4) * 3.5;
      targetRoll = 6.5;
    } else if (state === 'thinking') {
      targetYaw = -10 + Math.sin(t * 0.5) * 3;
      targetPitch = -6;
      targetRoll = -5;
    }

    anim.headYaw = THREE.MathUtils.lerp(anim.headYaw, targetYaw, 0.12);
    anim.headPitch = THREE.MathUtils.lerp(anim.headPitch, targetPitch, 0.14);
    anim.headRoll = THREE.MathUtils.lerp(anim.headRoll, targetRoll, 0.12);

    if (headAnchorRef.current) {
      headAnchorRef.current.rotation.y = THREE.MathUtils.degToRad(anim.headYaw);
      headAnchorRef.current.rotation.x = THREE.MathUtils.degToRad(anim.headPitch);
      headAnchorRef.current.rotation.z = THREE.MathUtils.degToRad(anim.headRoll);
    }

    // --- 6. Choreographed Arms, Forearms & Hands ("Quơ tay múa chân") ---
    if (enableGestures) {
      anim.gesturePhase +=
        dt * (state === 'speaking' ? 2.1 + preset.gestureEnergy * 1.15 : 0.75);
    }
    const g = anim.gesturePhase;
    const pulse = 0.55 + anim.smoothJaw * 0.65 + anim.nodImpulse * 0.45;

    // Default relaxed pose resting near podium
    let rArmX = -0.22;
    let rArmY = 0;
    let rArmZ = -0.14;
    let rForeX = -0.58;
    let rForeY = 0.22;
    let rHandZ = 0;
    let rHandScale = 1;

    let lArmX = -0.22;
    let lArmY = 0;
    let lArmZ = 0.14;
    let lForeX = -0.58;
    let lForeY = -0.22;
    let lHandZ = 0;

    if (enableGestures) {
      switch (preset.gestureType) {
        case 'listen':
          rArmX = -0.34;
          rForeX = -0.82;
          lArmX = -0.34;
          lForeX = -0.82;
          break;

        case 'chin':
          // Thoughtful hand-on-chin pose
          rArmX = -0.96;
          rArmY = 0.22;
          rArmZ = -0.24;
          rForeX = -1.32 + Math.sin(t * 1.4) * 0.04;
          rForeY = 0.52;
          lArmX = -0.28;
          lForeX = -0.76;
          break;

        case 'accordion': {
          // Iconic Trump "Accordion Hands" expanding/contracting symmetrically
          const open = Math.sin(g * 1.25) * pulse;
          rArmX = -0.58 - Math.abs(Math.sin(g * 0.65)) * 0.22;
          rArmY = 0.18 + open * 0.18;
          rArmZ = -0.26 - Math.max(0, open) * 0.26;
          rForeX = -1.04 - Math.cos(g * 1.1) * 0.18;
          rForeY = 0.42 + open * 0.22;
          rHandZ = -0.35;

          lArmX = -0.58 - Math.abs(Math.sin(g * 0.65)) * 0.22;
          lArmY = -0.18 - open * 0.18;
          lArmZ = 0.26 + Math.max(0, open) * 0.26;
          lForeX = -1.04 - Math.cos(g * 1.1) * 0.18;
          lForeY = -0.42 - open * 0.22;
          lHandZ = 0.35;
          break;
        }

        case 'palm_down': {
          // Lowered-voice "Believe me" measured downward chop
          const chop = Math.sin(g * 1.5) * 0.18 * pulse;
          rArmX = -0.64 + chop * 0.5;
          rArmY = 0.05;
          rArmZ = -0.18;
          rForeX = -0.92 + chop;
          rForeY = 0.18;
          rHandZ = 0.9;

          lArmX = -0.56 - chop * 0.3;
          lArmZ = 0.18;
          lForeX = -0.88 - chop * 0.6;
          lHandZ = -0.9;
          break;
        }

        case 'dismiss': {
          // "Fake News! / Unfair!" crisp side-wave & stop palm
          const wave = Math.sin(g * 2.2) * 0.32 * pulse;
          rArmX = -0.78;
          rArmY = 0.15 + wave * 0.5;
          rArmZ = -0.38 - Math.max(0, wave) * 0.25;
          rForeX = -1.1 + Math.cos(g * 2.2) * 0.12;
          rForeY = 0.45 + wave;
          rHandZ = -0.25;

          lArmX = -0.42;
          lArmZ = 0.2;
          lForeX = -0.82;
          break;
        }

        case 'story': {
          // Conversational "I said... he said..." alternating hand arcs
          const alt = Math.sin(g * 1.15);
          rArmX = -0.52 - Math.max(0, alt) * 0.25 * pulse;
          rArmZ = -0.24 - Math.max(0, alt) * 0.18;
          rForeX = -0.94 - Math.sin(g * 1.4) * 0.22 * pulse;
          rForeY = 0.35 + alt * 0.25;

          lArmX = -0.52 - Math.max(0, -alt) * 0.25 * pulse;
          lArmZ = 0.24 + Math.max(0, -alt) * 0.18;
          lForeX = -0.94 - Math.cos(g * 1.4) * 0.22 * pulse;
          lForeY = -0.35 + alt * 0.25;
          break;
        }

        case 'fist': {
          // Iconic Butler, PA "Fight! Fight! Fight!" fist pump!
          const pump = Math.abs(Math.sin(g * 1.9)) * 0.36 * pulse;
          rArmX = -1.15 - pump * 0.6;
          rArmY = 0.15;
          rArmZ = -0.28;
          rForeX = -1.18 - pump * 0.5;
          rForeY = 0.2;
          rHandScale = 1.14;

          lArmX = -0.48;
          lArmZ = 0.22;
          lForeX = -0.85;
          break;
        }

        case 'point': {
          // Sharp punchline emphasizing gesture
          const jab = Math.sin(g * 2.0) * 0.18 * pulse;
          rArmX = -0.85 + jab;
          rArmY = -0.05;
          rArmZ = -0.18;
          rForeX = -0.95 + jab * 0.8;
          rForeY = 0.12;
          lArmX = -0.5;
          lArmZ = 0.22;
          lForeX = -0.92;
          break;
        }

        default:
          break;
      }
    }

    const lerpRate = state === 'speaking' ? 0.13 : 0.08;
    if (rightArmRef.current && rightForearmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.x,
        rArmX,
        lerpRate
      );
      rightArmRef.current.rotation.y = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.y,
        rArmY,
        lerpRate
      );
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(
        rightArmRef.current.rotation.z,
        rArmZ,
        lerpRate
      );
      rightForearmRef.current.rotation.x = THREE.MathUtils.lerp(
        rightForearmRef.current.rotation.x,
        rForeX,
        lerpRate
      );
      rightForearmRef.current.rotation.y = THREE.MathUtils.lerp(
        rightForearmRef.current.rotation.y,
        rForeY,
        lerpRate
      );
    }
    if (leftArmRef.current && leftForearmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.x,
        lArmX,
        lerpRate
      );
      leftArmRef.current.rotation.y = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.y,
        lArmY,
        lerpRate
      );
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(
        leftArmRef.current.rotation.z,
        lArmZ,
        lerpRate
      );
      leftForearmRef.current.rotation.x = THREE.MathUtils.lerp(
        leftForearmRef.current.rotation.x,
        lForeX,
        lerpRate
      );
      leftForearmRef.current.rotation.y = THREE.MathUtils.lerp(
        leftForearmRef.current.rotation.y,
        lForeY,
        lerpRate
      );
    }
    if (rightHandRef.current) {
      rightHandRef.current.rotation.z = THREE.MathUtils.lerp(
        rightHandRef.current.rotation.z,
        rHandZ,
        0.14
      );
      rightHandRef.current.scale.setScalar(
        THREE.MathUtils.lerp(rightHandRef.current.scale.x, rHandScale, 0.14)
      );
    }
    if (leftHandRef.current) {
      leftHandRef.current.rotation.z = THREE.MathUtils.lerp(
        leftHandRef.current.rotation.z,
        lHandZ,
        0.14
      );
    }

    // Subtle red tie sway
    if (tieRef.current) {
      tieRef.current.rotation.z = THREE.MathUtils.lerp(
        tieRef.current.rotation.z,
        Math.sin(t * 2.0) * (state === 'speaking' ? 0.04 : 0.008),
        0.12
      );
    }
  });

  return (
    <group ref={rootRef} position={[0, 0.02, 0]}>
      {/* Torso / Full Upper Body */}
      <group ref={torsoRef}>
        {/* Tailored Navy Suit Jacket (Woven Texture from Bust HTML) */}
        <mesh
          position={[0, 0.96, 0]}
          castShadow
          receiveShadow
          material={bodyMats.suit}
        >
          <cylinderGeometry args={[0.39, 0.35, 0.82, 32]} />
        </mesh>

        {/* Broad Presidential Shoulders */}
        <mesh
          position={[0, 1.3, 0]}
          scale={[1.22, 0.56, 0.68]}
          castShadow
          material={bodyMats.suit}
        >
          <sphereGeometry args={[0.365, 32, 22]} />
        </mesh>

        {/* Front Chest Tailoring */}
        <mesh
          position={[0, 1.07, 0.13]}
          scale={[1.08, 1.12, 0.62]}
          castShadow
          material={bodyMats.suit}
        >
          <sphereGeometry args={[0.295, 28, 20]} />
        </mesh>

        {/* Crisp White Shirt V-front */}
        <mesh
          position={[0, 1.17, 0.255]}
          rotation={[0.08, 0, 0]}
          material={bodyMats.shirt}
        >
          <coneGeometry args={[0.165, 0.46, 3]} />
        </mesh>
        <mesh
          position={[0, 1.24, 0.255]}
          rotation={[0.08, 0, Math.PI]}
          material={bodyMats.shirt}
        >
          <coneGeometry args={[0.14, 0.36, 3]} />
        </mesh>

        {/* Shirt Collar */}
        <mesh
          position={[-0.08, 1.39, 0.125]}
          rotation={[0.38, -0.35, -0.45]}
          material={bodyMats.shirt}
        >
          <boxGeometry args={[0.145, 0.085, 0.032]} />
        </mesh>
        <mesh
          position={[0.08, 1.39, 0.125]}
          rotation={[0.38, 0.35, 0.45]}
          material={bodyMats.shirt}
        >
          <boxGeometry args={[0.145, 0.085, 0.032]} />
        </mesh>

        {/* Suit Lapels */}
        <mesh
          position={[-0.15, 1.17, 0.28]}
          rotation={[0.12, -0.22, -0.32]}
          castShadow
          material={bodyMats.suitDark}
        >
          <boxGeometry args={[0.12, 0.46, 0.042]} />
        </mesh>
        <mesh
          position={[0.15, 1.17, 0.28]}
          rotation={[0.12, 0.22, 0.32]}
          castShadow
          material={bodyMats.suitDark}
        >
          <boxGeometry args={[0.12, 0.46, 0.042]} />
        </mesh>
        <mesh
          position={[-0.185, 1.325, 0.26]}
          rotation={[0.15, -0.28, -0.9]}
          material={bodyMats.suitDark}
        >
          <boxGeometry args={[0.088, 0.095, 0.038]} />
        </mesh>
        <mesh
          position={[0.185, 1.325, 0.26]}
          rotation={[0.15, 0.28, 0.9]}
          material={bodyMats.suitDark}
        >
          <boxGeometry args={[0.088, 0.095, 0.038]} />
        </mesh>

        {/* US Flag Lapel Pin (Crisp Canvas Texture!) */}
        <group position={[0.18, 1.24, 0.305]} rotation={[0.08, 0.22, -0.18]}>
          <mesh material={bodyMats.gold}>
            <boxGeometry args={[0.062, 0.038, 0.012]} />
          </mesh>
          <mesh position={[0, 0, 0.007]} material={bodyMats.flag}>
            <planeGeometry args={[0.056, 0.032]} />
          </mesh>
        </group>

        {/* White Pocket Square */}
        <mesh
          position={[0.215, 1.07, 0.28]}
          rotation={[-0.1, 0.3, -0.08]}
          material={bodyMats.shirt}
        >
          <boxGeometry args={[0.09, 0.035, 0.018]} />
        </mesh>

        {/* Iconic Extra-Long Red Silk Tie (Patterned Texture) */}
        <group ref={tieRef} position={[0, 1.35, 0.3]}>
          <mesh
            position={[0, 0, 0.01]}
            rotation={[0.15, 0, 0]}
            castShadow
            material={bodyMats.tie}
          >
            <cylinderGeometry args={[0.05, 0.038, 0.08, 14]} />
          </mesh>
          <mesh position={[0, -0.32, 0.022]} castShadow material={bodyMats.tie}>
            <boxGeometry args={[0.095, 0.58, 0.026]} />
          </mesh>
          <mesh
            position={[0, -0.64, 0.022]}
            rotation={[0, 0, Math.PI]}
            material={bodyMats.tie}
          >
            <coneGeometry args={[0.054, 0.1, 4]} />
          </mesh>
        </group>

        {/* Neck joining body & high-detail rigged head cleanly */}
        <mesh position={[0, 1.44, 0.01]} castShadow material={bodyMats.skin}>
          <cylinderGeometry args={[0.115, 0.138, 0.24, 28]} />
        </mesh>

        {/* ===== HIGH-DETAIL RIGGED TRUMP BUST HEAD ===== */}
        <group
          ref={headAnchorRef}
          position={[0, 1.49, 0.02]}
          scale={[0.37, 0.37, 0.37]}
        >
          <primitive object={headRig.headRoot} />
        </group>

        {/* ================= LEFT ARM (viewer's right) ================= */}
        <group ref={leftArmRef} position={[0.44, 1.24, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow material={bodyMats.suit}>
            <capsuleGeometry args={[0.108, 0.34, 10, 18]} />
          </mesh>
          <group ref={leftForearmRef} position={[0, -0.43, 0]}>
            <mesh
              position={[0, -0.2, 0.03]}
              rotation={[0.12, 0, 0]}
              castShadow
              material={bodyMats.suit}
            >
              <capsuleGeometry args={[0.09, 0.3, 10, 18]} />
            </mesh>
            <mesh
              position={[0, -0.37, 0.05]}
              rotation={[0.12, 0, 0]}
              material={bodyMats.shirt}
            >
              <cylinderGeometry args={[0.074, 0.07, 0.06, 16]} />
            </mesh>
            {/* Expressive Left Hand with Articulated Fingers */}
            <group
              ref={leftHandRef}
              position={[0, -0.46, 0.068]}
              rotation={[0.18, 0, 0]}
            >
              <mesh scale={[0.88, 1.0, 0.48]} castShadow material={bodyMats.skin}>
                <sphereGeometry args={[0.068, 16, 12]} />
              </mesh>
              {[-0.036, -0.012, 0.012, 0.036].map((fx, i) => (
                <mesh
                  key={i}
                  position={[fx, -0.062, 0.004]}
                  rotation={[0.2, 0, fx * 1.4]}
                  material={bodyMats.skin}
                >
                  <capsuleGeometry args={[0.011, 0.044 - Math.abs(i - 1.5) * 0.005, 4, 8]} />
                </mesh>
              ))}
              <mesh
                position={[-0.054, -0.005, 0.024]}
                rotation={[0.35, 0, 0.72]}
                material={bodyMats.skin}
              >
                <capsuleGeometry args={[0.015, 0.042, 4, 8]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* ================= RIGHT ARM (viewer's left) ================= */}
        <group ref={rightArmRef} position={[-0.44, 1.24, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow material={bodyMats.suit}>
            <capsuleGeometry args={[0.108, 0.34, 10, 18]} />
          </mesh>
          <group ref={rightForearmRef} position={[0, -0.43, 0]}>
            <mesh
              position={[0, -0.2, 0.03]}
              rotation={[0.12, 0, 0]}
              castShadow
              material={bodyMats.suit}
            >
              <capsuleGeometry args={[0.09, 0.3, 10, 18]} />
            </mesh>
            <mesh
              position={[0, -0.37, 0.05]}
              rotation={[0.12, 0, 0]}
              material={bodyMats.shirt}
            >
              <cylinderGeometry args={[0.074, 0.07, 0.06, 16]} />
            </mesh>
            {/* Expressive Right Hand with Articulated Fingers */}
            <group
              ref={rightHandRef}
              position={[0, -0.46, 0.068]}
              rotation={[0.18, 0, 0]}
            >
              <mesh scale={[0.88, 1.0, 0.48]} castShadow material={bodyMats.skin}>
                <sphereGeometry args={[0.068, 16, 12]} />
              </mesh>
              {[-0.036, -0.012, 0.012, 0.036].map((fx, i) => (
                <mesh
                  key={i}
                  position={[fx, -0.062, 0.004]}
                  rotation={[0.2, 0, fx * 1.4]}
                  material={bodyMats.skin}
                >
                  <capsuleGeometry args={[0.011, 0.044 - Math.abs(i - 1.5) * 0.005, 4, 8]} />
                </mesh>
              ))}
              <mesh
                position={[0.054, -0.005, 0.024]}
                rotation={[0.35, 0, -0.72]}
                material={bodyMats.skin}
              >
                <capsuleGeometry args={[0.015, 0.042, 4, 8]} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Full Lower Body (Navy trousers visible behind/beside podium when orbiting!) */}
        <mesh position={[0, 0.52, 0]} castShadow material={bodyMats.suitDark}>
          <boxGeometry args={[0.64, 0.22, 0.34]} />
        </mesh>
        <mesh position={[-0.17, 0.24, 0]} castShadow material={bodyMats.suitDark}>
          <cylinderGeometry args={[0.14, 0.12, 0.5, 16]} />
        </mesh>
        <mesh position={[0.17, 0.24, 0]} castShadow material={bodyMats.suitDark}>
          <cylinderGeometry args={[0.14, 0.12, 0.5, 16]} />
        </mesh>
        {/* Polished black dress shoes */}
        <mesh position={[-0.17, 0.02, 0.07]} scale={[0.9, 0.5, 1.5]} castShadow material={bodyMats.suitDark}>
          <sphereGeometry args={[0.11, 14, 10]} />
        </mesh>
        <mesh position={[0.17, 0.02, 0.07]} scale={[0.9, 0.5, 1.5]} castShadow material={bodyMats.suitDark}>
          <sphereGeometry args={[0.11, 14, 10]} />
        </mesh>
      </group>
    </group>
  );
}
