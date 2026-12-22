import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { AvatarSettings, AvatarState, LipSyncData } from '../types';
import { StudioScene } from './StudioScene';
import { StylizedTrump } from './StylizedTrump';
import { LoadedGlbAvatar } from './LoadedGlbAvatar';
import { ErrorBoundary } from './ErrorBoundary';

interface Avatar3DProps {
  state: AvatarState;
  lipSyncRef: { current: LipSyncData };
  avatarSettings: AvatarSettings;
  defaultGlbAvailable: boolean;
  defaultGlbUrl: string;
  cameraResetSignal: number;
  onModelLoadError?: (msg: string) => void;
}

function CameraController({ resetSignal }: { resetSignal: number }) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  useEffect(() => {
    if (resetSignal === 0) return;
    camera.position.set(0, 1.72, 3.35);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 1.48, 0);
      controlsRef.current.update();
    }
  }, [resetSignal, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0, 1.48, 0]}
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      minDistance={1.55}
      maxDistance={5.2}
      minPolarAngle={Math.PI * 0.24}
      maxPolarAngle={Math.PI * 0.58}
      minAzimuthAngle={-Math.PI * 0.45}
      maxAzimuthAngle={Math.PI * 0.45}
    />
  );
}

export function Avatar3D({
  state,
  lipSyncRef,
  avatarSettings,
  defaultGlbAvailable,
  defaultGlbUrl,
  cameraResetSignal,
  onModelLoadError,
}: Avatar3DProps) {
  // Priority: user-uploaded .glb > auto-detected /models/trump.glb > stylized fallback
  const activeGlbUrl =
    avatarSettings.customModelUrl ??
    (avatarSettings.useCustomModel && defaultGlbAvailable
      ? defaultGlbUrl
      : null);

  const fallbackAvatar = (
    <StylizedTrump
      state={state}
      lipSyncRef={lipSyncRef}
      enableGestures={avatarSettings.enableGestures}
    />
  );

  return (
    <div className="absolute inset-0 h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.72, 3.35], fov: 36, near: 0.1, far: 40 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <StudioScene />

        {activeGlbUrl ? (
          <ErrorBoundary
            resetKey={activeGlbUrl}
            fallback={fallbackAvatar}
            onError={(err) => {
              onModelLoadError?.(
                `Failed to load 3D model (${err.message}). Switched to built-in stylized avatar.`
              );
            }}
          >
            <Suspense fallback={fallbackAvatar}>
              <LoadedGlbAvatar
                url={activeGlbUrl}
                state={state}
                lipSyncRef={lipSyncRef}
                scaleMultiplier={avatarSettings.modelScale}
                offsetY={avatarSettings.modelOffsetY}
                enableGestures={avatarSettings.enableGestures}
              />
            </Suspense>
          </ErrorBoundary>
        ) : (
          fallbackAvatar
        )}

        <CameraController resetSignal={cameraResetSignal} />
      </Canvas>
    </div>
  );
}
