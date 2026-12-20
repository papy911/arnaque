import {
  AlertTriangle,
  Briefcase,
  Link2,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  UserX,
  Wallet,
} from 'lucide-react';
import { SCAM_TYPE_LABELS } from '../i18n/translations';
import type { Language, RiskLevel, ScamType } from '../types/scam';

export function ScamTypeBadge({
  type,
  language = 'fr',
}: {
  type: ScamType;
  language?: Language;
}) {
  const iconMap: Record<ScamType, typeof Wallet> = {
    mobile_money: Wallet,
    phishing: Link2,
    fake_job: Briefcase,
    fake_sale: ShoppingBag,
    fake_account: UserX,
    phone_sms: PhoneCall,
  };

  const colorMap: Record<ScamType, string> = {
    mobile_money: 'bg-[#069494]/10 text-[#056e6e] border-[#069494]/25',
    phishing: 'bg-[#FF8243]/15 text-[#b84610] border-[#FF8243]/35',
    fake_job: 'bg-[#FCE883]/50 text-[#735c00] border-[#e6cc4c]',
    fake_sale: 'bg-[#FFC0CB]/45 text-[#8a2238] border-[#f29aa9]',
    fake_account: 'bg-[#FFC0CB]/35 text-[#7a1e32] border-[#f092a3]',
    phone_sms: 'bg-slate-100 text-slate-800 border-slate-200',
  };

  const Icon = iconMap[type];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${colorMap[type]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{SCAM_TYPE_LABELS[language][type]}</span>
    </span>
  );
}

export function RiskBadge({ level }: { level: RiskLevel | 'low' }) {
  if (level === 'high') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF8243]/20 px-3 py-1 text-xs font-bold text-[#a63b08] border border-[#FF8243]/40">
        <ShieldAlert className="h-3.5 w-3.5" />
        Risque élevé
      </span>
    );
  }
  if (level === 'moderate') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FCE883]/70 px-3 py-1 text-xs font-bold text-[#665100] border border-[#e5cb47]">
        <AlertTriangle className="h-3.5 w-3.5" />
        Risque modéré
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#069494]/10 px-3 py-1 text-xs font-bold text-[#056e6e] border border-[#069494]/25">
      <ShieldCheck className="h-3.5 w-3.5 text-[#069494]" />
      {level === 'low' ? 'Risque faible' : 'Aucune alerte connue'}
    </span>
  );
}
