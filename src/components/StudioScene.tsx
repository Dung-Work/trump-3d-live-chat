import { useRef } from 'react';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Minimalist Oval Office / Press Briefing Stage with 3-point studio lighting,
 * warm architectural arches, subtle bokeh flags accent, and presidential podium.
 */
export function StudioScene() {
  const rimGlowRef = useRef<THREE.MeshBasicMaterial>(null);

  useFrame((state) => {
    if (rimGlowRef.current) {
      const pulse = 0.22 + Math.sin(state.clock.getElapsedTime() * 0.6) * 0.03;
      rimGlowRef.current.opacity = pulse;
    }
  });

  return (
    <>
      {/* Deep atmospheric background & soft depth fog */}
      <color attach="background" args={['#0b1526']} />
      <fog attach="fog" args={['#0b1526', 6.5, 16]} />

      {/* Synthetic studio HDR environment for crisp suit/gold/eye reflections */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={1.5}
          position={[0, 6, 4]}
          scale={8}
          color="#fff4de"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-5, 2, 3]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[6, 4, 1]}
          color="#a8c9ff"
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[5, 3, -2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[5, 4, 1]}
          color="#ffdca3"
        />
      </Environment>

      {/* ============ 3-POINT STUDIO LIGHTING ============ */}
      {/* Base ambient fill */}
      <ambientLight intensity={0.42} color="#dce7ff" />
      <hemisphereLight args={['#e8f0ff', '#1b2434', 0.45]} />

      {/* 1. Key Light (warm front-left studio key casting soft shadows) */}
      <directionalLight
        position={[2.8, 4.6, 4.2]}
        intensity={2.4}
        color="#fff3dc"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={14}
        shadow-camera-left={-2.5}
        shadow-camera-right={2.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-1}
        shadow-bias={-0.0005}
      />

      {/* 2. Fill Light (cool presidential blue softening shadows) */}
      <directionalLight
        position={[-3.5, 2.6, 2.5]}
        intensity={0.95}
        color="#9dc0ff"
      />

      {/* 3. Rim / Back Light (golden silhouette halo behind hair & shoulders) */}
      <spotLight
        position={[0.6, 3.8, -3.2]}
        intensity={4.2}
        angle={0.65}
        penumbra={0.85}
        color="#ffcf7d"
        distance={12}
      />

      {/* Subtle warm podium uplight */}
      <pointLight
        position={[0, 1.0, 1.3]}
        intensity={0.75}
        distance={3.5}
        color="#ffe8c2"
      />

      {/* ============ OVAL OFFICE / PRESS BRIEFING BACKDROP ============ */}
      <group position={[0, 0, -2.9]}>
        {/* Curved dark royal blue studio backdrop */}
        <mesh receiveShadow position={[0, 2.3, 0]}>
          <planeGeometry args={[14, 7]} />
          <meshStandardMaterial color="#10203a" roughness={0.86} metalness={0.08} />
        </mesh>

        {/* Classical arched wall panels */}
        {[-2.4, 0, 2.4].map((x) => (
          <group key={x} position={[x, 2.2, 0.08]}>
            <mesh>
              <boxGeometry args={[1.65, 3.9, 0.08]} />
              <meshStandardMaterial color="#152948" roughness={0.78} metalness={0.12} />
            </mesh>
            {/* Subtle gold trim frame */}
            <mesh position={[0, 1.97, 0.05]}>
              <boxGeometry args={[1.72, 0.045, 0.04]} />
              <meshStandardMaterial color="#c9a23b" roughness={0.32} metalness={0.75} />
            </mesh>
            <mesh position={[0, -1.97, 0.05]}>
              <boxGeometry args={[1.72, 0.045, 0.04]} />
              <meshStandardMaterial color="#c9a23b" roughness={0.32} metalness={0.75} />
            </mesh>
            <mesh position={[-0.84, 0, 0.05]}>
              <boxGeometry args={[0.045, 3.98, 0.04]} />
              <meshStandardMaterial color="#b38d2d" roughness={0.35} metalness={0.72} />
            </mesh>
            <mesh position={[0.84, 0, 0.05]}>
              <boxGeometry args={[0.045, 3.98, 0.04]} />
              <meshStandardMaterial color="#b38d2d" roughness={0.35} metalness={0.72} />
            </mesh>
          </group>
        ))}

        {/* Soft circular presidential backdrop halo */}
        <mesh position={[0, 1.75, 0.04]}>
          <circleGeometry args={[1.95, 48]} />
          <meshBasicMaterial
            ref={rimGlowRef}
            color="#3b6cb8"
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </mesh>

        {/* Minimalist side drapes (subtle patriotic red & navy hints) */}
        <mesh position={[-3.95, 2.2, 0.25]} castShadow>
          <cylinderGeometry args={[0.38, 0.48, 5.2, 16]} />
          <meshStandardMaterial color="#6e1620" roughness={0.85} metalness={0.05} />
        </mesh>
        <mesh position={[3.95, 2.2, 0.25]} castShadow>
          <cylinderGeometry args={[0.38, 0.48, 5.2, 16]} />
          <meshStandardMaterial color="#6e1620" roughness={0.85} metalness={0.05} />
        </mesh>
        <mesh position={[-3.35, 2.2, 0.18]}>
          <cylinderGeometry args={[0.26, 0.34, 5.2, 14]} />
          <meshStandardMaterial color="#1a335c" roughness={0.82} metalness={0.08} />
        </mesh>
        <mesh position={[3.35, 2.2, 0.18]}>
          <cylinderGeometry args={[0.26, 0.34, 5.2, 14]} />
          <meshStandardMaterial color="#1a335c" roughness={0.82} metalness={0.08} />
        </mesh>

        {/* Subtle golden stars arc motif high on center panel */}
        <mesh position={[0, 2.95, 0.15]}>
          <torusGeometry args={[0.55, 0.018, 12, 48]} />
          <meshStandardMaterial color="#d4af37" roughness={0.28} metalness={0.82} />
        </mesh>
      </group>

      {/* ============ STUDIO FLOOR ============ */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#0d1729" roughness={0.42} metalness={0.25} />
      </mesh>
      {/* Subtle circular carpet under avatar */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <circleGeometry args={[2.1, 48]} />
        <meshStandardMaterial color="#162947" roughness={0.78} metalness={0.08} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
        <ringGeometry args={[2.06, 2.13, 64]} />
        <meshStandardMaterial color="#c9a23b" roughness={0.35} metalness={0.7} />
      </mesh>

      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.55}
        scale={6}
        blur={2.1}
        far={3.5}
      />

      {/* ============ PRESIDENTIAL PODIUM / LECTERN ============ */}
      <group position={[0, 0, 0.72]}>
        {/* Main mahogany wood body */}
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.88, 0.44]} />
          <meshStandardMaterial color="#3c2214" roughness={0.48} metalness={0.12} />
        </mesh>
        {/* Podium top slant surface */}
        <mesh position={[0, 0.9, -0.02]} rotation={[0.14, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.04, 0.055, 0.56]} />
          <meshStandardMaterial color="#4b2c1a" roughness={0.38} metalness={0.15} />
        </mesh>
        {/* Gold Presidential Seal Plaque */}
        <mesh position={[0, 0.62, 0.228]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.165, 0.165, 0.018, 32]} />
          <meshStandardMaterial color="#d4af37" roughness={0.28} metalness={0.85} />
        </mesh>
        <mesh position={[0, 0.62, 0.236]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.012, 32]} />
          <meshStandardMaterial color="#162d50" roughness={0.42} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.62, 0.244]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.012, 20]} />
          <meshStandardMaterial color="#e5c158" roughness={0.26} metalness={0.88} />
        </mesh>

        {/* Dual Gooseneck Press Microphones */}
        {[-0.22, 0.22].map((mx) => (
          <group key={mx} position={[mx, 0.92, -0.02]}>
            <mesh>
              <cylinderGeometry args={[0.022, 0.026, 0.03, 12]} />
              <meshStandardMaterial color="#1a1d24" roughness={0.4} metalness={0.7} />
            </mesh>
            <mesh position={[0, 0.13, -0.04]} rotation={[-0.26, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.26, 8]} />
              <meshStandardMaterial color="#252932" roughness={0.35} metalness={0.8} />
            </mesh>
            <mesh position={[0, 0.255, -0.085]} rotation={[-0.55, 0, 0]}>
              <capsuleGeometry args={[0.016, 0.028, 6, 12]} />
              <meshStandardMaterial color="#14161b" roughness={0.85} metalness={0.15} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}
