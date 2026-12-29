import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { COVER_THEMES, type CoverThemeId } from '../../types/diary';
import {
  createCoverTitleTexture,
  createDeskShadowTexture,
  createLinenBumpTexture,
  createPageEdgesTexture,
  createRibbonTailGeometry,
} from './textures';

interface DiaryBook3DProps {
  themeId: CoverThemeId;
  ownerName: string;
  isOpen: boolean;
  reducedMotion: boolean;
  isSoftwareGl: boolean;
  pointerTilt: { x: number; y: number };
  onBookClick?: () => void;
}

export function DiaryBook3D({
  themeId,
  ownerName,
  isOpen,
  reducedMotion,
  isSoftwareGl,
  pointerTilt,
  onBookClick,
}: DiaryBook3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const coverHingeRef = useRef<THREE.Group>(null);
  const hoveredRef = useRef(false);
  const { gl, size } = useThree();
  const isCompact = size.width < 1024;

  const theme = useMemo(
    () => COVER_THEMES.find((t) => t.id === themeId) || COVER_THEMES[0],
    [themeId]
  );

  const linenBump = useMemo(() => createLinenBumpTexture(), []);
  const pageEdges = useMemo(() => createPageEdgesTexture(), []);
  const shadowTex = useMemo(() => createDeskShadowTexture(), []);
  const ribbonTailGeo = useMemo(() => createRibbonTailGeometry(), []);
  const coverTitleTex = useMemo(
    () => createCoverTitleTexture(theme, ownerName, gl.capabilities.getMaxAnisotropy()),
    [theme, ownerName, gl]
  );

  useEffect(() => {
    return () => {
      coverTitleTex.dispose();
    };
  }, [coverTitleTex]);

  useEffect(() => {
    return () => {
      linenBump.dispose();
      pageEdges.dispose();
      shadowTex.dispose();
      ribbonTailGeo.dispose();
    };
  }, [linenBump, pageEdges, shadowTex, ribbonTailGeo]);

  const bookW = 2.52;
  const bookH = 3.36;
  const blockDepth = 0.42;
  const coverThick = 0.08;
  const totalHeight = blockDepth + coverThick * 2; // 0.58 resting on y = 0

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (rootRef.current) {
      const targetRotY = isCompact
        ? -0.06 + (reducedMotion ? 0 : pointerTilt.x * 0.03)
        : -0.14 + (reducedMotion ? 0 : pointerTilt.x * 0.04);
      const liftY = hoveredRef.current && !isOpen ? 0.06 : 0;

      if (isSoftwareGl) {
        rootRef.current.position.y = totalHeight / 2 + liftY;
        rootRef.current.rotation.y = targetRotY;
      } else {
        rootRef.current.position.y = THREE.MathUtils.damp(
          rootRef.current.position.y,
          totalHeight / 2 + liftY,
          7,
          dt
        );
        rootRef.current.rotation.y = THREE.MathUtils.damp(
          rootRef.current.rotation.y,
          targetRotY,
          6,
          dt
        );
      }
    }

    if (coverHingeRef.current) {
      // Hinge opens upward/leftward like opening a hardcover book resting on a desk
      const targetOpen = isOpen ? -Math.PI * 0.82 : 0;
      coverHingeRef.current.rotation.y = isSoftwareGl
        ? targetOpen
        : THREE.MathUtils.damp(coverHingeRef.current.rotation.y, targetOpen, 4.8, dt);
    }
  });

  const cornerPositions: Array<[number, number, number]> = [
    [bookW - 0.11, bookH / 2 - 0.11, coverThick / 2 + 0.008],
    [bookW - 0.11, -bookH / 2 + 0.11, coverThick / 2 + 0.008],
  ];

  // Book lies flat on the desk (rotated -Math.PI/2 around X so front cover faces UP toward sky/camera)
  return (
    <group
      ref={rootRef}
      position={[0, totalHeight / 2, 0.05]}
      rotation={[0, isCompact ? -0.06 : -0.14, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onBookClick?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        hoveredRef.current = true;
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        hoveredRef.current = false;
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Flat tabletop rotation: local +Z points UP (+Y world), local +Y points AWAY (-Z world) */}
      <group rotation={[-Math.PI / 2, 0, 0]} position={[-bookW / 2, 0, 0]}>
        {/* 1. Back linen hardcover board resting flush on desk */}
        <mesh position={[bookW / 2, 0, -blockDepth / 2 - coverThick / 2]} castShadow receiveShadow>
          <boxGeometry args={[bookW + 0.08, bookH + 0.12, coverThick]} />
          <meshStandardMaterial
            color={theme.spine}
            roughness={0.84}
            metalness={0.03}
            bumpMap={linenBump}
            bumpScale={0.015}
          />
        </mesh>

        {/* 2. Cream deckle-edge page block */}
        <mesh position={[bookW / 2 - 0.02, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[bookW - 0.06, bookH - 0.08, blockDepth]} />
          <meshStandardMaterial
            color="#FFFFFF"
            map={pageEdges}
            roughness={0.76}
            metalness={0.02}
          />
        </mesh>

        {/* 3. Rounded cloth spine hugging page block cleanly */}
        <mesh position={[-0.03, 0, 0]} scale={[0.48, 1, 1]} castShadow receiveShadow>
          <cylinderGeometry
            args={[
              blockDepth / 2 + coverThick,
              blockDepth / 2 + coverThick,
              bookH + 0.12,
              24,
              1,
              false,
              Math.PI,
              Math.PI,
            ]}
          />
          <meshStandardMaterial
            color={theme.spine}
            roughness={0.82}
            metalness={0.03}
            bumpMap={linenBump}
            bumpScale={0.018}
          />
        </mesh>

        {/* Subtle woven cream/gold headbands at top and bottom of spine */}
        {[-bookH / 2 + 0.04, bookH / 2 - 0.04].map((yPos) => (
          <mesh key={yPos} position={[0.0, yPos, 0]}>
            <boxGeometry args={[0.06, 0.045, blockDepth - 0.02]} />
            <meshStandardMaterial color="#DDD2BE" roughness={0.88} metalness={0} />
          </mesh>
        ))}

        {/* 4. Raised antique brass spine ribs hugging scaled spine */}
        {[-1.08, -0.36, 0.36, 1.08].map((yPos) => (
          <mesh
            key={yPos}
            position={[-0.03, yPos, 0]}
            rotation={[Math.PI / 2, 0, Math.PI / 2]}
            scale={[1, 0.48, 1]}
          >
            <torusGeometry args={[blockDepth / 2 + coverThick, 0.022, 12, 24, Math.PI]} />
            <meshStandardMaterial color="#C8A972" roughness={0.28} metalness={0.86} />
          </mesh>
        ))}

        {/* 5. Woven satin bookmark ribbon resting flat on desk past the bottom edge */}
        <mesh
          geometry={ribbonTailGeo}
          position={[bookW * 0.64, -bookH / 2 + 0.12, -blockDepth / 2 - coverThick + 0.012]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#8F7343" roughness={0.46} metalness={0.08} />
        </mesh>

        {/* 6. Magnetic leather clasp strap wrapping right edge */}
        <mesh position={[bookW + 0.045, 0, 0.02]} castShadow>
          <boxGeometry args={[0.1, 0.44, blockDepth + coverThick * 2 + 0.05]} />
          <meshStandardMaterial color={theme.spine} roughness={0.56} metalness={0.06} />
        </mesh>

        {/* 7. Hinged Front Cover Group */}
        <group ref={coverHingeRef} position={[0, 0, blockDepth / 2 + coverThick / 2]}>
          {/* Front cloth/leather board */}
          <mesh position={[bookW / 2, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[bookW + 0.08, bookH + 0.12, coverThick]} />
            <meshStandardMaterial
              color={theme.primary}
              roughness={0.84}
              metalness={0.03}
              bumpMap={linenBump}
              bumpScale={0.014}
            />
          </mesh>

          {/* Brass-foil stamped front cover artwork */}
          <mesh position={[bookW / 2, 0, coverThick / 2 + 0.002]}>
            <planeGeometry args={[bookW + 0.02, bookH + 0.06]} />
            <meshStandardMaterial
              color="#FFFFFF"
              map={coverTitleTex}
              roughness={0.74}
              metalness={0.14}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>

          {/* Inside front cream endpaper */}
          <mesh position={[bookW / 2, 0, -coverThick / 2 - 0.002]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[bookW - 0.06, bookH - 0.06]} />
            <meshStandardMaterial color="#FAF7F2" roughness={0.92} metalness={0} />
          </mesh>

          {/* 8. Brushed brass corner protectors */}
          {cornerPositions.map(([cx, cy, cz], idx) => (
            <group key={idx} position={[cx, cy, cz]}>
              <mesh position={[0.04, 0, 0]}>
                <boxGeometry args={[0.22, 0.22, 0.022]} />
                <meshStandardMaterial color="#C8A972" roughness={0.26} metalness={0.88} />
              </mesh>
              <mesh position={[0.145, 0, -0.04]}>
                <boxGeometry args={[0.022, 0.22, 0.095]} />
                <meshStandardMaterial color="#C8A972" roughness={0.26} metalness={0.88} />
              </mesh>
            </group>
          ))}

          {/* 9. Clasp front tab & brushed brass snap */}
          <group position={[bookW - 0.16, 0, coverThick / 2 + 0.026]}>
            <mesh castShadow>
              <boxGeometry args={[0.48, 0.42, 0.036]} />
              <meshStandardMaterial color={theme.spine} roughness={0.56} metalness={0.06} />
            </mesh>
            <mesh position={[-0.13, 0, 0.025]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.075, 0.08, 0.024, 24]} />
              <meshStandardMaterial color="#D4B57E" roughness={0.24} metalness={0.9} />
            </mesh>
          </group>
        </group>

        {/* 10. Grounded desk contact shadow directly underneath journal */}
        <mesh position={[bookW / 2 + 0.14, -0.1, -totalHeight / 2 + 0.006]}>
          <planeGeometry args={[bookW + 1.55, bookH + 1.65]} />
          <meshBasicMaterial
            map={shadowTex}
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  );
}
