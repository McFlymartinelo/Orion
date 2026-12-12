import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import useOrionStore from '../../store/useOrionStore';
import { kelvinToHex } from '../../utils/hueColor';
import { createClimateDisplayTexture, createFabricTexture, createGlowTexture, createMideaLogoTexture, createScreenTexture } from './textures';

/** Couleur active d'une lampe (couleur RGB, sinon température, sinon ambre). */
function lightColor(device) {
  return device.color ?? kelvinToHex(device.kelvin) ?? '#ffd9a0';
}

function brightness(device) {
  return Math.max(0.08, Math.min(1, (device.brightness ?? 60) / 100));
}

/* ───────────────────────────── Cave à vin ───────────────────────────── */

const CAVE_SHELVES = [0.5, 0.18, -0.14, -0.46];
const CAVE_BOTTLES = [-0.27, -0.09, 0.09, 0.27];
const BOTTLE_COLORS = ['#243b2a', '#3d2028', '#2b2a18', '#1e2f3a'];

function Bottle({ position, color, labelColor }) {
  return (
    <group position={position}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.038, 0.038, 0.4, 14]} />
        <meshStandardMaterial color={color} roughness={0.2} metalness={0.12} />
      </mesh>
      <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0395, 0.0395, 0.09, 14]} />
        <meshStandardMaterial color={labelColor} roughness={0.85} />
      </mesh>
      <mesh position={[0.245, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.018, 0.1, 12]} />
        <meshStandardMaterial color={color} roughness={0.22} metalness={0.1} />
      </mesh>
      <mesh position={[0.302, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 0.032, 12]} />
        <meshStandardMaterial color="#b08d57" roughness={0.32} metalness={0.85} />
      </mesh>
    </group>
  );
}

export function WineCellarModel({ device }) {
  const on = Boolean(device.on);
  const innerRef = useRef();
  const lightRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pulse = on ? 0.16 * Math.sin(t * 1.15) : 0;
    if (innerRef.current) innerRef.current.emissiveIntensity = on ? 1.35 + pulse : 0;
    if (lightRef.current) lightRef.current.intensity = on ? 3.4 + pulse * 4 : 0;
  });

  return (
    <group>
      {/* Caisson */}
      <mesh position={[0, 0, -0.325]}>
        <boxGeometry args={[1.18, 1.55, 0.05]} />
        <meshStandardMaterial color="#15161b" roughness={0.38} metalness={0.6} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.56, 0, 0]}>
          <boxGeometry args={[0.06, 1.55, 0.7]} />
          <meshStandardMaterial color="#191a1f" roughness={0.32} metalness={0.7} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`h-${side}`} position={[0, side * 0.745, 0]}>
          <boxGeometry args={[1.18, 0.06, 0.7]} />
          <meshStandardMaterial color="#1d1e24" roughness={0.34} metalness={0.65} />
        </mesh>
      ))}

      {/* Fond chaud de la cave */}
      <mesh position={[0, 0, -0.292]}>
        <planeGeometry args={[1.06, 1.38]} />
        <meshStandardMaterial
          ref={innerRef}
          color="#241505"
          emissive="#ff9d3d"
          emissiveIntensity={on ? 1.35 : 0}
          roughness={0.9}
          toneMapped={false}
        />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.1, 0.05]} color="#ffb066" intensity={on ? 3.4 : 0} distance={2.4} />

      {/* Clayettes + bouteilles */}
      {CAVE_SHELVES.map((y, row) => (
        <group key={y}>
          <mesh position={[0, y, -0.04]}>
            <boxGeometry args={[1.06, 0.018, 0.56]} />
            <meshStandardMaterial color="#8a6a3a" roughness={0.55} metalness={0.05} transparent opacity={0.85} />
          </mesh>
          {CAVE_BOTTLES.map((x, col) => (
            <Bottle
              key={`${row}-${col}`}
              position={[x, y + 0.075, -0.03]}
              color={BOTTLE_COLORS[(row + col) % BOTTLE_COLORS.length]}
              labelColor={col % 2 === 0 ? '#e9dfc4' : '#c9b28a'}
            />
          ))}
        </group>
      ))}

      {/* Verre + cadre de porte */}
      <mesh position={[0, 0, 0.345]}>
        <boxGeometry args={[1.075, 1.39, 0.022]} />
        <meshPhysicalMaterial
          color="#162335"
          roughness={0.06}
          metalness={0.2}
          transparent
          opacity={0.28}
          envMapIntensity={0.8}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={`frame-v-${side}`} position={[side * 0.557, 0, 0.36]}>
          <boxGeometry args={[0.045, 1.46, 0.055]} />
          <meshStandardMaterial color="#26272e" roughness={0.28} metalness={0.8} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`frame-h-${side}`} position={[0, side * 0.735, 0.36]}>
          <boxGeometry args={[1.15, 0.045, 0.055]} />
          <meshStandardMaterial color="#26272e" roughness={0.28} metalness={0.8} />
        </mesh>
      ))}
      <mesh position={[0.465, 0, 0.4]}>
        <boxGeometry args={[0.035, 0.44, 0.055]} />
        <meshStandardMaterial color="#b9c0cc" roughness={0.22} metalness={0.9} />
      </mesh>

      {/* Afficheur de température */}
      <RoundedBox args={[0.3, 0.095, 0.02]} radius={0.012} smoothness={3} position={[0, 0.64, 0.375]}>
        <meshStandardMaterial color="#07090c" roughness={0.35} metalness={0.5} />
      </RoundedBox>
      <mesh position={[0, 0.64, 0.387]}>
        <planeGeometry args={[0.2, 0.026]} />
        <meshBasicMaterial color="#67e8f9" toneMapped={false} />
      </mesh>

      {/* Pieds */}
      {[
        [-0.45, 0.18],
        [0.45, 0.18],
        [-0.45, -0.18],
        [0.45, -0.18],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, -0.8, z]}>
          <cylinderGeometry args={[0.035, 0.04, 0.07, 12]} />
          <meshStandardMaterial color="#0b0c10" roughness={0.6} metalness={0.4} />
        </mesh>
      ))}

      {/* Lumière d'ambiance extérieure (halo de la fiche) */}
      {on && <pointLight position={[0, 0.1, 0.7]} color="#fbbf24" intensity={1.2} distance={3} />}
    </group>
  );
}

/* ─────────────────────────────── Télévision ─────────────────────────────── */

export function TvModel({ device }) {
  const tv = useOrionStore((s) => s.tv);
  const screenTex = useMemo(() => createScreenTexture(), []);
  const glowTex = useMemo(() => createGlowTexture(), []);
  const scanRef = useRef();
  const glowRef = useRef();

  const known = tv.paired && tv.powerState !== 'unknown';
  const on = known ? tv.powerState === 'on' : Boolean(device.on);
  const ambOn = on && tv.ambilight?.power !== 'Off';
  const ambColor = useMemo(() => new THREE.Color(device.color || '#38bdf8'), [device.color]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (scanRef.current) {
      const p = (t * 0.12) % 1;
      scanRef.current.position.y = 0.22 + (0.5 - p * 1.0);
      scanRef.current.material.opacity = on ? Math.sin(p * Math.PI) * 0.16 : 0;
    }
    if (glowRef.current) {
      glowRef.current.material.opacity = ambOn ? 0.72 + Math.sin(t * 0.9) * 0.05 : on ? 0.26 : 0;
    }
  });

  return (
    <group position={[0, -0.28, 0]}>
      {/* Halo Ambilight derrière l'écran */}
      <mesh ref={glowRef} position={[0, 0.22, -0.07]}>
        <planeGeometry args={[2.5, 1.6]} />
        <meshBasicMaterial
          map={glowTex}
          color={ambColor}
          transparent
          opacity={ambOn ? 0.72 : 0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight position={[0, 0.22, -0.18]} color={ambColor} intensity={ambOn ? 4 : 0} distance={2.6} />

      {/* Dalle + écran */}
      <RoundedBox args={[1.82, 1.03, 0.045]} radius={0.012} smoothness={3} position={[0, 0.22, 0]}>
        <meshStandardMaterial color="#050608" roughness={0.24} metalness={0.65} />
      </RoundedBox>
      <mesh position={[0, 0.22, 0.026]}>
        <planeGeometry args={[1.78, 0.99]} />
        <meshBasicMaterial map={screenTex} color={on ? '#ffffff' : '#05070a'} toneMapped={false} />
      </mesh>
      <mesh ref={scanRef} position={[0, 0.22, 0.03]}>
        <planeGeometry args={[1.78, 0.018]} />
        <meshBasicMaterial
          color="#dff4ff"
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* Logo + témoin de veille */}
      <mesh position={[0, -0.258, 0.03]}>
        <planeGeometry args={[0.19, 0.012]} />
        <meshBasicMaterial color="#6b7280" toneMapped={false} />
      </mesh>
      <mesh position={[0.82, -0.258, 0.032]}>
        <circleGeometry args={[0.012, 12]} />
        <meshBasicMaterial color={on ? '#67e8f9' : '#7f1d1d'} toneMapped={false} />
      </mesh>

      {/* Pied central */}
      <mesh position={[0, -0.43, 0]}>
        <boxGeometry args={[0.1, 0.3, 0.065]} />
        <meshStandardMaterial color="#1b1d22" roughness={0.35} metalness={0.7} />
      </mesh>
      <mesh position={[0, -0.585, 0]} scale={[1, 1, 0.62]}>
        <cylinderGeometry args={[0.34, 0.37, 0.035, 48]} />
        <meshStandardMaterial color="#101216" roughness={0.28} metalness={0.75} />
      </mesh>

      {/* Grille arrière (visible quand le modèle tourne) */}
      {[-0.08, 0, 0.08].map((y) => (
        <mesh key={y} position={[0, 0.22 + y, -0.03]}>
          <boxGeometry args={[1.2, 0.014, 0.01]} />
          <meshStandardMaterial color="#1f2937" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}

      {on && <pointLight position={[0, 0.22, 0.9]} color="#bfe9ff" intensity={2.2} distance={3} />}
    </group>
  );
}

/* ───────────────────────────── Climatiseur ─────────────────────────────── */

/**
 * Midea PortaSplit : deux blocs. À droite l'unité intérieure (tour blanche,
 * bandeau textile gris avec afficheur de consigne, roulettes), à gauche le
 * groupe extérieur (caisson clair, grille circulaire, ventilateur animé).
 * Le souffle monte de la fente haute de la tour quand la clim tourne.
 */
function AirParticle() {
  return (
    <mesh>
      <sphereGeometry args={[0.022, 8, 8]} />
      <meshBasicMaterial color="#c7f0ff" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

/** Unité intérieure : caisse blanche, bandeau textile gris et afficheur. */
function IndoorUnit({ displayTex, logoTex, fabricTex, on }) {
  return (
    <group position={[0.31, 0, 0]}>
      {/* Caisse blanche, arêtes douces */}
      <RoundedBox args={[0.55, 0.74, 0.35]} radius={0.018} smoothness={3} position={[0, -0.29, 0]}>
        <meshStandardMaterial color="#f1efeb" roughness={0.42} metalness={0.03} />
      </RoundedBox>

      {/* Bandeau textile, légèrement débordant sur la caisse */}
      <RoundedBox args={[0.562, 0.54, 0.361]} radius={0.018} smoothness={3} position={[0, 0.35, 0]}>
        <meshStandardMaterial map={fabricTex} roughness={0.96} metalness={0.02} />
      </RoundedBox>

      {/* Ligne de séparation bandeau / caisse */}
      <mesh position={[0, 0.081, 0]}>
        <boxGeometry args={[0.564, 0.006, 0.363]} />
        <meshStandardMaterial color="#8e8b87" roughness={0.7} />
      </mesh>

      {/* Dessus clair */}
      <mesh position={[0, 0.621, 0]}>
        <boxGeometry args={[0.54, 0.012, 0.345]} />
        <meshStandardMaterial color="#f4f2ee" roughness={0.5} />
      </mesh>

      {/* Afficheur de consigne, s'atténue quand la clim est à l'arrêt */}
      <mesh position={[0.075, 0.39, 0.1815]}>
        <planeGeometry args={[0.2, 0.1]} />
        <meshBasicMaterial map={displayTex} transparent opacity={on ? 1 : 0.28} toneMapped={false} />
      </mesh>

      {/* Signature Midea */}
      <mesh position={[-0.155, 0.475, 0.1815]}>
        <planeGeometry args={[0.15, 0.0375]} />
        <meshBasicMaterial map={logoTex} transparent opacity={0.92} toneMapped={false} />
      </mesh>

      {/* Poignée latérale droite */}
      <RoundedBox args={[0.004, 0.09, 0.13]} radius={0.008} smoothness={2} position={[0.282, 0.42, 0.02]}>
        <meshStandardMaterial color="#a9a6a1" roughness={0.6} metalness={0.15} />
      </RoundedBox>

      {/* Roulettes */}
      {[
        [-0.21, 0.12],
        [0.21, 0.12],
        [-0.21, -0.12],
        [0.21, -0.12],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, -0.667, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.024, 0.024, 0.018, 16]} />
          <meshStandardMaterial color="#191b1f" roughness={0.6} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

/** Groupe extérieur : grille circulaire claire, pales sombres, panneau de service. */
function OutdoorUnit({ fanRef }) {
  return (
    <group position={[-0.4, 0, -0.015]}>
      <RoundedBox args={[0.74, 0.56, 0.34]} radius={0.045} smoothness={4} position={[0, -0.38, 0]}>
        <meshStandardMaterial color="#d9dbd8" roughness={0.66} metalness={0.12} />
      </RoundedBox>

      {/* Renfoncement et ventilateur */}
      <mesh position={[-0.14, -0.38, 0.172]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.205, 0.205, 0.016, 48]} />
        <meshStandardMaterial color="#1e2429" roughness={0.7} metalness={0.3} />
      </mesh>
      <group ref={fanRef} position={[-0.14, -0.38, 0.176]}>
        {[0, 1, 2, 3, 4].map((index) => {
          const angle = (index * Math.PI * 2) / 5;
          return (
            <mesh
              key={index}
              position={[Math.cos(angle) * 0.075, Math.sin(angle) * 0.075, 0]}
              rotation={[0, 0, angle + 0.35]}
            >
              <boxGeometry args={[0.17, 0.036, 0.006]} />
              <meshStandardMaterial color="#3f464d" roughness={0.55} metalness={0.3} />
            </mesh>
          );
        })}
        <mesh position={[0, 0, 0.004]}>
          <cylinderGeometry args={[0.035, 0.035, 0.014, 20]} />
          <meshStandardMaterial color="#8f979e" roughness={0.35} metalness={0.6} />
        </mesh>
      </group>

      {/* Grille : armature claire par-dessus les pales */}
      <mesh position={[-0.14, -0.38, 0.184]}>
        <ringGeometry args={[0.2, 0.21, 48]} />
        <meshStandardMaterial color="#c9ccca" roughness={0.5} metalness={0.35} />
      </mesh>
      {[0.05, 0.115, 0.185].map((r) => (
        <mesh key={r} position={[-0.14, -0.38, 0.188]}>
          <ringGeometry args={[r, r + 0.006, 48]} />
          <meshStandardMaterial color="#d3d6d3" roughness={0.45} metalness={0.4} />
        </mesh>
      ))}
      {Array.from({ length: 12 }).map((_, index) => {
        const angle = (index * Math.PI) / 6;
        return (
          <mesh key={`ray-${index}`} position={[-0.14, -0.38, 0.188]} rotation={[0, 0, angle]}>
            <boxGeometry args={[0.39, 0.007, 0.006]} />
            <meshStandardMaterial color="#d3d6d3" roughness={0.45} metalness={0.4} />
          </mesh>
        );
      })}

      {/* Panneau de service à droite */}
      <RoundedBox args={[0.2, 0.4, 0.012]} radius={0.02} smoothness={2} position={[0.24, -0.38, 0.171]}>
        <meshStandardMaterial color="#e4e5e2" roughness={0.7} metalness={0.08} />
      </RoundedBox>
      {[-0.46, -0.38, -0.3].map((y) => (
        <mesh key={y} position={[0.24, y, 0.179]}>
          <boxGeometry args={[0.13, 0.012, 0.004]} />
          <meshStandardMaterial color="#a2a7a9" roughness={0.6} />
        </mesh>
      ))}

      {/* Poignée, socle et pieds */}
      <mesh position={[0.05, -0.085, 0.07]}>
        <boxGeometry args={[0.24, 0.028, 0.05]} />
        <meshStandardMaterial color="#3f4449" roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[0, -0.652, 0]}>
        <boxGeometry args={[0.56, 0.024, 0.3]} />
        <meshStandardMaterial color="#171a1e" roughness={0.75} metalness={0.2} />
      </mesh>
      {[
        [-0.32, 0.12],
        [0.32, 0.12],
        [-0.32, -0.12],
        [0.32, -0.12],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, -0.673, z]}>
          <boxGeometry args={[0.05, 0.026, 0.05]} />
          <meshStandardMaterial color="#1b1e22" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

export function ClimModel({ device }) {
  const on = Boolean(device.on);
  const fanRef = useRef();
  const flowRef = useRef();
  const consigne = Math.round(device.targetTemp ?? 21);
  const displayTex = useMemo(() => createClimateDisplayTexture(consigne), [consigne]);
  const logoTex = useMemo(() => createMideaLogoTexture(), []);
  const fabricTex = useMemo(() => createFabricTexture(), []);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    if (fanRef.current) fanRef.current.rotation.z -= delta * (on ? 9 : 0);
    if (flowRef.current) {
      flowRef.current.children.forEach((child, index) => {
        const p = (t * 0.5 + index / 18) % 1;
        child.position.set(
          0.31 + Math.sin(index * 1.7 + t * 0.7) * 0.1,
          0.65 + p * 0.42,
          0.06 + p * 0.3
        );
        child.scale.setScalar(0.5 + p * 0.8);
        child.material.opacity = on ? 0.14 * (1 - p) : 0;
      });
    }
  });

  return (
    <group position={[0.09, -0.12, 0]}>
      <OutdoorUnit fanRef={fanRef} />
      <IndoorUnit displayTex={displayTex} logoTex={logoTex} fabricTex={fabricTex} on={on} />

      {/* Souffle animé au-dessus de l'unité intérieure */}
      <group ref={flowRef}>
        {Array.from({ length: 16 }).map((_, index) => (
          <AirParticle key={index} />
        ))}
      </group>
    </group>
  );
}

/* ──────────────────────────────── Prise ────────────────────────────────── */

export function PlugModel({ device }) {
  const on = Boolean(device.on);
  const ledRef = useRef();
  const cable = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.22, -0.17),
        new THREE.Vector3(0.16, -0.5, -0.32),
        new THREE.Vector3(0.5, -0.62, -0.18),
        new THREE.Vector3(0.62, -0.72, 0.12),
      ]),
    []
  );

  useFrame(({ clock }) => {
    if (!ledRef.current) return;
    const t = clock.elapsedTime;
    ledRef.current.emissiveIntensity = on ? 1.6 + Math.sin(t * 2.4) * 0.35 : 0.08;
  });

  return (
    <group position={[0, 0.12, 0]}>
      <RoundedBox args={[0.64, 0.64, 0.3]} radius={0.09} smoothness={5}>
        <meshStandardMaterial color="#f1f3f6" roughness={0.46} metalness={0.06} />
      </RoundedBox>
      <RoundedBox args={[0.45, 0.45, 0.025]} radius={0.05} smoothness={3} position={[0, 0, 0.155]}>
        <meshStandardMaterial color="#dfe3ea" roughness={0.55} metalness={0.05} />
      </RoundedBox>

      {/* Fiches */}
      {[-0.075, 0.075].map((x) => (
        <mesh key={x} position={[x, 0.035, 0.171]}>
          <boxGeometry args={[0.038, 0.075, 0.012]} />
          <meshStandardMaterial color="#171a20" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, -0.085, 0.171]}>
        <boxGeometry args={[0.06, 0.035, 0.012]} />
        <meshStandardMaterial color="#171a20" roughness={0.7} />
      </mesh>

      {/* Bouton + LED */}
      <mesh position={[0.16, 0.2, 0.165]}>
        <cylinderGeometry args={[0.035, 0.035, 0.018, 16]} />
        <meshStandardMaterial color="#c7ccd6" roughness={0.4} metalness={0.3} />
      </mesh>
      <mesh position={[0.16, 0.14, 0.166]}>
        <circleGeometry args={[0.016, 14]} />
        <meshStandardMaterial
          ref={ledRef}
          color="#14532d"
          emissive={on ? '#4ade80' : '#14532d'}
          emissiveIntensity={on ? 1.6 : 0.08}
          toneMapped={false}
        />
      </mesh>

      <mesh>
        <tubeGeometry args={[cable, 48, 0.024, 8, false]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.62} metalness={0.04} />
      </mesh>

      {on && <pointLight position={[0.16, 0.14, 0.25]} color="#4ade80" intensity={1.6} distance={1.4} />}
    </group>
  );
}

/* ─────────────────────────────── Alexa Echo ────────────────────────────── */

export function AlexaModel({ device }) {
  const on = Boolean(device.on);
  const ringRef = useRef();
  const ringLight = useRef();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pulse = 0.5 + Math.sin(t * 1.6) * 0.5;
    if (ringRef.current) ringRef.current.emissiveIntensity = on ? 1.2 + pulse * 1.3 : 0.06;
    if (ringLight.current) ringLight.current.intensity = on ? 1.2 + pulse * 2.6 : 0;
  });

  return (
    <group>
      <mesh position={[0, -0.04, 0]}>
        <cylinderGeometry args={[0.25, 0.285, 0.6, 48]} />
        <meshStandardMaterial color="#2f3542" roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.22, 0.25, 0.06, 48]} />
        <meshStandardMaterial color="#1b1f27" roughness={0.65} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.302, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.19, 0.012, 12, 64]} />
        <meshStandardMaterial
          ref={ringRef}
          color="#082f49"
          emissive="#38bdf8"
          emissiveIntensity={on ? 2 : 0.06}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, 0.302, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.08, 0.19, 48]} />
        <meshBasicMaterial color="#0ea5e9" transparent opacity={on ? 0.16 : 0.02} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <pointLight ref={ringLight} position={[0, 0.55, 0]} color="#38bdf8" intensity={on ? 2 : 0} distance={1.8} />
      <mesh position={[0, -0.36, 0]}>
        <cylinderGeometry args={[0.26, 0.24, 0.03, 48]} />
        <meshStandardMaterial color="#141821" roughness={0.7} metalness={0.3} />
      </mesh>
    </group>
  );
}

/* ───────────────────────────── Ampoule Hue ─────────────────────────────── */

export function BulbModel({ device }) {
  const on = Boolean(device.on);
  const color = on ? lightColor(device) : '#3f4451';
  const strength = brightness(device);
  const groupRef = useRef();

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.elapsedTime;
    groupRef.current.position.y = Math.sin(t * 1.05) * 0.025;
    groupRef.current.rotation.y = t * 0.22;
  });

  return (
    <group ref={groupRef}>
      <mesh position={[0, 0.14, 0]}>
        <sphereGeometry args={[0.33, 40, 40]} />
        <meshPhysicalMaterial
          color={color}
          emissive={color}
          emissiveIntensity={on ? 1.1 * strength : 0}
          roughness={0.08}
          metalness={0}
          transparent
          opacity={0.52}
          envMapIntensity={0.7}
        />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <sphereGeometry args={[0.13, 24, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={on ? 2.2 * strength : 0} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.2, 0]}>
        <cylinderGeometry args={[0.12, 0.14, 0.22, 24]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.32} metalness={0.85} />
      </mesh>
      <mesh position={[0, -0.32, 0]}>
        <cylinderGeometry args={[0.13, 0.1, 0.05, 24]} />
        <meshStandardMaterial color="#4b5563" roughness={0.4} metalness={0.8} />
      </mesh>
      {on && <pointLight position={[0, 0.14, 0]} color={color} intensity={3 * strength} distance={3.2} />}
    </group>
  );
}

/* ──────────────────────────── Barre Hue Play ───────────────────────────── */

export function LightBarModel({ device }) {
  const on = Boolean(device.on);
  const color = on ? lightColor(device) : '#3f4451';
  const strength = brightness(device);
  const groupRef = useRef();

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    groupRef.current.position.y = Math.sin(clock.elapsedTime * 0.9) * 0.018;
  });

  return (
    <group ref={groupRef} position={[0, 0.12, 0]}>
      <RoundedBox args={[0.86, 0.2, 0.17]} radius={0.09} smoothness={5}>
        <meshStandardMaterial color="#1b1d23" roughness={0.4} metalness={0.55} />
      </RoundedBox>
      <RoundedBox args={[0.72, 0.11, 0.02]} radius={0.04} smoothness={3} position={[0, 0, 0.092]}>
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={on ? 1.8 * strength : 0}
          toneMapped={false}
        />
      </RoundedBox>
      <mesh position={[0, -0.22, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 0.24, 12]} />
        <meshStandardMaterial color="#2b3039" roughness={0.4} metalness={0.7} />
      </mesh>
      <mesh position={[0, -0.35, 0]} scale={[1, 1, 0.6]}>
        <cylinderGeometry args={[0.26, 0.28, 0.03, 36]} />
        <meshStandardMaterial color="#111318" roughness={0.42} metalness={0.6} />
      </mesh>
      {on && <pointLight position={[0, 0, 0.35]} color={color} intensity={2.4 * strength} distance={2.6} />}
    </group>
  );
}

/* ──────────────────────────────── Ruban LED ────────────────────────────── */

export function StripModel({ device }) {
  const on = Boolean(device.on);
  const color = on ? lightColor(device) : '#3f4451';
  const strength = brightness(device);
  const glowRef = useRef();
  const groupRef = useRef();

  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.95, -0.05, 0),
        new THREE.Vector3(-0.52, 0.2, 0.05),
        new THREE.Vector3(-0.1, -0.16, -0.03),
        new THREE.Vector3(0.34, 0.19, 0.04),
        new THREE.Vector3(0.95, -0.04, 0),
      ]),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (glowRef.current) {
      glowRef.current.emissiveIntensity = on ? (1.5 + Math.sin(t * 2.2) * 0.35) * strength : 0;
    }
    if (groupRef.current) groupRef.current.rotation.y = Math.sin(t * 0.35) * 0.18;
  });

  return (
    <group ref={groupRef} rotation={[0, 0, device.orientation === 'vertical' ? Math.PI / 2 : 0]}>
      <mesh>
        <tubeGeometry args={[curve, 64, 0.05, 12, false]} />
        <meshStandardMaterial color="#1a1c22" roughness={0.55} metalness={0.2} />
      </mesh>
      <mesh>
        <tubeGeometry args={[curve, 64, 0.032, 12, false]} />
        <meshStandardMaterial
          ref={glowRef}
          color={color}
          emissive={color}
          emissiveIntensity={on ? 1.6 * strength : 0}
          toneMapped={false}
        />
      </mesh>
      {on && <pointLight position={[0, 0, 0.35]} color={color} intensity={2 * strength} distance={3} />}
    </group>
  );
}

/* ───────────────────────── Tête thermostatique ─────────────────────────── */

export function TrvModel({ device }) {
  const on = Boolean(device.on);
  return (
    <group>
      <mesh position={[0, -0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 0.9, 24]} />
        <meshStandardMaterial color="#c7ccd6" roughness={0.32} metalness={0.8} />
      </mesh>
      <mesh position={[0, -0.14, 0]}>
        <cylinderGeometry args={[0.23, 0.25, 0.34, 40]} />
        <meshStandardMaterial color="#e5e7eb" roughness={0.5} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.19, 0.22, 0.04, 40]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.35} metalness={0.65} />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.18, 0.2, 0.2, 40]} />
        <meshStandardMaterial color="#f3f4f6" roughness={0.48} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.14, 0.17, 0.05, 40]} />
        <meshStandardMaterial color="#d1d5db" roughness={0.4} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.17, 0.185]}>
        <planeGeometry args={[0.16, 0.09]} />
        <meshStandardMaterial color="#0b1017" emissive="#67e8f9" emissiveIntensity={on ? 1 : 0.25} toneMapped={false} />
      </mesh>
      {on && <pointLight position={[0, 0.17, 0.3]} color="#67e8f9" intensity={0.6} distance={1.2} />}
    </group>
  );
}

/* ─────────────────────────────── Générique ─────────────────────────────── */

export function GenericModel({ device, profile }) {
  const accent = device?.color || profile?.accent || '#9d85ff';
  return (
    <group>
      <RoundedBox args={[0.9, 0.9, 0.5]} radius={0.12} smoothness={5}>
        <meshStandardMaterial color="#202231" roughness={0.45} metalness={0.25} />
      </RoundedBox>
      <mesh position={[0, 0, 0.26]}>
        <circleGeometry args={[0.16, 32]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.8} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0, 0.5]} color={accent} intensity={1.4} distance={2} />
    </group>
  );
}

const MODEL_COMPONENTS = {
  tv: TvModel,
  'wine-cellar': WineCellarModel,
  clim: ClimModel,
  plug: PlugModel,
  alexa: AlexaModel,
  bulb: BulbModel,
  'light-bar': LightBarModel,
  strip: StripModel,
  trv: TrvModel,
  generic: GenericModel,
};

/**
 * Choisit et rend le modèle 3D correspondant au profil de l'appareil.
 * @param {{device: Object, profile: Object}} props
 */
export function DeviceModel({ device, profile }) {
  const Component = MODEL_COMPONENTS[profile?.kind] ?? GenericModel;
  return <Component device={device} profile={profile} />;
}
