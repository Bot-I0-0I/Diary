import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CoverThemeId } from '../../types/diary';
import { DiaryBook3D } from './DiaryBook3D';
import { DeskSceneProps } from './DeskSceneProps';

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();
    return () => {
      envTarget.dispose();
      scene.environment = null;
    };
  }, [gl, scene]);
  return null;
}

const _targetLook = new THREE.Vector3();

function DeskCameraRig({
  pointerTilt,
  reducedMotion,
  isSoftwareGl,
  showHeroBook,
}: {
  pointerTilt: { x: number; y: number };
  reducedMotion: boolean;
  isSoftwareGl: boolean;
  showHeroBook: boolean;
}) {
  const { camera, size } = useThree();
  const initializedRef = useRef(false);
  const isCompact = size.width < 1024;

  // Desktop frames the full book, mug, pen, and ribbon on the left 60% opposite the unlock card.
  // Mobile pulls back cleanly so the entire journal rests comfortably below the wordmark and above the card.
  const goalPos = useMemo(() => {
    const driftX = reducedMotion ? 0 : pointerTilt.x * 0.22;
    const driftY = reducedMotion ? 0 : -pointerTilt.y * 0.1;
    if (!showHeroBook) return [0, 6.8, 4.6] as const;
    if (isCompact) return [0.02 + driftX * 0.4, 13.4 + driftY * 0.4, 5.8] as const;
    return [1.35 + driftX, 6.45 + driftY, 6.2] as const;
  }, [isCompact, pointerTilt.x, pointerTilt.y, reducedMotion, showHeroBook]);

  const goalLook = useMemo(() => {
    if (!showHeroBook) return [0, 0, 0] as const;
    if (isCompact) return [0.0, 0.0, 2.75] as const;
    return [1.05, 0.0, 0.12] as const;
  }, [isCompact, showHeroBook]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (!initializedRef.current || isSoftwareGl) {
      camera.position.set(goalPos[0], goalPos[1], goalPos[2]);
      _targetLook.set(goalLook[0], goalLook[1], goalLook[2]);
      camera.lookAt(_targetLook);
      initializedRef.current = true;
      return;
    }
    camera.position.x = THREE.MathUtils.damp(camera.position.x, goalPos[0], 4.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, goalPos[1], 4.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, goalPos[2], 4.5, dt);
    _targetLook.set(goalLook[0], goalLook[1], goalLook[2]);
    camera.lookAt(_targetLook);
  });

  useEffect(() => {
    camera.position.set(goalPos[0], goalPos[1], goalPos[2]);
    _targetLook.set(goalLook[0], goalLook[1], goalLook[2]);
    camera.lookAt(_targetLook);
  }, [camera, isCompact, showHeroBook]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}

function InvalidateOnChange({ deps }: { deps: unknown[] }) {
  const { invalidate } = useThree();
  useEffect(() => {
    invalidate();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

interface SceneProps {
  themeId: CoverThemeId;
  ownerName: string;
  showHeroBook: boolean;
  isBookOpen: boolean;
  pointerTilt: { x: number; y: number };
  onHeroBookClick?: () => void;
}

export function Scene({
  themeId,
  ownerName,
  showHeroBook,
  isBookOpen,
  pointerTilt,
  onHeroBookClick,
}: SceneProps) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (contextLost) {
    return (
      <div
        className="fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 25% 20%, #EFE8DB 0%, #E6DDD0 55%, #DBD0BF 100%)',
        }}
      />
    );
  }

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none"
      data-testid="pastelpage-3d-canvas"
      style={{ backgroundColor: '#EAE3D6' }}
    >
      <Canvas
        className={showHeroBook && !isBookOpen ? 'pointer-events-auto' : 'pointer-events-none'}
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        frameloop={isSoftwareGl ? 'demand' : 'always'}
        camera={{ position: [1.35, 6.45, 6.2], fov: 36, near: 0.1, far: 60 }}
        gl={{
          antialias: !isSoftwareGl,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.88,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          const handleLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
          };
          const handleRestored = () => setContextLost(false);
          dom.addEventListener('webglcontextlost', handleLost);
          dom.addEventListener('webglcontextrestored', handleRestored);
        }}
      >
        <color attach="background" args={['#5E4632']} />
        <fog attach="fog" args={['#5E4632', 12, 26]} />
        <StudioEnvironment />

        {/* Cool north window sky fill + warm walnut ground bounce (restrained for rich shadow depth) */}
        <hemisphereLight args={['#CBD8E3', '#4E3825', 0.42]} />

        {/* Angled golden afternoon window key light */}
        <directionalLight
          position={[-5.4, 7.6, 3.6]}
          intensity={1.75}
          color="#FFE3BD"
          castShadow={!isSoftwareGl}
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.025}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />

        {/* Soft cool rim light from opposite rear */}
        <directionalLight position={[6, 3.4, -4.5]} intensity={0.32} color="#BFCFDC" />

        <DeskSceneProps />

        {showHeroBook && (
          <DiaryBook3D
            themeId={themeId}
            ownerName={ownerName}
            isOpen={isBookOpen}
            reducedMotion={reducedMotion}
            isSoftwareGl={isSoftwareGl}
            pointerTilt={pointerTilt}
            onBookClick={onHeroBookClick}
          />
        )}

        <DeskCameraRig
          pointerTilt={pointerTilt}
          reducedMotion={reducedMotion}
          isSoftwareGl={isSoftwareGl}
          showHeroBook={showHeroBook}
        />

        <InvalidateOnChange
          deps={[themeId, ownerName, showHeroBook, isBookOpen, pointerTilt.x, pointerTilt.y]}
        />
      </Canvas>
    </div>
  );
}
