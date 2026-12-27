import { Canvas, useFrame } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { SphereSizeOption, SphereStyleOption } from '../config/themes';
import { FR_STRINGS } from '../i18n/fr';
import type { SphereState } from '../types/vigie';

interface VigieSphereProps {
  state: SphereState;
  /** Live 0..1 audio level (mic when listening, TTS rhythm+onboundary when speaking) */
  audioLevelRef: MutableRefObject<number>;
  /** Live 7-band equalizer levels when listening */
  audioBarsRef: MutableRefObject<number[]>;
  reducedMotion: boolean;
  sphereStyle?: SphereStyleOption;
  sphereSize?: SphereSizeOption;
  onTapSphere?: () => void;
}

const STATE_COLORS: Record<SphereState, string> = {
  idle: '#2563eb', // Bleu vif
  listening: '#2563eb', // Bleu vif
  thinking: '#7c3aed', // Violet doux
  speaking: '#2563eb', // Bleu vif
  safe: '#16a34a', // Vert
  caution: '#ea580c', // Orange
  danger: '#dc2626', // Rouge
};

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAmp;
  uniform float uFreq;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisp;

  // Smooth organic 3D wave deformation
  float organicWave(vec3 p) {
    float w1 = sin(p.x * uFreq + uTime * 1.7) * cos(p.y * uFreq - uTime * 1.3);
    float w2 = sin(p.z * (uFreq * 1.15) + uTime * 1.5) * cos(p.x * 1.4 + uTime * 0.9);
    return (w1 + w2) * 0.5;
  }

  void main() {
    vNormal = normalize(normalMatrix * normal);
    float breathe = sin(uTime * 1.6) * 0.025;
    float disp = organicWave(position) * uAmp + breathe;
    vDisp = disp;
    vec3 displaced = position + normal * disp;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLightColor;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisp;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    vec3 L = normalize(vec3(0.55, 0.75, 0.9));

    float diff = max(dot(N, L), 0.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

    vec3 shaded = mix(uColor * 0.68, uLightColor, diff * 0.58 + 0.2 + vDisp * 1.1);
    vec3 finalCol = mix(shaded, vec3(1.0), fresnel * 0.42);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

interface SceneProps {
  state: SphereState;
  audioLevelRef: MutableRefObject<number>;
  reducedMotion: boolean;
  lowEnd: boolean;
  bounceTrigger: number;
  dragRotation: MutableRefObject<{ x: number; y: number }>;
}

function SphereScene({
  state,
  audioLevelRef,
  reducedMotion,
  lowEnd,
  bounceTrigger,
  dragRotation,
}: SceneProps) {
  const rootGroup = useRef<THREE.Group>(null);
  const wave1Ref = useRef<THREE.Mesh>(null);
  const wave2Ref = useRef<THREE.Mesh>(null);
  const dangerWaveRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);

  const targetColor = useMemo(() => new THREE.Color(STATE_COLORS[state]), [state]);
  const targetLight = useMemo(
    () => new THREE.Color(STATE_COLORS[state]).lerp(new THREE.Color('#ffffff'), 0.36),
    [state]
  );

  const currentColor = useRef(new THREE.Color(STATE_COLORS.idle));
  const currentLight = useRef(new THREE.Color('#6da0f7'));

  // Elastic bounce spring state
  const bounceScale = useRef(0);
  const bounceVelocity = useRef(0);
  const prevBounceTrigger = useRef(bounceTrigger);

  // Danger shake timer
  const dangerShakeTimer = useRef(0);
  const prevState = useRef<SphereState>(state);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAmp: { value: 0.04 },
      uFreq: { value: 2.0 },
      uColor: { value: new THREE.Color(STATE_COLORS.idle) },
      uLightColor: { value: new THREE.Color('#6da0f7') },
    }),
    []
  );

  const particleCount = lowEnd ? 36 : 72;
  const particlePositions = useMemo(() => {
    const arr = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1.38 + Math.random() * 0.45;
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    return arr;
  }, [particleCount]);

  useFrame((clockState, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clockState.clock.elapsedTime;
    const motionFactor = reducedMotion ? 0.15 : 1;
    const level = audioLevelRef.current;

    if (bounceTrigger !== prevBounceTrigger.current) {
      prevBounceTrigger.current = bounceTrigger;
      bounceVelocity.current = 2.6;
    }

    if (state !== prevState.current) {
      if (state === 'danger') {
        dangerShakeTimer.current = 0.75;
      }
      prevState.current = state;
    }

    // Spring physics for touch bounce
    if (!reducedMotion) {
      const force = -140 * bounceScale.current - 13 * bounceVelocity.current;
      bounceVelocity.current += force * dt;
      bounceScale.current += bounceVelocity.current * dt;
    } else {
      bounceScale.current = 0;
    }

    // Smooth color transitions
    currentColor.current.lerp(targetColor, Math.min(1, dt * 4.5));
    currentLight.current.lerp(targetLight, Math.min(1, dt * 4.5));
    uniforms.uColor.value.copy(currentColor.current);
    uniforms.uLightColor.value.copy(currentLight.current);
    uniforms.uTime.value += dt * motionFactor;

    let desiredAmp = 0.035;
    let desiredFreq = 1.8;
    let targetScale = 1.0;

    if (state === 'listening') {
      desiredAmp = 0.05 + level * 0.24;
      desiredFreq = 2.5 + level * 1.2;
      targetScale = 1.0 + level * 0.18;
    } else if (state === 'speaking') {
      desiredAmp = 0.05 + level * 0.17;
      desiredFreq = 2.3;
      targetScale = 1.0 + level * 0.12;
    } else if (state === 'thinking') {
      desiredAmp = 0.09;
      desiredFreq = 2.9;
      targetScale = 0.98 + Math.sin(t * 3.5) * 0.03;
    } else if (state === 'danger') {
      desiredAmp = 0.12;
      desiredFreq = 3.2;
    }

    uniforms.uAmp.value = THREE.MathUtils.lerp(uniforms.uAmp.value, desiredAmp, 0.2);
    uniforms.uFreq.value = THREE.MathUtils.lerp(uniforms.uFreq.value, desiredFreq, 0.15);

    if (rootGroup.current) {
      const finalScale = Math.max(0.78, targetScale + bounceScale.current);
      rootGroup.current.scale.setScalar(
        THREE.MathUtils.lerp(rootGroup.current.scale.x, finalScale, 0.25)
      );

      // User drag rotation + subtle idle rotation
      rootGroup.current.rotation.y = THREE.MathUtils.lerp(
        rootGroup.current.rotation.y,
        dragRotation.current.y + t * 0.12 * motionFactor,
        0.14
      );
      rootGroup.current.rotation.x = THREE.MathUtils.lerp(
        rootGroup.current.rotation.x,
        dragRotation.current.x,
        0.14
      );

      // Danger shake ("secousse")
      if (dangerShakeTimer.current > 0 && !reducedMotion) {
        dangerShakeTimer.current = Math.max(0, dangerShakeTimer.current - dt);
        const intensity = dangerShakeTimer.current * 0.16;
        rootGroup.current.position.x = Math.sin(t * 58) * intensity;
        rootGroup.current.position.y = Math.cos(t * 47) * intensity * 0.5;
      } else {
        rootGroup.current.position.x = THREE.MathUtils.lerp(rootGroup.current.position.x, 0, 0.2);
        rootGroup.current.position.y = THREE.MathUtils.lerp(rootGroup.current.position.y, 0, 0.2);
      }
    }

    // Outgoing sound waves when listening/speaking
    const emitWaves = (state === 'listening' || state === 'speaking') && !reducedMotion;
    if (wave1Ref.current && wave2Ref.current) {
      wave1Ref.current.visible = emitWaves;
      wave2Ref.current.visible = emitWaves;
      if (emitWaves) {
        const p1 = (t * 0.9) % 1;
        const p2 = (t * 0.9 + 0.5) % 1;
        const boost = 0.25 + level * 0.75;
        wave1Ref.current.scale.setScalar(1.05 + p1 * 0.65 * boost);
        (wave1Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p1) * 0.35 * boost;
        wave2Ref.current.scale.setScalar(1.05 + p2 * 0.65 * boost);
        (wave2Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p2) * 0.35 * boost;
      }
    }

    // Red shockwave on danger
    if (dangerWaveRef.current) {
      const showDangerWave = state === 'danger' && !reducedMotion;
      dangerWaveRef.current.visible = showDangerWave;
      if (showDangerWave) {
        const p = (t * 0.75) % 1;
        dangerWaveRef.current.scale.setScalar(1.08 + p * 0.75);
        (dangerWaveRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.48;
      }
    }

    // Orbiting particles during thinking
    if (particlesRef.current) {
      particlesRef.current.visible = state === 'thinking';
      if (state === 'thinking' && !reducedMotion) {
        particlesRef.current.rotation.y += dt * 1.35;
        particlesRef.current.rotation.x += dt * 0.45;
      }
    }
  });

  const segments = lowEnd ? 32 : 56;

  return (
    <group ref={rootGroup}>
      <mesh>
        <sphereGeometry args={[1, segments, segments]} />
        <shaderMaterial vertexShader={VERTEX_SHADER} fragmentShader={FRAGMENT_SHADER} uniforms={uniforms} />
      </mesh>

      {/* Outgoing voice wave rings */}
      <mesh ref={wave1Ref} visible={false}>
        <ringGeometry args={[1.02, 1.06, 48]} />
        <meshBasicMaterial color={STATE_COLORS[state]} transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={wave2Ref} visible={false}>
        <ringGeometry args={[1.02, 1.06, 48]} />
        <meshBasicMaterial color={STATE_COLORS[state]} transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Red danger wave */}
      <mesh ref={dangerWaveRef} visible={false}>
        <ringGeometry args={[1.02, 1.08, 48]} />
        <meshBasicMaterial color="#dc2626" transparent opacity={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Thinking particles */}
      <points ref={particlesRef} visible={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particlePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial color="#7c3aed" size={0.055} transparent opacity={0.85} sizeAttenuation />
      </points>
    </group>
  );
}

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

export function VigieSphere({
  state,
  audioLevelRef,
  audioBarsRef,
  reducedMotion,
  sphereStyle = '3d',
  sphereSize = 'normal',
  onTapSphere,
}: VigieSphereProps) {
  const [webglOk, setWebglOk] = useState(true);
  const [bounceTrigger, setBounceTrigger] = useState(0);
  const [thinkingStepIdx, setThinkingStepIdx] = useState(0);
  const [uiBars, setUiBars] = useState<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  const [fallbackScale, setFallbackScale] = useState(1);

  const dragRotation = useRef({ x: 0, y: 0 });
  const dragPointer = useRef<{ active: boolean; lastX: number; lastY: number; moved: boolean }>({
    active: false,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  useEffect(() => {
    setWebglOk(hasWebGLSupport());
  }, []);

  // Rotate short thinking messages ("Je lis...", "Je vérifie les liens...")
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

  // Sync equalizer bars below sphere (and 2D fallback scale) at ~30fps when active
  useEffect(() => {
    if (state !== 'listening' && state !== 'speaking' && webglOk) return;
    let raf = 0;
    let frame = 0;
    const update = () => {
      frame++;
      if (frame % 2 === 0) {
        if (state === 'listening') {
          setUiBars([...audioBarsRef.current]);
        } else if (state === 'speaking') {
          const lv = audioLevelRef.current;
          setUiBars([0.2, 0.45, 0.8, 1.0, 0.75, 0.5, 0.25].map((w) => Math.max(0.12, Math.min(1, lv * w))));
        }
        if (!webglOk) {
          setFallbackScale(1 + audioLevelRef.current * 0.16);
        }
      }
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, [state, webglOk, audioBarsRef, audioLevelRef]);

  const lowEnd =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency <= 4;

  const color = STATE_COLORS[state];

  const handlePointerDown = (e: React.PointerEvent) => {
    dragPointer.current = {
      active: true,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    setBounceTrigger((b) => b + 1);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragPointer.current.active) return;
    const dx = e.clientX - dragPointer.current.lastX;
    const dy = e.clientY - dragPointer.current.lastY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragPointer.current.moved = true;
    dragRotation.current.y += dx * 0.012;
    dragRotation.current.x = Math.max(-0.8, Math.min(0.8, dragRotation.current.x + dy * 0.012));
    dragPointer.current.lastX = e.clientX;
    dragPointer.current.lastY = e.clientY;
  };

  const handlePointerUp = () => {
    if (dragPointer.current.active && !dragPointer.current.moved) {
      onTapSphere?.();
    }
    dragPointer.current.active = false;
  };

  const use3D = webglOk && sphereStyle === '3d';
  const sizeClass =
    sphereSize === 'compact'
      ? 'h-[22dvh] min-h-[140px] max-h-[190px] max-w-[220px]'
      : sphereSize === 'large'
        ? 'h-[38dvh] min-h-[220px] max-h-[320px] max-w-[340px]'
        : 'h-[30dvh] min-h-[175px] max-h-[260px] max-w-[290px]';
  const fallbackDim =
    sphereSize === 'compact' ? 'h-28 w-28' : sphereSize === 'large' ? 'h-52 w-52' : 'h-40 w-40';

  return (
    <div className="flex w-full flex-col items-center select-none">
      {/* Sphere container */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex w-full cursor-grab items-center justify-center touch-none active:cursor-grabbing ${sizeClass}`}
        aria-hidden="true"
      >
        {use3D ? (
          <Canvas
            dpr={lowEnd ? [1, 1.25] : [1, 1.75]}
            camera={{ position: [0, 0, 3.2], fov: 44 }}
            gl={{ antialias: !lowEnd, alpha: true, powerPreference: 'low-power' }}
          >
            <SphereScene
              state={state}
              audioLevelRef={audioLevelRef}
              reducedMotion={reducedMotion}
              lowEnd={lowEnd}
              bounceTrigger={bounceTrigger}
              dragRotation={dragRotation}
            />
          </Canvas>
        ) : (
          <div
            className={`relative flex items-center justify-center rounded-full transition-transform duration-150 ${fallbackDim}`}
            style={{
              background: `radial-gradient(circle at 32% 28%, #ffffff, ${color} 68%)`,
              transform: `scale(${fallbackScale})`,
              boxShadow: `0 14px 34px ${color}33`,
            }}
          />
        )}
      </div>

      {/* Live sound bars when user or Vigie speaks */}
      {(state === 'listening' || state === 'speaking') && (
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
                backgroundColor: color,
              }}
            />
          ))}
        </div>
      )}

      {/* Short status steps during thinking */}
      {state === 'thinking' && (
        <p aria-live="polite" className="mt-1 vigie-meta font-semibold" style={{ color: 'var(--v-primary)' }}>
          {FR_STRINGS.thinkingSteps[thinkingStepIdx]}
        </p>
      )}
    </div>
  );
}
