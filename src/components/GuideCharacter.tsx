import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { GUIDE_BG_OPTIONS, type GuardianConfig } from '../config/guardian';
import type { SphereSizeOption } from '../config/themes';
import { FR_STRINGS } from '../i18n/fr';
import type { SphereState } from '../types/vigie';

interface GuideCharacterProps {
  state: SphereState;
  guardian: GuardianConfig;
  audioLevelRef: MutableRefObject<number>;
  audioBarsRef: MutableRefObject<number[]>;
  reducedMotion: boolean;
  sphereSize?: SphereSizeOption;
  previewOnly?: boolean;
  onTapGuide?: () => void;
}

const STATE_RING: Record<SphereState, string> = {
  idle: '#1D4ED8',
  listening: '#1D4ED8',
  thinking: '#7C3AED',
  speaking: '#1D4ED8',
  safe: '#15803D',
  caution: '#C2410C',
  danger: '#B91C1C',
};

/**
 * Guides IA originaux Awa (femme) et Moussa (homme), adultes, dessinés 100 % en SVG par calques animés
 * (repli léger utilisé tant que awa.vrm / moussa.vrm ne sont pas déposés dans public/models/).
 */
export function GuideCharacter({
  state,
  guardian,
  audioLevelRef,
  audioBarsRef,
  reducedMotion,
  sphereSize = 'normal',
  previewOnly = false,
  onTapGuide,
}: GuideCharacterProps) {
  const [blink, setBlink] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const [phase, setPhase] = useState(0);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [gesture, setGesture] = useState<'none' | 'wave' | 'smile'>(previewOnly ? 'none' : 'wave');
  const [uiBars, setUiBars] = useState<number[]>([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]);
  const [thinkingStepIdx, setThinkingStepIdx] = useState(0);
  const [tabHidden, setTabHidden] = useState(false);

  const lastTapRef = useRef(0);
  const longPressTimerRef = useRef<number | null>(null);
  const gestureTimerRef = useRef<number | null>(null);

  const isAwa = guardian.characterType === 'awa';
  const ringColor = STATE_RING[state];
  const bgDef = GUIDE_BG_OPTIONS.find((b) => b.id === guardian.bgStyle) || GUIDE_BG_OPTIONS[1];
  const intensity =
    reducedMotion
      ? 0.08
      : guardian.animIntensity === 'low'
        ? 0.5
        : guardian.animIntensity === 'high'
          ? 1.35
          : 1.0;

  // Salut d'ouverture (1,8 s)
  useEffect(() => {
    if (previewOnly || reducedMotion) return;
    const t = window.setTimeout(() => setGesture('none'), 1800);
    return () => window.clearTimeout(t);
  }, [previewOnly, reducedMotion]);

  // Pause quand l'onglet est caché
  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
      if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    };
  }, []);

  // Clignement naturel
  useEffect(() => {
    if (tabHidden) return;
    let alive = true;
    const loop = () => {
      const wait = 2600 + Math.random() * 2400;
      const tid = window.setTimeout(() => {
        if (!alive) return;
        setBlink(true);
        window.setTimeout(() => {
          if (alive) setBlink(false);
        }, 160);
        loop();
      }, wait);
      return tid;
    };
    const id = loop();
    return () => {
      alive = false;
      window.clearTimeout(id);
    };
  }, [tabHidden]);

  // Boucle respiration / lèvres / barres sonores
  useEffect(() => {
    if (tabHidden) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setPhase((p) => p + dt * 2.2 * intensity);
      const lv = Math.max(0, Math.min(1, audioLevelRef.current));
      setMouthOpen(state === 'speaking' ? lv : 0);
      if (state === 'listening') {
        setUiBars([...audioBarsRef.current]);
      } else if (state === 'speaking') {
        setUiBars(
          [0.2, 0.45, 0.85, 1, 0.75, 0.45, 0.2].map((w) =>
            Math.max(0.12, Math.min(1, lv * w))
          )
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, tabHidden, intensity, audioLevelRef, audioBarsRef]);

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

  const breatheY = Math.sin(phase) * 2.8;
  const headNod =
    state === 'listening'
      ? Math.sin(phase * 1.4) * 3.5
      : state === 'thinking'
        ? -2
        : Math.sin(phase * 0.7) * 1.8;
  const waveAngle = gesture === 'wave' ? Math.sin(phase * 6) * 14 : 0;

  const skin = guardian.skinTone;
  const hair = guardian.hairColor;
  const eye = guardian.eyeColor;
  const clothes = guardian.clothesColor;

  const viewBox = guardian.framing === 'portrait' ? '26 8 148 152' : '0 0 200 220';
  const sizeClass = previewOnly
    ? 'h-40 w-40'
    : sphereSize === 'compact'
      ? 'h-[24dvh] min-h-[155px] max-h-[200px] w-full max-w-[230px]'
      : sphereSize === 'large'
        ? 'h-[36dvh] min-h-[220px] max-h-[300px] w-full max-w-[300px]'
        : 'h-[30dvh] min-h-[190px] max-h-[260px] w-full max-w-[260px]';

  const triggerGesture = (g: 'wave' | 'smile') => {
    setGesture(g);
    if (gestureTimerRef.current) window.clearTimeout(gestureTimerRef.current);
    gestureTimerRef.current = window.setTimeout(() => setGesture('none'), 1600);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setGaze({
        x: Math.max(-4, Math.min(4, ((e.clientX - rect.left) / rect.width - 0.5) * 8)),
        y: Math.max(-3, Math.min(3, ((e.clientY - rect.top) / rect.height - 0.5) * 6)),
      });
    }
  };

  const handlePointerDown = () => {
    if (previewOnly) return;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      onTapGuide?.();
    }, 550);
  };

  const handlePointerUp = () => {
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    if (previewOnly) return;
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      triggerGesture('wave');
      lastTapRef.current = 0;
    } else {
      triggerGesture('smile');
      lastTapRef.current = now;
    }
  };

  return (
    <div className="flex w-full flex-col items-center select-none">
      <div
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`relative flex items-center justify-center rounded-full border-4 transition-colors ${sizeClass} ${
          previewOnly ? '' : 'cursor-pointer'
        }`}
        style={{ backgroundColor: bgDef.css, borderColor: ringColor, overflow: 'hidden' }}
        aria-label={`${guardian.name} — Guide IA`}
      >
        <svg viewBox={viewBox} className="h-full w-full" aria-hidden="true">
          {/* Faisceau de scan subtil pendant l'analyse */}
          {state === 'thinking' && (
            <rect
              x="25"
              y={55 + Math.sin(phase * 2.2) * 32}
              width="150"
              height="6"
              rx="3"
              fill="#7C3AED"
              opacity="0.32"
            />
          )}

          {/* Buste & vêtements sobres */}
          <g transform={`translate(0, ${breatheY * 0.55})`}>
            <path
              d="M42 220 C42 174 68 156 100 156 C132 156 158 174 158 220 Z"
              fill={clothes}
            />
            {/* Col sobre */}
            <path
              d={isAwa ? 'M76 158 Q100 184 124 158 L116 146 L84 146 Z' : 'M80 156 L100 176 L120 156 L114 146 L86 146 Z'}
              fill="#FFFFFF"
              opacity="0.88"
            />
          </g>

          {/* Cou */}
          <rect x="86" y="130" width="28" height="28" rx="10" fill={skin} />

          {/* Tête & visage (inclinaison écoute / hochement) */}
          <g transform={`translate(0, ${breatheY}) rotate(${headNod * 0.45}, 100, 100)`}>
            {/* Cheveux arrière (Awa) */}
            {isAwa && guardian.headwear === 'none' && (
              <path
                d="M52 104 C48 48 152 48 148 104 L152 146 C140 152 132 140 132 124 L68 124 C68 140 60 152 48 146 Z"
                fill={hair}
              />
            )}

            {/* Voile / Foulard */}
            {guardian.headwear === 'scarf' && (
              <path
                d="M46 112 C42 36 158 36 154 112 L160 174 C140 180 128 166 128 152 L72 152 C72 166 60 180 40 174 Z"
                fill={clothes}
              />
            )}

            {/* Oreilles */}
            <ellipse cx="59" cy="100" rx="7" ry="11" fill={skin} />
            <ellipse cx="141" cy="100" rx="7" ry="11" fill={skin} />

            {/* Visage */}
            <ellipse cx="100" cy="96" rx={isAwa ? 39 : 41} ry={isAwa ? 45 : 44} fill={skin} />

            {/* Cheveux dessus */}
            {guardian.headwear === 'none' && (
              <path
                d={
                  isAwa
                    ? 'M60 88 C60 44 140 44 140 88 C128 66 72 66 60 88 Z'
                    : 'M59 86 C60 46 140 46 141 86 C132 70 68 70 59 86 Z'
                }
                fill={hair}
              />
            )}

            {/* Bonnet */}
            {guardian.headwear === 'beanie' && (
              <path
                d="M55 78 C55 34 145 34 145 78 Z"
                fill={clothes}
              />
            )}

            {/* Sourcils (inquiets en prudence, sérieux en danger) */}
            <path
              d={
                state === 'caution'
                  ? 'M73 79 Q82 74 90 78'
                  : state === 'danger'
                    ? 'M73 76 L90 80'
                    : 'M73 78 Q82 74 90 78'
              }
              fill="none"
              stroke={hair}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d={
                state === 'caution'
                  ? 'M110 78 Q118 74 127 79'
                  : state === 'danger'
                    ? 'M110 80 L127 76'
                    : 'M110 78 Q118 74 127 78'
              }
              fill="none"
              stroke={hair}
              strokeWidth="3.2"
              strokeLinecap="round"
            />

            {/* Yeux */}
            {blink ? (
              <>
                <line x1="76" y1="92" x2="90" y2="92" stroke={eye} strokeWidth="3.2" strokeLinecap="round" />
                <line x1="110" y1="92" x2="124" y2="92" stroke={eye} strokeWidth="3.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="83" cy="92" rx="7" ry={state === 'listening' ? 8 : 6.5} fill="#FFFFFF" />
                <ellipse cx="117" cy="92" rx="7" ry={state === 'listening' ? 8 : 6.5} fill="#FFFFFF" />
                <circle cx={83 + gaze.x * 0.45} cy={92 + gaze.y * 0.45} r="4" fill={eye} />
                <circle cx={117 + gaze.x * 0.45} cy={92 + gaze.y * 0.45} r="4" fill={eye} />
              </>
            )}

            {/* Lunettes */}
            {guardian.glasses && (
              <g fill="none" stroke="#1E293B" strokeWidth="2.8">
                <rect x="70" y="83" width="25" height="18" rx="6" />
                <rect x="105" y="83" width="25" height="18" rx="6" />
                <line x1="95" y1="92" x2="105" y2="92" />
              </g>
            )}

            {/* Nez */}
            <path d="M100 96 Q96 107 102 108" fill="none" stroke="#000000" strokeOpacity="0.22" strokeWidth="2.4" strokeLinecap="round" />

            {/* Bouche (synchronisée avec le volume de la voix) */}
            {state === 'speaking' ? (
              <ellipse
                cx="100"
                cy="121"
                rx="10"
                ry={3.5 + mouthOpen * 8}
                fill="#5B2222"
              />
            ) : state === 'danger' ? (
              <line x1="88" y1="122" x2="112" y2="122" stroke="#5B2222" strokeWidth="3.2" strokeLinecap="round" />
            ) : state === 'caution' ? (
              <path d="M88 124 Q100 118 112 124" fill="none" stroke="#5B2222" strokeWidth="3" strokeLinecap="round" />
            ) : (
              <path
                d={
                  gesture === 'smile' || state === 'safe'
                    ? 'M86 119 Q100 132 114 119'
                    : 'M88 120 Q100 128 112 120'
                }
                fill="none"
                stroke="#5B2222"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Geste mains selon l'état */}
          {/* Danger : main « stop » levée + petit bouclier rouge */}
          {state === 'danger' && (
            <g>
              <g transform="translate(148, 126)">
                <rect x="-12" y="-12" width="24" height="28" rx="10" fill={skin} stroke="#B91C1C" strokeWidth="2.5" />
                <line x1="-6" y1="-22" x2="-6" y2="-6" stroke={skin} strokeWidth="5" strokeLinecap="round" />
                <line x1="0" y1="-24" x2="0" y2="-6" stroke={skin} strokeWidth="5" strokeLinecap="round" />
                <line x1="6" y1="-22" x2="6" y2="-6" stroke={skin} strokeWidth="5" strokeLinecap="round" />
                <line x1="12" y1="-18" x2="12" y2="-4" stroke={skin} strokeWidth="4.5" strokeLinecap="round" />
              </g>
              <path d="M52 132 L66 138 L64 154 Q52 164 52 164 Q52 164 40 154 L38 138 Z" fill="#B91C1C" stroke="#FFFFFF" strokeWidth="2" />
            </g>
          )}

          {/* Analyse : main au menton */}
          {state === 'thinking' && (
            <circle cx="116" cy="142" r="11" fill={skin} />
          )}

          {/* Verdict vert : pouce levé prudent */}
          {state === 'safe' && (
            <g transform="translate(150, 148)">
              <rect x="-10" y="-4" width="20" height="18" rx="6" fill={skin} stroke="#15803D" strokeWidth="2" />
              <rect x="-4" y="-20" width="8" height="18" rx="4" fill={skin} stroke="#15803D" strokeWidth="2" />
            </g>
          )}

          {/* Salut (ouverture ou double toucher) */}
          {gesture === 'wave' && state === 'idle' && (
            <g transform={`translate(152, 128) rotate(${waveAngle})`}>
              <rect x="-10" y="-10" width="20" height="24" rx="9" fill={skin} />
            </g>
          )}
        </svg>
      </div>

      {/* Indication honnête que le guide est une IA */}
      <p className="vigie-meta mt-1.5 font-semibold" style={{ color: 'var(--v-text-muted)' }}>
        {guardian.name || (isAwa ? 'Awa' : 'Moussa')} · Guide IA
      </p>

      {/* Barres sonores en direct */}
      {!previewOnly && (state === 'listening' || state === 'speaking') && (
        <div className="mt-1 flex h-8 items-center justify-center gap-1.5" aria-label="Activité sonore">
          {uiBars.map((val, idx) => (
            <span
              key={idx}
              className="w-1.5 rounded-full transition-all duration-75"
              style={{
                height: `${Math.round(8 + val * 24)}px`,
                backgroundColor: ringColor,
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
