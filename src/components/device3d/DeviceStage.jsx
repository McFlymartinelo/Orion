import { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { DeviceModel } from './models';
import { createShadowTexture } from './textures';
import { deviceAccent } from '../../data/deviceProfiles';

const INTRO_MS = 850;
const INTRO_FROM = new THREE.Vector3(3.7, 2.15, 4.8);
const INTRO_TO = new THREE.Vector3(2.05, 1.08, 3.05);
const LOOK_AT = new THREE.Vector3(0, -0.04, 0);

/** Léger travelling avant à l'ouverture de la fiche : l'objet « arrive » vers nous. */
function CameraIntro() {
  const camera = useThree((state) => state.camera);
  const controls = useThree((state) => state.controls);
  const done = useRef(false);
  const startedAt = useRef(null);
  const from = useMemo(() => INTRO_FROM.clone(), []);
  const to = useMemo(() => INTRO_TO.clone(), []);

  useFrame(({ clock }) => {
    if (done.current || !controls) return;
    if (startedAt.current == null) startedAt.current = clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - startedAt.current) / (INTRO_MS / 1000));
    const eased = 1 - (1 - t) ** 3;
    camera.position.lerpVectors(from, to, eased);
    controls.target.lerpVectors(LOOK_AT, LOOK_AT, eased);
    controls.update();
    if (t >= 1) done.current = true;
  });

  return null;
}

/** Entrée du modèle : petite mise à l'échelle + rotation, puis on laisse la main. */
function Entrance({ children }) {
  const group = useRef();
  const startedAt = useRef(null);

  useFrame(({ clock }) => {
    if (!group.current) return;
    if (startedAt.current == null) startedAt.current = clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - startedAt.current) / 0.75);
    const eased = 1 - (1 - t) ** 3;
    group.current.scale.setScalar(0.84 + 0.16 * eased);
    group.current.position.y = -0.18 * (1 - eased);
    group.current.rotation.y = -0.4 * (1 - eased);
  });

  return <group ref={group}>{children}</group>;
}

/** Socle discret : ombre douce + anneau à la couleur de l'appareil. */
function StageFloor({ accent }) {
  const shadow = useMemo(() => createShadowTexture(), []);

  return (
    <group position={[0, -0.9, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.12, 64]} />
        <meshStandardMaterial color="#0b0d14" roughness={0.88} metalness={0.12} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} scale={[2.3, 1.35, 1]}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={shadow} transparent opacity={0.72} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[1.04, 1.065, 96]} />
        <meshBasicMaterial color={accent} transparent opacity={0.42} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * Scène 3D d'un appareil : modèle procédural, éclairage de studio, rotation
 * automatique et léger travelling d'ouverture. Le canvas accepte le scroll
 * vertical sur téléphone (`touch-action: pan-y`) pour ne pas bloquer la fiche.
 *
 * @param {{device: Object, profile: Object}} props
 */
export default function DeviceStage({ device, profile }) {
  const accent = deviceAccent(device, profile);
  const fit = profile?.fit ?? 1;

  return (
    <div className="h-full w-full">
      <Canvas
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, powerPreference: 'default' }}
        camera={{ fov: 34, near: 0.1, far: 40, position: [3.7, 2.15, 4.8] }}
        className="orion-device-stage"
        onCreated={({ gl }) => {
          // Fond transparent : le halo CSS de la fiche reste visible.
          gl.setClearColor(0x000000, 0);
        }}
      >
        <ambientLight intensity={0.55} />
        <hemisphereLight args={['#d9e9ff', '#17121f', 0.65]} />
        <directionalLight position={[3.4, 5.2, 4.2]} intensity={2.1} color="#fff2df" />
        <directionalLight position={[-4.2, 2.2, -2.4]} intensity={1.15} color="#7fb2ff" />
        <pointLight position={[0, 1.9, 2.4]} intensity={10} distance={9} color="#ffffff" />
        <pointLight position={[0, 0.1, -2.2]} intensity={12} distance={8} color={accent} />

        <group scale={fit}>
          <StageFloor accent={accent} />
          <Suspense fallback={null}>
            <Entrance>
              <DeviceModel device={device} profile={profile} />
            </Entrance>
          </Suspense>
        </group>

        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom={false}
          autoRotate
          autoRotateSpeed={0.55}
          rotateSpeed={0.55}
          enableDamping
          dampingFactor={0.08}
          minPolarAngle={Math.PI / 4.2}
          maxPolarAngle={Math.PI / 1.85}
          target={[0, -0.04, 0]}
        />
        <CameraIntro />
      </Canvas>
    </div>
  );
}
