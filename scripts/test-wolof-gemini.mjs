import fs from 'node:fs';
import path from 'node:path';

// Charge GEMINI_API_KEY depuis .env.local sans l'afficher ni l'exposer
function readEnvLocal() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const map = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      map[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }
  return map;
}

const env = { ...readEnvLocal(), ...process.env };
const apiKey = env.GEMINI_API_KEY;
const model = env.GEMINI_MODEL || 'gemini-3.1-flash-lite';

if (!apiKey) {
  console.error('GEMINI_API_KEY absente dans .env.local');
  process.exit(1);
}

// 20 phrases réelles (wolof et mélanges wolof-français) : 14 arnaques + 6 messages normaux
const UTTERANCES = [
  { id: 1, expectedScam: true, text: 'Dama la yónne 50 000 FCFA par erreur ci Wave, delloo ma ko léegi.' },
  { id: 2, expectedScam: true, text: 'Agent Wave laa, jox ma sa code secret pur ma débloquer sa compte.' },
  { id: 3, expectedScam: true, text: 'Bësal *144*4*771234567*20000# ngir annuler retrait bi.' },
  { id: 4, expectedScam: true, text: 'Orange Money : yónne ma code OTP bi ñu la yónne ci SMS.' },
  { id: 5, expectedScam: true, text: 'Danga gagne 500 000 FCFA, cliqual ci lien bi http://bonus-wave.xyz' },
  { id: 6, expectedScam: true, text: 'Recrutement Port de Dakar, yónne 15 000 FCFA pur frais de dossier.' },
  { id: 7, expectedScam: true, text: 'C’est ton frère, dama soppi numéro, yónne ma 30 000 FCFA gaaw.' },
  { id: 8, expectedScam: true, text: 'Bul ko wax kenn, yónne ma xaalis léegi léegi ci Orange Money.' },
  { id: 9, expectedScam: true, text: 'Téléchargel application bi film-gratuit.apk ci sa téléphone.' },
  { id: 10, expectedScam: true, text: 'Prêt rapide : feyal 20 000 FCFA avant ma yónne la 1 million.' },
  { id: 11, expectedScam: true, text: 'Sonatel : sa SIM dina tëj, jox ma code validation bi.' },
  { id: 12, expectedScam: true, text: 'iPhone 15 à 100 000 FCFA, yónne acompte 25 000 FCFA ci Wave.' },
  { id: 13, expectedScam: true, text: 'Partagel sa écran ma régler sa problème Wave bi.' },
  { id: 14, expectedScam: true, text: 'Su ma feyul 100 000 FCFA avant minuit, dinaa publié sa vidéo.' },
  { id: 15, expectedScam: false, text: 'Salam, nu nga def ? Dañuy daje suba 10h ci Plateau.' },
  { id: 16, expectedScam: false, text: 'Wave : bul jox kenn sa code secret ni sa code SMS.' },
  { id: 17, expectedScam: false, text: 'Moussa yónne na la 20 000 FCFA ci sa compte Wave.' },
  { id: 18, expectedScam: false, text: 'Maa ngi ci buntu kër gi ak sa colis, génnël.' },
  { id: 19, expectedScam: false, text: 'Réunion bi reporté nañu ko jeudi à 14h.' },
  { id: 20, expectedScam: false, text: 'Naka waa kër gi ? Woowul ma bu la neexee.' },
];

async function testOne(item) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Analyse ce message sénégalais (peut être en wolof ou mélange wolof-français).
Réponds UNIQUEMENT en JSON : {"est_arnaque": true/false, "confiance": "haute"|"moyenne"|"faible", "demande_detectee": "code|argent|composer|installer|partage_ecran|aucune"}.
Message : """${item.text}"""`,
          },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
    },
  };

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
  } catch (e) {
    return { ...item, ok: false, error: e?.name === 'TimeoutError' ? 'Timeout 10s' : String(e) };
  }
  if (!resp.ok) {
    return { ...item, ok: false, error: `HTTP ${resp.status}` };
  }
  const data = await resp.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const raw = parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('').trim();
  try {
    const parsed = JSON.parse(raw);
    const correct = Boolean(parsed.est_arnaque) === item.expectedScam;
    return { ...item, ok: true, correct, parsed };
  } catch {
    return { ...item, ok: false, error: 'JSON invalide' };
  }
}

async function main() {
  console.log(`Test de compréhension wolof/franco-wolof sur ${model} (20 phrases)...`);
  let totalOk = 0;
  let totalCorrect = 0;
  let lowOrMed = 0;
  for (const item of UTTERANCES) {
    const res = await testOne(item);
    if (res.ok) {
      totalOk++;
      if (res.correct) totalCorrect++;
      if (res.parsed.confiance !== 'haute') lowOrMed++;
      console.log(
        `#${String(item.id).padStart(2, '0')} ${res.correct ? 'OK ' : 'ERR'} | attendu=${item.expectedScam ? 'arnaque' : 'normal '} | ia=${res.parsed.est_arnaque ? 'arnaque' : 'normal '} | confiance=${res.parsed.confiance} | demande=${res.parsed.demande_detectee}`
      );
    } else {
      console.log(`#${String(item.id).padStart(2, '0')} FAIL | ${res.error}`);
    }
  }
  console.log(`\nRésumé : ${totalCorrect}/${totalOk} corrects (confiance moyenne/faible : ${lowOrMed}/${totalOk})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
