import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createDeskShadowTexture,
  createWalnutRoughnessTexture,
  createWalnutWoodTexture,
  createWindowSunTexture,
} from './textures';

export function DeskSceneProps() {
  const { gl } = useThree();

  const woodTex = useMemo(
    () => createWalnutWoodTexture(gl.capabilities.getMaxAnisotropy()),
    [gl]
  );
  const woodRough = useMemo(() => createWalnutRoughnessTexture(), []);
  const shadowTex = useMemo(() => createDeskShadowTexture(), []);
  const sunTex = useMemo(() => createWindowSunTexture(), []);

  // Turned stoneware ceramic mug profile
  const mugOuterGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.44, 0.05),
      new THREE.Vector2(0.46, 0.45),
      new THREE.Vector2(0.47, 0.88),
      new THREE.Vector2(0.45, 0.96),
      new THREE.Vector2(0.40, 0.96),
      new THREE.Vector2(0.39, 0.86),
      new THREE.Vector2(0.38, 0.14),
      new THREE.Vector2(0.001, 0.12),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, []);

  // Mug handle curved tube
  const handleGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.43, 0.72, 0),
      new THREE.Vector3(0.68, 0.68, 0),
      new THREE.Vector3(0.71, 0.44, 0),
      new THREE.Vector3(0.64, 0.25, 0),
      new THREE.Vector3(0.42, 0.23, 0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.055, 12, false);
  }, []);

  // Subtle brass paperclip resting flat on desk
  const clipGeo = useMemo(() => {
    const pts = [
      new THREE.Vector3(-0.08, 0, -0.22),
      new THREE.Vector3(-0.08, 0, 0.2),
      new THREE.Vector3(0, 0, 0.26),
      new THREE.Vector3(0.08, 0, 0.2),
      new THREE.Vector3(0.08, 0, -0.18),
      new THREE.Vector3(0.02, 0, -0.23),
      new THREE.Vector3(-0.04, 0, -0.18),
      new THREE.Vector3(-0.04, 0, 0.12),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 36, 0.011, 8, false);
  }, []);

  // Fountain pen pocket clip curve
  const penClipGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.068, -0.78),
      new THREE.Vector3(0, 0.095, -0.76),
      new THREE.Vector3(0, 0.098, -0.35),
      new THREE.Vector3(0, 0.085, -0.26),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.008, 8, false);
  }, []);

  useEffect(() => {
    return () => {
      woodTex.dispose();
      woodRough.dispose();
      shadowTex.dispose();
      sunTex.dispose();
      mugOuterGeo.dispose();
      handleGeo.dispose();
      clipGeo.dispose();
      penClipGeo.dispose();
    };
  }, [woodTex, woodRough, shadowTex, sunTex, mugOuterGeo, handleGeo, clipGeo, penClipGeo]);

  return (
    <group>
      {/* Endless warm oak / light walnut desk tabletop at y = 0 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[36, 28]} />
        <meshStandardMaterial
          map={woodTex}
          roughnessMap={woodRough}
          roughness={0.86}
          metalness={0.02}
        />
      </mesh>

      {/* Soft angled afternoon window sunlight panes cast onto the wood */}
      <mesh
        rotation={[-Math.PI / 2, 0, -0.36]}
        position={[-0.4, 0.003, -0.25]}
        renderOrder={1}
      >
        <planeGeometry args={[10.5, 9.0]} />
        <meshBasicMaterial
          map={sunTex}
          transparent
          opacity={0.62}
          depthWrite={false}
        />
      </mesh>

      {/* Turned walnut & brushed brass fountain pen resting right beside the journal */}
      <group position={[1.56, 0.074, 0.32]} rotation={[0, -0.24, 0]}>
        {/* Pen contact shadow */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.04, -0.069, 0.02]}>
          <planeGeometry args={[0.46, 2.65]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0.72} depthWrite={false} />
        </mesh>

        {/* Main barrel (dark walnut wood) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.25]} castShadow receiveShadow>
          <cylinderGeometry args={[0.062, 0.056, 1.38, 24]} />
          <meshStandardMaterial color="#322318" roughness={0.38} metalness={0.08} />
        </mesh>

        {/* End finial cap (brushed brass) */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.96]} castShadow>
          <cylinderGeometry args={[0.05, 0.058, 0.09, 20]} />
          <meshStandardMaterial color="#C8A972" roughness={0.26} metalness={0.88} />
        </mesh>

        {/* Center brass band ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.42]} castShadow>
          <cylinderGeometry args={[0.067, 0.067, 0.09, 24]} />
          <meshStandardMaterial color="#D4B57E" roughness={0.22} metalness={0.9} />
        </mesh>

        {/* Tapered grip section */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.62]} castShadow>
          <cylinderGeometry args={[0.056, 0.036, 0.34, 24]} />
          <meshStandardMaterial color="#231912" roughness={0.32} metalness={0.14} />
        </mesh>

        {/* Gold fountain pen nib */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.92]} scale={[1.1, 1, 0.45]} castShadow>
          <coneGeometry args={[0.035, 0.28, 12]} />
          <meshStandardMaterial color="#DEC289" roughness={0.2} metalness={0.92} />
        </mesh>

        {/* Pocket clip */}
        <mesh geometry={penClipGeo} castShadow>
          <meshStandardMaterial color="#D4B57E" roughness={0.24} metalness={0.9} />
        </mesh>
      </group>

      {/* Matte stoneware tea mug on a thin cork coaster (upper left, clear of wordmark) */}
      <group position={[-2.18, 0, -1.18]}>
        {/* Contact shadow */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.16, 0.004, 0.14]}>
          <planeGeometry args={[1.85, 1.85]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0.78} depthWrite={false} />
        </mesh>

        {/* Natural cork coaster */}
        <mesh position={[0, 0.025, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.62, 0.63, 0.05, 36]} />
          <meshStandardMaterial color="#9E7C5B" roughness={0.94} metalness={0.0} />
        </mesh>

        {/* Ceramic stoneware mug body */}
        <group position={[0, 0.05, 0]} rotation={[0, -0.58, 0]}>
          <mesh geometry={mugOuterGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#ECE6DA"
              roughness={0.54}
              metalness={0.02}
              clearcoat={0.24}
              clearcoatRoughness={0.5}
            />
          </mesh>

          {/* Unglazed warm clay foot ring */}
          <mesh position={[0, 0.035, 0]} receiveShadow>
            <cylinderGeometry args={[0.425, 0.42, 0.07, 36]} />
            <meshStandardMaterial color="#B5A18A" roughness={0.92} metalness={0} />
          </mesh>

          {/* Handle */}
          <mesh geometry={handleGeo} castShadow>
            <meshPhysicalMaterial
              color="#ECE6DA"
              roughness={0.54}
              metalness={0.02}
              clearcoat={0.24}
              clearcoatRoughness={0.5}
            />
          </mesh>

          {/* Warm amber-brown tea surface inside mug */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.80, 0]}>
            <circleGeometry args={[0.388, 32]} />
            <meshPhysicalMaterial
              color="#4E311B"
              roughness={0.14}
              metalness={0.05}
              clearcoat={1}
              clearcoatRoughness={0.1}
            />
          </mesh>
        </group>
      </group>

      {/* Small brass paperclip resting beside bottom corner */}
      <mesh
        geometry={clipGeo}
        position={[1.56, 0.014, 1.56]}
        rotation={[0, 0.48, 0]}
        castShadow
      >
        <meshStandardMaterial color="#C8A972" roughness={0.24} metalness={0.9} />
      </mesh>
    </group>
  );
}
