import {
  Briefcase,
  CheckCircle2,
  HelpCircle,
  Lock,
  MessageSquareWarning,
  PhoneCall,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';

const GUIDES = [
  {
    id: 'messages',
    title: 'Reconnaître les faux messages (SMS & WhatsApp)',
    icon: MessageSquareWarning,
    color: 'bg-sky-50 text-[#0B192C]',
    tips: [
      'Regardez l’expéditeur : un vrai SMS Orange Money ou Wave ne vient jamais d’un numéro personnel (+221 77...).',
      'Méfiez-vous des fautes d’orthographe et des messages qui crient à l’urgence (« compte bloqué dans 2h »).',
      'Ne cliquez jamais sur un lien raccourci ou un site étranger (.xyz, .info, wave-bonus.com).',
    ],
  },
  {
    id: 'transfers',
    title: 'Se protéger sur Wave & Orange Money',
    icon: Wallet,
    color: 'bg-emerald-50 text-emerald-700',
    tips: [
      'Votre code PIN à 4 chiffres et votre code OTP sont strictement personnels : ne les dictez jamais au téléphone.',
      'En cas de prétendu « transfert envoyé par erreur », vérifiez d’abord votre solde réel dans l’application officielle.',
      'Pour les achats en ligne (vêtements, téléphones), évitez d’envoyer un acompte à un inconnu sans boutique physique.',
    ],
  },
  {
    id: 'jobs',
    title: 'Éviter les faux recrutements',
    icon: Briefcase,
    color: 'bg-amber-50 text-amber-700',
    tips: [
      'Une entreprise sérieuse (Sonatel, Port de Dakar, ONG, État) ne demande jamais d’argent par Wave pour recruter.',
      'Méfiez-vous des promesses de salaire très élevé sans entretien ni vérification de diplôme.',
      'Vérifiez toujours l’offre sur le site officiel ou au siège de l’entreprise.',
    ],
  },
  {
    id: 'security',
    title: 'Sécuriser ses comptes numériques',
    icon: Lock,
    color: 'bg-indigo-50 text-indigo-700',
    tips: [
      'Activez la vérification en deux étapes (code PIN) sur WhatsApp : Paramètres > Compte > Vérification en deux étapes.',
      'Évitez les codes PIN faciles à deviner (date de naissance, 0000, 1234).',
      'Ne prêtez pas votre téléphone déverrouillé et déconnectez-vous des appareils inconnus.',
    ],
  },
];

const QUIZ_QUESTIONS = [
  {
    question:
      'Vous recevez un SMS d’un +221 77... disant : « Vous avez reçu 50 000 FCFA sur Wave », suivi d’un appel vous demandant de renvoyer l’argent vite. Que faites-vous ?',
    options: [
      { text: 'Je renvoie l’argent tout de suite pour aider la personne.', isCorrect: false },
      {
        text: 'Je vérifie d’abord mon solde réel directement dans l’application officielle Wave.',
        isCorrect: true,
      },
      { text: 'Je lui donne mon code PIN pour qu’il vérifie lui-même.', isCorrect: false },
    ],
    explanation:
      'C’est une arnaque classique au faux SMS ! Vérifiez toujours votre solde réel dans l’application officielle avant toute action.',
  },
  {
    question:
      'Un recruteur sur WhatsApp vous propose un poste à 300 000 FCFA/mois et demande 10 000 FCFA par Orange Money pour « frais de dossier ». Est-ce normal ?',
    options: [
      { text: 'Non, c’est très probablement une fausse offre d’emploi.', isCorrect: true },
      { text: 'Oui, c’est normal au Sénégal pour réserver sa place.', isCorrect: false },
    ],
    explanation:
      'Aucun employeur légitime ne demande de payer des frais par transfert mobile pour étudier une candidature.',
  },
];

export function AwarenessPage() {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  return (
    <div className="space-y-8 animate-fade-up">
      <div className="rounded-2xl bg-[#069494] p-6 text-white shadow-md sm:p-8">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Espace sensibilisation</h1>
        <p className="mt-1.5 text-sm text-white/90">
          Des guides simples et concrets pour protéger toute la famille contre les arnaques en
          ligne et par téléphone.
        </p>
      </div>

      {/* 4 Guides */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {GUIDES.map((guide) => {
          const Icon = guide.icon;
          return (
            <section
              key={guide.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${guide.color}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="font-display text-lg font-bold text-[#0B192C]">{guide.title}</h2>
              </div>

              <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
                {guide.tips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="leading-relaxed">{tip}</span>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {/* Visual Vrai vs Faux SMS Comparator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-6 w-6 text-emerald-600" />
          <h2 className="font-display text-xl font-bold text-[#0B192C]">
            En un coup d’œil : Vrai message vs Faux message
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Comparez un SMS officiel et une tentative d’arnaque courante au Sénégal.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Vrai message
              </span>
              <span className="text-xs font-semibold text-slate-500">Expéditeur : OrangeMoney / Wave</span>
            </div>
            <div className="mt-3 rounded-xl bg-white p-4 text-sm text-slate-800 border border-emerald-200 shadow-2xs">
              « Vous avez reçu 25 000 FCFA de 77 123 45 67. Votre nouveau solde est disponible dans
              l’application. »
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-emerald-900">
              <li>• Expéditeur officiel (pas un numéro personnel +221 77)</li>
              <li>• Aucun lien externe ni demande de code PIN</li>
              <li>• Le solde réel a bien augmenté dans l’application</li>
            </ul>
          </div>

          <div className="rounded-2xl border-2 border-rose-200 bg-rose-50/50 p-5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-800">
                <XCircle className="h-3.5 w-3.5" />
                Arnaque typique
              </span>
              <span className="text-xs font-semibold text-rose-700">Expéditeur : +221 77 901 33 21</span>
            </div>
            <div className="mt-3 rounded-xl bg-white p-4 text-sm text-slate-800 border border-rose-200 shadow-2xs">
              « FELICITATIONS ! Bonus 50.000F Wave. Cliquez vite sur wave-sn-bonus.com et entrez
              votre code PIN pour recevoir l’argent avant minuit. »
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-rose-900">
              <li>• Numéro personnel ou lien inconnu (.com / .xyz)</li>
              <li>• Promesse d’argent gratuit + urgence (« avant minuit »)</li>
              <li>• Demande le code secret / PIN</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Official Public Contacts in Senegal */}
      <section className="rounded-2xl border border-[#069494] bg-[#069494] p-6 text-white shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <PhoneCall className="h-6 w-6 text-[#FCE883]" />
          <h2 className="font-display text-xl font-bold">
            Numéros & réflexes officiels au Sénégal
          </h2>
        </div>
        <p className="mt-1 text-xs text-white/90">
          En cas de doute, utilisez uniquement ces canaux publics officiels (AlerteArnaque.sn n’est
          pas affilié à ces services).
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white/15 p-4 border border-white/15">
            <p className="text-xs font-bold text-[#FCE883]">Orange Money</p>
            <p className="mt-1 font-display text-lg font-bold">#144# / 1444</p>
            <p className="mt-1 text-xs text-white/85">Vérification solde & service client</p>
          </div>
          <div className="rounded-xl bg-white/15 p-4 border border-white/15">
            <p className="text-xs font-bold text-[#FCE883]">Wave Sénégal</p>
            <p className="mt-1 font-display text-lg font-bold">App officielle</p>
            <p className="mt-1 text-xs text-white/85">Support accessible directement dans l’app</p>
          </div>
          <div className="rounded-xl bg-white/15 p-4 border border-white/15">
            <p className="text-xs font-bold text-[#FFC0CB]">Police Secours</p>
            <p className="mt-1 font-display text-lg font-bold">17</p>
            <p className="mt-1 text-xs text-white/85">Urgence & dépôt de plainte</p>
          </div>
          <div className="rounded-xl bg-white/15 p-4 border border-white/15">
            <p className="text-xs font-bold text-[#FFC0CB]">Gendarmerie</p>
            <p className="mt-1 font-display text-lg font-bold">800 00 20 20</p>
            <p className="mt-1 text-xs text-white/85">Numéro vert d’assistance</p>
          </div>
        </div>
      </section>

      {/* Interactive Mini-Quiz */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center gap-2.5">
          <HelpCircle className="h-6 w-6 text-emerald-600" />
          <h2 className="font-display text-xl font-bold text-[#0B192C]">
            Mini-Quiz : Testez vos réflexes
          </h2>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Entraînez-vous à repérer les pièges les plus fréquents au Sénégal.
        </p>

        <div className="mt-6 space-y-6">
          {QUIZ_QUESTIONS.map((q, qIdx) => {
            const chosenIdx = selectedAnswers[qIdx];
            const hasAnswered = chosenIdx !== undefined;
            return (
              <div
                key={qIdx}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
              >
                <p className="font-semibold text-[#0B192C]">
                  {qIdx + 1}. {q.question}
                </p>

                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = chosenIdx === oIdx;
                    let btnStyle =
                      'border-slate-200 bg-white text-slate-800 hover:border-slate-300';
                    if (hasAnswered) {
                      if (opt.isCorrect) {
                        btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-medium';
                      } else if (isSelected && !opt.isCorrect) {
                        btnStyle = 'border-rose-400 bg-rose-50 text-rose-900';
                      }
                    }

                    return (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() =>
                          setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                        }
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer ${btnStyle}`}
                      >
                        <span>{opt.text}</span>
                        {hasAnswered && opt.isCorrect && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        )}
                        {hasAnswered && isSelected && !opt.isCorrect && (
                          <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {hasAnswered && (
                  <p className="mt-3 rounded-xl bg-white p-3 text-xs leading-relaxed text-slate-700 border border-slate-200">
                    <span className="font-bold text-[#0B192C]">Explication : </span>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
