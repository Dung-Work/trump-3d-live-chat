import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { AvatarState, LipSyncData } from '../types';

interface LoadedGlbAvatarProps {
  url: string;
  state: AvatarState;
  lipSyncRef: { current: LipSyncData };
  scaleMultiplier: number;
  offsetY: number;
  enableGestures: boolean;
}

interface MorphBinding {
  mesh: THREE.Mesh;
  index: number;
}

/**
 * Universal GLB / VRM avatar loader with automatic normalization,
 * morph-target lip-sync (ARKit / Ready Player Me / VRM), blinking,
 * and bone-based head/jaw/arm fallback animation.
 */
export function LoadedGlbAvatar({
  url,
  state,
  lipSyncRef,
  scaleMultiplier,
  offsetY,
  enableGestures,
}: LoadedGlbAvatarProps) {
  const gltf = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const animRef = useRef({
    smoothOpen: 0,
    smoothWide: 0,
    smoothRound: 0,
    blinkTimer: 2.5,
    blinkProgress: 0,
    isBlinking: false,
    lastPulse: 0,
    nodImpulse: 0,
  });

  // Clone scene safely so re-mounting or swapping models stays clean
  const {
    sceneClone,
    baseScale,
    basePosition,
    jawOpenTargets,
    roundTargets,
    smileTargets,
    blinkTargets,
    browTargets,
    headBone,
    neckBone,
    jawBone,
    leftArmBone,
    rightArmBone,
    baseRotations,
  } = useMemo(() => {
    const clone = gltf.scene.clone(true);

    // Enable shadows on all meshes
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    // Normalize model height to ~1.9m so it fits the stage cleanly
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const safeHeight = size.y > 0.01 ? size.y : 1;
    const targetHeight = 1.95;
    const computedScale = targetHeight / safeHeight;

    const pos = new THREE.Vector3(
      -center.x * computedScale,
      -box.min.y * computedScale,
      -center.z * computedScale
    );

    const jawOpen: MorphBinding[] = [];
    const round: MorphBinding[] = [];
    const smile: MorphBinding[] = [];
    const blink: MorphBinding[] = [];
    const brow: MorphBinding[] = [];

    const boneMap: {
      head: THREE.Object3D | null;
      neck: THREE.Object3D | null;
      jaw: THREE.Object3D | null;
      leftArm: THREE.Object3D | null;
      rightArm: THREE.Object3D | null;
    } = {
      head: null,
      neck: null,
      jaw: null,
      leftArm: null,
      rightArm: null,
    };

    clone.traverse((obj) => {
      // Collect Morph Targets
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        const dict = mesh.morphTargetDictionary;
        for (const key of Object.keys(dict)) {
          const lower = key.toLowerCase();
          const index = dict[key];
          if (
            lower === 'jawopen' ||
            lower === 'mouthopen' ||
            lower === 'viseme_aa' ||
            lower === 'aa' ||
            lower === 'a' ||
            lower === 'open'
          ) {
            jawOpen.push({ mesh, index });
          } else if (
            lower === 'mouthfunnel' ||
            lower === 'viseme_o' ||
            lower === 'viseme_u' ||
            lower === 'oh' ||
            lower === 'ou' ||
            lower === 'o'
          ) {
            round.push({ mesh, index });
          } else if (
            lower.includes('mouthsmile') ||
            lower === 'viseme_ee' ||
            lower === 'ee' ||
            lower === 'ih'
          ) {
            smile.push({ mesh, index });
          } else if (
            lower.includes('eyeblink') ||
            lower === 'blink' ||
            lower === 'blink_l' ||
            lower === 'blink_r'
          ) {
            blink.push({ mesh, index });
          } else if (lower.includes('browinnerup') || lower.includes('browouterup')) {
            brow.push({ mesh, index });
          }
        }
      }

      // Collect Skeletal Bones
      const n = obj.name.toLowerCase();
      if (!boneMap.head && n.includes('head') && !n.includes('top') && !n.includes('end')) {
        boneMap.head = obj;
      }
      if (!boneMap.neck && n.includes('neck')) {
        boneMap.neck = obj;
      }
      if (!boneMap.jaw && n.includes('jaw')) {
        boneMap.jaw = obj;
      }
      if (
        !boneMap.leftArm &&
        (n.includes('leftarm') || n.includes('left_arm') || n.includes('upperarm_l'))
      ) {
        boneMap.leftArm = obj;
      }
      if (
        !boneMap.rightArm &&
        (n.includes('rightarm') || n.includes('right_arm') || n.includes('upperarm_r'))
      ) {
        boneMap.rightArm = obj;
      }
    });

    const rotations = new Map<THREE.Object3D, THREE.Euler>();
    const collected: Array<THREE.Object3D | null> = [
      boneMap.head,
      boneMap.neck,
      boneMap.jaw,
      boneMap.leftArm,
      boneMap.rightArm,
    ];
    for (const b of collected) {
      if (b) rotations.set(b, b.rotation.clone());
    }

    return {
      sceneClone: clone,
      baseScale: computedScale,
      basePosition: pos,
      jawOpenTargets: jawOpen,
      roundTargets: round,
      smileTargets: smile,
      blinkTargets: blink,
      browTargets: brow,
      headBone: boneMap.head,
      neckBone: boneMap.neck,
      jawBone: boneMap.jaw,
      leftArmBone: boneMap.leftArm,
      rightArmBone: boneMap.rightArm,
      baseRotations: rotations,
    };
  }, [gltf.scene]);

  // Dispose cloned URL cache gracefully if unmounted
  useEffect(() => {
    return () => {
      // Keep gltf cached cleanly while mounted; user blob cleanup happens in parent
    };
  }, [url]);

  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clockState.clock.getElapsedTime();
    const anim = animRef.current;
    const lip = lipSyncRef.current;

    const activeSpeak = state === 'speaking' && lip.isActive;
    const targetOpen = activeSpeak
      ? Math.min(1, lip.volume * 0.72 + lip.low * 0.5)
      : state === 'speaking'
      ? Math.max(0, 0.14 + 0.1 * Math.sin(t * 9.5))
      : 0;
    const targetRound = activeSpeak ? Math.min(1, lip.mid * 0.75) : 0;
    const targetWide = activeSpeak ? Math.min(0.6, lip.high * 0.55) : 0.08;

    anim.smoothOpen = THREE.MathUtils.lerp(anim.smoothOpen, targetOpen, 0.45);
    anim.smoothRound = THREE.MathUtils.lerp(anim.smoothRound, targetRound, 0.35);
    anim.smoothWide = THREE.MathUtils.lerp(anim.smoothWide, targetWide, 0.25);

    if (lip.wordPulse > anim.lastPulse) {
      anim.lastPulse = lip.wordPulse;
      anim.nodImpulse = Math.min(1, anim.nodImpulse + 0.5);
    }
    anim.nodImpulse *= Math.pow(0.06, dt);

    // Blinking
    anim.blinkTimer -= dt;
    if (anim.blinkTimer <= 0 && !anim.isBlinking) {
      anim.isBlinking = true;
      anim.blinkProgress = 0;
    }
    let blinkVal = 0;
    if (anim.isBlinking) {
      anim.blinkProgress += dt * 7.5;
      if (anim.blinkProgress >= Math.PI) {
        anim.isBlinking = false;
        anim.blinkTimer = 2.6 + Math.random() * 3.0;
      } else {
        blinkVal = Math.sin(anim.blinkProgress);
      }
    }

    // Apply Morph Targets
    for (const b of jawOpenTargets) {
      b.mesh.morphTargetInfluences![b.index] = anim.smoothOpen;
    }
    for (const b of roundTargets) {
      b.mesh.morphTargetInfluences![b.index] = anim.smoothRound;
    }
    for (const b of smileTargets) {
      b.mesh.morphTargetInfluences![b.index] = anim.smoothWide;
    }
    for (const b of blinkTargets) {
      b.mesh.morphTargetInfluences![b.index] = blinkVal;
    }
    for (const b of browTargets) {
      b.mesh.morphTargetInfluences![b.index] =
        state === 'speaking' ? Math.min(0.6, anim.smoothOpen * 0.45 + anim.nodImpulse * 0.25) : 0;
    }

    // Bone-based Jaw Fallback
    if (jawBone && baseRotations.has(jawBone)) {
      const base = baseRotations.get(jawBone)!;
      jawBone.rotation.x = THREE.MathUtils.lerp(
        jawBone.rotation.x,
        base.x + anim.smoothOpen * 0.28,
        0.4
      );
    }

    // Head & Neck Motion
    let hx = Math.sin(t * 0.9) * 0.025;
    let hy = Math.sin(t * 0.5) * 0.05;
    let hz = Math.sin(t * 0.4) * 0.02;
    if (state === 'listening') {
      hx = 0.04;
      hy = 0.05;
      hz = 0.08;
    } else if (state === 'thinking') {
      hx = -0.06;
      hy = -0.12;
      hz = -0.05;
    } else if (state === 'speaking') {
      hx = Math.sin(t * 2.5) * 0.05 + anim.nodImpulse * 0.09;
      hy = Math.sin(t * 1.7) * 0.09;
      hz = Math.sin(t * 2.0) * 0.045;
    }

    if (headBone && baseRotations.has(headBone)) {
      const base = baseRotations.get(headBone)!;
      headBone.rotation.x = THREE.MathUtils.lerp(headBone.rotation.x, base.x + hx, 0.12);
      headBone.rotation.y = THREE.MathUtils.lerp(headBone.rotation.y, base.y + hy, 0.12);
      headBone.rotation.z = THREE.MathUtils.lerp(headBone.rotation.z, base.z + hz, 0.12);
    } else if (groupRef.current) {
      // Gentle root motion if model has no head bone
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        hy * 0.65,
        0.08
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        hx * 0.45,
        0.08
      );
    }

    if (neckBone && baseRotations.has(neckBone)) {
      const base = baseRotations.get(neckBone)!;
      neckBone.rotation.y = THREE.MathUtils.lerp(neckBone.rotation.y, base.y + hy * 0.35, 0.08);
    }

    // Subtle breathing
    if (groupRef.current) {
      groupRef.current.position.y = offsetY + Math.sin(t * 1.6) * 0.008;
    }

    // Gentle arm gestures
    if (enableGestures && leftArmBone && rightArmBone) {
      const baseL = baseRotations.get(leftArmBone);
      const baseR = baseRotations.get(rightArmBone);
      if (baseL && baseR) {
        const speakWave = state === 'speaking' ? Math.sin(t * 2.6) * (0.1 + anim.smoothOpen * 0.12) : 0;
        leftArmBone.rotation.x = THREE.MathUtils.lerp(leftArmBone.rotation.x, baseL.x + speakWave, 0.08);
        rightArmBone.rotation.x = THREE.MathUtils.lerp(rightArmBone.rotation.x, baseR.x - speakWave, 0.08);
      }
    }
  });

  const finalScale = baseScale * scaleMultiplier;

  return (
    <group ref={groupRef} position={[0, offsetY, 0]}>
      <primitive
        object={sceneClone}
        scale={finalScale}
        position={[
          basePosition.x * scaleMultiplier,
          basePosition.y * scaleMultiplier,
          basePosition.z * scaleMultiplier,
        ]}
      />
    </group>
  );
}
