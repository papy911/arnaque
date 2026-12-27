import { Canvas, useFrame } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { DEFAULT_GUARDIAN, type GuardianConfig } from '../config/guardian';
import type { SphereSizeOption, SphereStyleOption } from '../config/themes';
import { FR_STRINGS } from '../i18n/fr';
import type { SphereState } from '../types/vigie';

interface VigieSphereProps {
  state: SphereState;
  audioLevelRef: MutableRefObject<number>;
  audioBarsRef: MutableRefObject<number[]>;
  reducedMotion: boolean;
  sphereStyle?: SphereStyleOption;
  sphereSize?: SphereSizeOption;
  guardian?: GuardianConfig;
  /** Compact preview mode (used in Burger Menu -> Mon gardien) */
  previewOnly?: boolean;
  onTapSphere?: () => void;
}

const STATE_HEX: Record<SphereState, string> = {
  idle: '#1D4ED8',
  listening: '#1D4ED8',
  thinking: '#7C3AED',
  speaking: '#1D4ED8',
  safe: '#15803D',
  caution: '#C2410C',
  danger: '#B91C1C',
};

function hasWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('webgl2'))
    );
  } catch {
    return false;
  }
}

interface RobotSceneProps {
  state: SphereState;
  guardian: GuardianConfig;
  audioLevelRef: MutableRefObject<number>;
  reducedMotion: boolean;
  lowEnd: boolean;
  tabHidden: boolean;
  gesture: 'none' | 'laugh' | 'wave';
  pointerRef: MutableRefObject<{ x: number; y: number }>;
  dragRotRef: MutableRefObject<{ x: number; y: number }>;
}

function GuardianRobotScene({
  state,
  guardian,
  audioLevelRef,
  reducedMotion,
  lowEnd,
  tabHidden,
  gesture,
  pointerRef,
  dragRotRef,
}: RobotSceneProps) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Mesh>(null);
  const rightBrowRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const leftHandRef = useRef<THREE.Group>(null);
  const rightHandRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const scanBeamRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const blinkTimer = useRef(2.4);
  const blinkPhase = useRef(0);

  const accentHex =
    state === 'safe' || state === 'caution' || state === 'danger' || state === 'thinking'
      ? STATE_HEX[state]
      : guardian.accentColor || STATE_HEX.idle;

  const accentColor = useMemo(() => new THREE.Color(accentHex), [accentHex]);
  const bodyColor = useMemo(() => new THREE.Color(guardian.bodyColor || '#E2E8F0'), [guardian.bodyColor]);

  const particlePositions = useMemo(() => {
    const count = lowEnd ? 18 : 34;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 1.15 + (i % 5) * 0.14;
      arr[i * 3] = Math.cos(angle) * radius;
      arr[i * 3 + 1] = ((i % 7) - 3) * 0.25;
      arr[i * 3 + 2] = Math.sin(angle) * radius * 0.7;
    }
    return arr;
  }, [lowEnd]);

  const intensityMul =
    reducedMotion
      ? 0.08
      : guardian.animIntensity === 'low'
        ? 0.5
        : guardian.animIntensity === 'high'
          ? 1.4
          : 1.0;

  useFrame((clockState, delta) => {
    if (tabHidden) return;
    const dt = Math.min(delta, 0.05);
    const t = clockState.clock.getElapsedTime();
    const audioLv = Math.max(0, Math.min(1, audioLevelRef.current));

    // Blink cycle
    blinkTimer.current -= dt;
    if (blinkTimer.current <= 0) {
      blinkPhase.current = 0.18;
      blinkTimer.current = 2.6 + Math.random() * 2.2;
    }
    if (blinkPhase.current > 0) {
      blinkPhase.current = Math.max(0, blinkPhase.current - dt);
    }
    const isBlinking = blinkPhase.current > 0 && state !== 'listening';

    if (rootRef.current) {
      // Hover & breathing
      const breathe = Math.sin(t * 2.1) * 0.06 * intensityMul;
      const laughBounce = gesture === 'laugh' ? Math.abs(Math.sin(t * 18)) * 0.12 : 0;
      rootRef.current.position.y = breathe + laughBounce;

      // Lean forward slightly while listening
      const targetRotX =
        dragRotRef.current.x + (state === 'listening' ? 0.16 : 0) + pointerRef.current.y * 0.18;
      const targetRotY =
        dragRotRef.current.y +
        (gesture === 'laugh' ? Math.sin(t * 14) * 0.08 : 0) +
        pointerRef.current.x * 0.28;
      rootRef.current.rotation.x += (targetRotX - rootRef.current.rotation.x) * 0.1;
      rootRef.current.rotation.y += (targetRotY - rootRef.current.rotation.y) * 0.1;

      const targetScale =
        1 +
        (state === 'listening' ? audioLv * 0.08 : state === 'speaking' ? audioLv * 0.04 : 0) +
        (gesture === 'laugh' ? 0.05 : 0);
      rootRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);
    }

    // Gaze / Eye tracking
    const scanX = state === 'thinking' ? Math.sin(t * 3.8) * 0.09 : pointerRef.current.x * 0.06;
    const eyeYBase = 0.08;
    const eyeYOffset = state === 'listening' ? 0.02 : pointerRef.current.y * 0.04;
    const eyeScaleY = isBlinking
      ? 0.12
      : gesture === 'laugh'
        ? 0.45
        : state === 'listening'
          ? 1.25
          : state === 'danger'
            ? 0.88
            : guardian.eyeShape === 'visor'
              ? 0.55
              : 1.0;

    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.position.set(-0.24 + scanX, eyeYBase + eyeYOffset, 0.72);
      rightEyeRef.current.position.set(0.24 + scanX, eyeYBase + eyeYOffset, 0.72);
      leftEyeRef.current.scale.y += (eyeScaleY - leftEyeRef.current.scale.y) * 0.3;
      rightEyeRef.current.scale.y += (eyeScaleY - rightEyeRef.current.scale.y) * 0.3;
    }

    // Eyebrows (worried on caution, serious on danger)
    if (leftBrowRef.current && rightBrowRef.current) {
      const showBrows = state === 'caution' || state === 'danger';
      leftBrowRef.current.visible = showBrows;
      rightBrowRef.current.visible = showBrows;
      if (state === 'caution') {
        leftBrowRef.current.rotation.z = 0.35;
        rightBrowRef.current.rotation.z = -0.35;
      } else if (state === 'danger') {
        leftBrowRef.current.rotation.z = -0.32;
        rightBrowRef.current.rotation.z = 0.32;
      }
    }

    // Mouth opens smoothly with real audio level when speaking
    if (mouthRef.current) {
      const speakOpen = state === 'speaking' ? 0.25 + audioLv * 1.45 : 0;
      const targetMouthY =
        gesture === 'laugh'
          ? 0.9
          : state === 'speaking'
            ? Math.max(0.35, speakOpen)
            : state === 'listening'
              ? 0.45
              : state === 'safe'
                ? 0.42
                : guardian.mouthShape === 'line'
                  ? 0.2
                  : 0.34;
      const targetMouthX =
        state === 'danger' ? 0.72 : state === 'caution' ? 0.65 : gesture === 'laugh' ? 1.15 : 0.9;
      mouthRef.current.scale.y += (targetMouthY - mouthRef.current.scale.y) * 0.28;
      mouthRef.current.scale.x += (targetMouthX - mouthRef.current.scale.x) * 0.2;
    }

    // Floating hands: wave on double tap, "stop" gesture on danger
    if (leftHandRef.current && rightHandRef.current) {
      if (gesture === 'wave') {
        rightHandRef.current.position.set(1.02, 0.38 + Math.sin(t * 14) * 0.12, 0.28);
        rightHandRef.current.rotation.z = Math.sin(t * 16) * 0.45;
        leftHandRef.current.position.set(-0.98, -0.35 + Math.sin(t * 2) * 0.05, 0.18);
      } else if (state === 'danger') {
        // Both hands forward in a calm "stop" gesture
        leftHandRef.current.position.set(-0.78, -0.05, 0.72);
        rightHandRef.current.position.set(0.78, -0.05, 0.72);
        rightHandRef.current.rotation.z = 0;
      } else {
        leftHandRef.current.position.set(-0.98, -0.32 + Math.sin(t * 2.2) * 0.06 * intensityMul, 0.18);
        rightHandRef.current.position.set(0.98, -0.32 + Math.cos(t * 2.2) * 0.06 * intensityMul, 0.18);
        rightHandRef.current.rotation.z = 0;
      }
    }

    // Energy halo ring rotates faster while thinking
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * (state === 'thinking' ? 2.4 : 0.55) * intensityMul;
      ringRef.current.rotation.x = Math.PI / 2.25 + Math.sin(t * 1.1) * 0.08 * intensityMul;
    }

    // Scanning beam visible only while thinking
    if (scanBeamRef.current) {
      scanBeamRef.current.visible = state === 'thinking';
      if (state === 'thinking') {
        scanBeamRef.current.position.y = Math.sin(t * 4.5) * 0.26;
      }
    }

    if (particlesRef.current) {
      particlesRef.current.rotation.y += dt * (state === 'thinking' ? 1.1 : 0.25) * intensityMul;
    }
  });

  const isRobot = guardian.appearance === 'robot';
  const isFaceSphere = guardian.appearance === 'face_sphere';
  const isShield = guardian.appearance === 'living_shield';
  const showFace = guardian.appearance !== 'simple_sphere';
  const showHands = isRobot || isShield;

  return (
    <group ref={rootRef}>
      <ambientLight intensity={0.85} />
      <directionalLight position={[2.2, 3.0, 3.5]} intensity={1.1} />
      <pointLight position={[-2.0, -1.0, 2.0]} intensity={0.45} color={accentHex} />

      {/* Head / Body Shape */}
      <group ref={headRef}>
        {isShield ? (
          <mesh scale={[1.05, 1.18, 0.65]}>
            <cylinderGeometry args={[0.78, 0.42, 1.25, 6]} />
            <meshStandardMaterial color={bodyColor} roughness={0.32} metalness={0.18} />
          </mesh>
        ) : (
          <mesh scale={isRobot ? [1.06, 0.96, 0.94] : [1, 1, 1]}>
            <sphereGeometry args={[0.78, lowEnd ? 24 : 36, lowEnd ? 24 : 36]} />
            <meshStandardMaterial
              color={isFaceSphere || !showFace ? accentColor : bodyColor}
              roughness={0.28}
              metalness={0.15}
            />
          </mesh>
        )}

        {/* Screen Visor */}
        {showFace && (
          <mesh position={[0, 0.02, 0.56]} scale={[1.15, 0.72, 0.42]}>
            <sphereGeometry args={[0.48, 24, 24]} />
            <meshStandardMaterial color="#0F172A" roughness={0.18} metalness={0.35} />
          </mesh>
        )}

        {/* Eyes */}
        {showFace && (
          <>
            <mesh ref={leftEyeRef} position={[-0.24, 0.08, 0.72]}>
              <sphereGeometry args={[guardian.eyeShape === 'happy' ? 0.095 : 0.105, 18, 18]} />
              <meshBasicMaterial color={state === 'danger' ? '#FCA5A5' : '#93C5FD'} />
            </mesh>
            <mesh ref={rightEyeRef} position={[0.24, 0.08, 0.72]}>
              <sphereGeometry args={[guardian.eyeShape === 'happy' ? 0.095 : 0.105, 18, 18]} />
              <meshBasicMaterial color={state === 'danger' ? '#FCA5A5' : '#93C5FD'} />
            </mesh>

            {/* Eyebrows for Caution / Danger */}
            <mesh ref={leftBrowRef} position={[-0.24, 0.25, 0.73]} visible={false}>
              <boxGeometry args={[0.2, 0.04, 0.04]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
            <mesh ref={rightBrowRef} position={[0.24, 0.25, 0.73]} visible={false}>
              <boxGeometry args={[0.2, 0.04, 0.04]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>

            {/* Mouth */}
            <mesh ref={mouthRef} position={[0, -0.15, 0.73]}>
              <boxGeometry
                args={[
                  guardian.mouthShape === 'dot' ? 0.12 : 0.26,
                  guardian.mouthShape === 'line' ? 0.045 : 0.08,
                  0.04,
                ]}
              />
              <meshBasicMaterial color={state === 'danger' ? '#FCA5A5' : '#FFFFFF'} />
            </mesh>

            {/* Scanning Beam during Thinking */}
            <mesh ref={scanBeamRef} position={[0, 0, 0.76]} visible={false}>
              <boxGeometry args={[0.88, 0.04, 0.02]} />
              <meshBasicMaterial color="#C4B5FD" transparent opacity={0.85} />
            </mesh>
          </>
        )}

        {/* Accessories */}
        {guardian.accessory === 'antenna' && (
          <group position={[0, 0.78, 0]}>
            <mesh position={[0, 0.14, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.28, 12]} />
              <meshStandardMaterial color={accentColor} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
              <sphereGeometry args={[0.085, 16, 16]} />
              <meshBasicMaterial color={accentHex} />
            </mesh>
          </group>
        )}

        {guardian.accessory === 'cap' && (
          <group position={[0, 0.56, 0.06]}>
            <mesh scale={[1.05, 0.5, 1.05]}>
              <sphereGeometry args={[0.62, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color={accentColor} />
            </mesh>
            <mesh position={[0, -0.02, 0.55]} rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.78, 0.06, 0.42]} />
              <meshStandardMaterial color={accentColor} />
            </mesh>
          </group>
        )}

        {guardian.accessory === 'headphones' && (
          <group>
            <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.05, 0]}>
              <torusGeometry args={[0.82, 0.06, 12, 28, Math.PI]} />
              <meshStandardMaterial color={accentColor} />
            </mesh>
            <mesh position={[-0.82, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.18, 0.18, 0.14, 16]} />
              <meshStandardMaterial color={accentColor} />
            </mesh>
            <mesh position={[0.82, 0.05, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.18, 0.18, 0.14, 16]} />
              <meshStandardMaterial color={accentColor} />
            </mesh>
          </group>
        )}
      </group>

      {/* Danger Red Shield (calm, protective) */}
      {state === 'danger' && (
        <mesh position={[0, -0.1, 0.88]}>
          <ringGeometry args={[0.88, 1.02, 6]} />
          <meshBasicMaterial color="#DC2626" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Floating Hands */}
      {showHands && (
        <>
          <group ref={leftHandRef} position={[-0.98, -0.32, 0.18]}>
            <mesh>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial color={accentColor} roughness={0.3} />
            </mesh>
          </group>
          <group ref={rightHandRef} position={[0.98, -0.32, 0.18]}>
            <mesh>
              <sphereGeometry args={[0.16, 16, 16]} />
              <meshStandardMaterial color={accentColor} roughness={0.3} />
            </mesh>
          </group>
        </>
      )}

      {/* Energy Halo Ring */}
      <mesh ref={ringRef} rotation={[Math.PI / 2.25, 0, 0]}>
        <torusGeometry args={[1.08, 0.032, 12, lowEnd ? 36 : 56]} />
        <meshBasicMaterial color={accentHex} transparent opacity={0.65} />
      </mesh>

      {/* Particles */}
      <points ref={particlesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particlePositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial size={0.055} color={accentHex} transparent opacity={0.75} />
      </points>
    </group>
  );
}

/**
 * Version 2D légère et expressive si WebGL est absent ou si l'utilisateur choisit "2D simple".
 */
function Guardian2DFallback({
  state,
  guardian,
  scale,
  gesture,
  sizeClass,
}: {
  state: SphereState;
  guardian: GuardianConfig;
  scale: number;
  gesture: 'none' | 'laugh' | 'wave';
  sizeClass: string;
}) {
  const accent =
    state === 'safe' || state === 'caution' || state === 'danger' || state === 'thinking'
      ? STATE_HEX[state]
      : guardian.accentColor || STATE_HEX.idle;
  const showFace = guardian.appearance !== 'simple_sphere';

  return (
    <div
      className={`flex items-center justify-center transition-transform duration-150 ${sizeClass}`}
      style={{ transform: `scale(${scale})` }}
    >
      <svg viewBox="0 0 180 180" className="h-full w-full max-h-[220px] max-w-[220px]" aria-hidden="true">
        {/* Anneau d'énergie */}
        <ellipse cx="90" cy="96" rx="74" ry="20" fill="none" stroke={accent} strokeWidth="4" opacity="0.55" />

        {/* Antenne */}
        {guardian.accessory === 'antenna' && (
          <g>
            <line x1="90" y1="34" x2="90" y2="16" stroke={accent} strokeWidth="5" strokeLinecap="round" />
            <circle cx="90" cy="14" r="7" fill={accent} />
          </g>
        )}

        {/* Casque */}
        {guardian.accessory === 'headphones' && (
          <g>
            <path d="M 38 88 A 52 52 0 0 1 142 88" fill="none" stroke={accent} strokeWidth="8" />
            <rect x="28" y="76" width="14" height="28" rx="6" fill={accent} />
            <rect x="138" y="76" width="14" height="28" rx="6" fill={accent} />
          </g>
        )}

        {/* Tête */}
        {guardian.appearance === 'living_shield' ? (
          <path d="M90 28 L142 46 L136 106 Q90 148 90 148 Q90 148 44 106 L38 46 Z" fill={guardian.bodyColor} stroke={accent} strokeWidth="5" />
        ) : (
          <circle
            cx="90"
            cy="90"
            r="52"
            fill={guardian.appearance === 'robot' ? guardian.bodyColor : accent}
            stroke={accent}
            strokeWidth="4"
          />
        )}

        {/* Casquette */}
        {guardian.accessory === 'cap' && (
          <path d="M44 68 Q90 30 136 68 Z" fill={accent} />
        )}

        {/* Visage sur écran */}
        {showFace && (
          <g>
            <rect x="52" y="68" width="76" height="44" rx="18" fill="#0F172A" />
            <circle cx="72" cy="87" r={gesture === 'laugh' ? 5 : 7} fill={state === 'danger' ? '#FCA5A5' : '#93C5FD'} />
            <circle cx="108" cy="87" r={gesture === 'laugh' ? 5 : 7} fill={state === 'danger' ? '#FCA5A5' : '#93C5FD'} />
            {state === 'caution' && (
              <>
                <line x1="63" y1="76" x2="80" y2="72" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                <line x1="117" y1="76" x2="100" y2="72" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
              </>
            )}
            {state === 'danger' && (
              <>
                <line x1="63" y1="73" x2="80" y2="78" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                <line x1="117" y1="73" x2="100" y2="78" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
              </>
            )}
            <rect
              x={guardian.mouthShape === 'dot' ? 84 : 76}
              y={state === 'speaking' ? 96 : 99}
              width={guardian.mouthShape === 'dot' ? 12 : 28}
              height={state === 'speaking' ? 9 : 4}
              rx="3"
              fill={state === 'danger' ? '#FCA5A5' : '#FFFFFF'}
            />
          </g>
        )}

        {/* Mains flottantes */}
        {guardian.appearance === 'robot' && (
          <>
            <circle cx="24" cy={state === 'danger' ? 86 : 112} r="10" fill={accent} />
            <circle cx="156" cy={gesture === 'wave' ? 62 : state === 'danger' ? 86 : 112} r="10" fill={accent} />
          </>
        )}
      </svg>
    </div>
  );
}

export function VigieSphere({
  state,
  audioLevelRef,
  audioBarsRef,
  reducedMotion,
  sphereStyle = '3d',
  sphereSize = 'normal',
  guardian = DEFAULT_GUARDIAN,
  previewOnly = false,
  onTapSphere,
}: VigieSphereProps) {
  const [webglOk, setWebglOk] = useState(true);
  const [tabHidden, setTabHidden] = useState(false);
  const [gesture, setGesture] = useState<'none' | 'laugh' | 'wave'>('none');
  const [thinkingStepIdx, setThinkingStepIdx] = useState(0);
  const [uiBars, setUiBars] = useState<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  const [fallbackScale, setFallbackScale] = useState(1);

  const pointerRef = useRef({ x: 0, y: 0 });
  const dragRotRef = useRef({ x: 0, y: 0 });
  const dragInfo = useRef({ active: false, lastX: 0, lastY: 0, moved: false });
  const lastTapRef = useRef(0);
  const longPressTimerRef = useRef<number | null>(null);
  const gestureTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setWebglOk(hasWebGLSupport());
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (state !== 'thinking') {
      setThinkingStepIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setThinkingStepIdx((i) => (i + 1) % FR_STRINGS.thinkingSteps.length);
    }, 1500);
    return () => window.clearInterval(id);
  }, [state]);

  useEffect(() => {
    if (tabHidden) return;
    const use3D = webglOk && sphereStyle === '3d';
    if (state !== 'listening' && state !== 'speaking' && use3D) return;
    let raf = 0;
    let frame = 0;
    const update = () => {
      frame++;
      if (frame % 2 === 0) {
        if (state === 'listening') {
          setUiBars([...audioBarsRef.current]);
        } else if (state === 'speaking') {
          const lv = audioLevelRef.current;
          setUiBars(
            [0.2, 0.45, 0.8, 1.0, 0.75, 0.5, 0.25].map((w) =>
              Math.max(0.12, Math.min(1, lv * w))
            )
          );
        }
        if (!use3D) {
          setFallbackScale(1 + audioLevelRef.current * 0.12);
        }
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, [state, webglOk, sphereStyle, tabHidden, audioBarsRef, audioLevelRef]);

  const lowEnd =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;

  const triggerGesture = (g: 'laugh' | 'wave') => {
    setGesture(g);
    if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = window.setTimeout(() => setGesture('none'), 1400);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (previewOnly) return;
    dragInfo.current = { active: true, lastX: e.clientX, lastY: e.clientY, moved: false };
    // Appui long (550 ms) : ouvre le micro
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      if (dragInfo.current.active && !dragInfo.current.moved) {
        dragInfo.current.moved = true;
        onTapSphere?.();
      }
    }, 550);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      pointerRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerRef.current.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }
    if (!dragInfo.current.active) return;
    const dx = e.clientX - dragInfo.current.lastX;
    const dy = e.clientY - dragInfo.current.lastY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragInfo.current.moved = true;
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    }
    dragRotRef.current.y += dx * 0.012;
    dragRotRef.current.x = Math.max(-0.7, Math.min(0.7, dragRotRef.current.x + dy * 0.012));
    dragInfo.current.lastX = e.clientX;
    dragInfo.current.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    if (!previewOnly && dragInfo.current.active && !dragInfo.current.moved) {
      const now = Date.now();
      if (now - lastTapRef.current < 320) {
        // Double toucher : le gardien salue !
        triggerGesture('wave');
        lastTapRef.current = 0;
      } else {
        // Toucher simple : il rit !
        triggerGesture('laugh');
        lastTapRef.current = now;
      }
    }
    dragInfo.current.active = false;
  };

  const use3D = webglOk && sphereStyle === '3d';
  const sizeClass = previewOnly
    ? 'h-40 w-40'
    : sphereSize === 'compact'
      ? 'h-[22dvh] min-h-[145px] max-h-[190px] w-full max-w-[240px]'
      : sphereSize === 'large'
        ? 'h-[36dvh] min-h-[210px] max-h-[300px] w-full max-w-[320px]'
        : 'h-[28dvh] min-h-[175px] max-h-[250px] w-full max-w-[280px]';

  const barColor = STATE_HEX[state];

  return (
    <div className="flex w-full flex-col items-center select-none">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex items-center justify-center touch-none ${
          previewOnly ? '' : 'cursor-grab active:cursor-grabbing'
        } ${sizeClass}`}
        aria-label={guardian.name}
      >
        {use3D ? (
          <Canvas
            dpr={lowEnd ? [1, 1.25] : [1, 1.75]}
            camera={{ position: [0, 0, 3.25], fov: 44 }}
            gl={{ antialias: !lowEnd, alpha: true, powerPreference: 'low-power' }}
          >
            <GuardianRobotScene
              state={state}
              guardian={guardian}
              audioLevelRef={audioLevelRef}
              reducedMotion={reducedMotion}
              lowEnd={lowEnd}
              tabHidden={tabHidden}
              gesture={gesture}
              pointerRef={pointerRef}
              dragRotRef={dragRotRef}
            />
          </Canvas>
        ) : (
          <Guardian2DFallback
            state={state}
            guardian={guardian}
            scale={fallbackScale}
            gesture={gesture}
            sizeClass={sizeClass}
          />
        )}
      </div>

      {/* Barres sonores en direct */}
      {!previewOnly && (state === 'listening' || state === 'speaking') && (
        <div
          className="mt-1 flex h-8 items-center justify-center gap-1.5"
          aria-label="Activité sonore"
        >
          {uiBars.map((val, idx) => (
            <span
              key={idx}
              className="w-1.5 rounded-full transition-all duration-75"
              style={{
                height: `${Math.round(8 + val * 24)}px`,
                backgroundColor: barColor,
              }}
            />
          ))}
        </div>
      )}

      {!previewOnly && state === 'thinking' && (
        <p aria-live="polite" className="vigie-meta mt-1 font-semibold" style={{ color: 'var(--v-primary)' }}>
          {FR_STRINGS.thinkingSteps[thinkingStepIdx]}
        </p>
      )}
    </div>
  );
}
