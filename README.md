# Vigie — Assistant IA vocal anti-arnaque (Sénégal)

Application web progressive (PWA) gratuite, accessible et installable sur téléphone, conçue pour aider toute personne au Sénégal à repérer immédiatement une arnaque (faux dépôt Wave ou Orange Money, vol de code secret, faux code étoile, lien ou application piégée, faux emploi, faux proche, chantage).

> **Promesse :** « Montre-moi ou dis-moi ce qui t’arrive, je te dis quoi faire. »

## Fonctionnalités principales

- **Accueil ultra-simple** : sphère interactive, grand bouton **« Appuie et parle »**, **« Message »**, **« Photo »**, bouton rouge **« Au secours »** et menu **« Plus »** avec haut-parleur sur chaque bouton.
- **Navigation fixe** : **Retour**, **Accueil**, **Répéter** et bascule **FR / WO**.
- **Détection hybride (règles locales + IA)** :
  - Masquage automatique des numéros, codes et cartes avant tout envoi à l’IA.
  - Planchers de sécurité garantis par le code (demande de code secret ≥ 90, faux code étoile / installation d’application ≥ 85, faux dépôt par erreur / frais d’avance ≥ 70).
  - Protection locale hors ligne lorsque le réseau est coupé.
- **Voix en direct & secours** : conversation audio avec `gemini-3.8-live` via jeton éphémère serveur (`POST /api/live-token`) et repli automatique en transcription WAV + lecture vocale.
- **Lisibilité hors ligne** : police **Noto Sans** embarquée (`ë, ñ, ŋ, Ŋ, é, ó, à`), mode **aîné +25 %**, contraste WCAG AA.
- **Version wolof préparée** : dictionnaires `src/i18n/fr.json` / `src/i18n/wo.json` (clés non traduites marquées `"à traduire"`), emplacement d’audios humains hors ligne `public/audio/wo/*.mp3`, et filet de sécurité par gros boutons **Oui / Non** avec audio.

## Installation en local

```bash
npm install
cp .env.example .env.local
# Renseignez GEMINI_API_KEY dans .env.local (ne jamais la commiter)
npm run dev
```

## Variables d’environnement (côté serveur uniquement)

Configurez ces variables dans `.env.local` (en local) et dans **Vercel → Project Settings → Environment Variables** (en production). **Ne préfixez jamais une clé secrète par `VITE_`.**

| Variable | Rôle | Défaut |
| --- | --- | --- |
| `GEMINI_API_KEY` | Clé API Google AI Studio (analyse texte/image + jeton vocal Live) | *requis pour l’IA* |
| `GEMINI_MODEL` | Modèle texte/image Gemini | `gemini-3.1-flash-lite` |
| `GEMINI_LIVE_MODEL` | Modèle vocal temps réel Gemini Live | `gemini-3.8-live` |
| `GROQ_API_KEY` | Clé API Groq (secours texte & transcription Whisper) | *optionnel* |
| `GROQ_TEXT_MODEL` | Modèle texte de secours | `openai/gpt-oss-120b` |
| `GROQ_STT_MODEL` | Modèle transcription audio | `whisper-large-v3-turbo` |
| `SOYNADE_ENABLED` | Active le connecteur payant Soynade (Wolof) | `false` |
| `SOYNADE_API_KEY` | Clé API Soynade (si activé) | *vide* |
| `VITE_SUPABASE_URL` | Synchronisation communautaire optionnelle | *optionnel* |
| `VITE_SUPABASE_ANON_KEY` | Clé publique Supabase (si activé) | *optionnel* |

## Commandes utiles

```bash
npm test       # Lance la suite de tests (détection arnaques, messages légitimes, franco-wolof)
npm run build  # Vérifie TypeScript et génère le build de production dans dist/
```

## Déploiement gratuit sur Vercel (offre Hobby)

1. Connectez-vous sur [vercel.com](https://vercel.com) avec votre compte GitHub.
2. Cliquez sur **Add New… → Project** et importez le dépôt **`papy911/arnaque`**.
3. Laissez le preset **Vite** (`npm run build`, dossier de sortie `dist`).
4. Ajoutez `GEMINI_API_KEY` (et éventuellement `GROQ_API_KEY`) dans **Environment Variables**.
5. Cliquez sur **Deploy**. Chaque `git push origin main` redéploiera automatiquement l’application et ses fonctions serveur `/api/*`.

## Vie privée & limites honnêtes

- Aucune clé API n’est exposée dans le navigateur : les appels passent par les fonctions serveur `/api/*`.
- Une application web (PWA) ne peut ni lire les SMS ni écouter les appels en arrière-plan.
- En offre gratuite Gemini, les messages et extraits envoyés peuvent être utilisés par Google pour améliorer ses produits : l’application demande l’accord de l’utilisateur avant tout envoi.
