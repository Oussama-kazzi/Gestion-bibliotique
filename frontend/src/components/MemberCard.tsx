import { QRCodeSVG } from 'qrcode.react'
import { formatDate } from '../lib/format'
import { useSettings } from '../lib/settings'
import type { Member } from '../lib/types'
import { Logo } from './layout/Shared'

// Carte d'adhérent numérique (imprimable). Le QR code contient le numéro d'adhérent,
// que le bibliothécaire peut scanner au guichet.
// À l'impression, la carte sort au format carte bancaire (85,6 × 54 mm), en couleurs : voir index.css.
export function MemberCard({ member }: { member: Member }) {
  const { settings } = useSettings()
  return (
    <div className="print-area member-card-print mx-auto w-full max-w-md">
      <div className="member-card flex flex-col overflow-hidden rounded-2xl bg-brand-950 text-white shadow-2xl">
        <div className="relative flex-1 p-6 print:flex print:flex-col print:justify-between print:px-6 print:py-5">
          <div className="absolute inset-0 opacity-40 [background:radial-gradient(24rem_14rem_at_100%_0%,#3b63f6,transparent),radial-gradient(18rem_10rem_at_0%_100%,#f59e0b55,transparent)]" aria-hidden />
          <div className="relative flex items-start justify-between">
            <Logo light />
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium uppercase tracking-wider">Carte d'adhérent</span>
          </div>
          <div className="relative mt-8 flex items-end justify-between gap-4 print:mt-3">
            <div className="min-w-0">
              {member.photo_url && <img src={member.photo_url} alt="" className="mb-3 size-16 rounded-xl object-cover ring-2 ring-white/30 print:mb-2 print:size-12" />}
              <p className="truncate text-xl font-semibold">{member.full_name}</p>
              <p className="mt-1 font-mono text-sm tracking-widest text-brand-200">{member.membership_number}</p>
              <div className="mt-4 flex gap-6 text-xs">
                <div><p className="text-brand-300">Membre depuis</p><p className="font-medium">{formatDate(member.registered_at)}</p></div>
                <div><p className="text-brand-300">Valable jusqu'au</p><p className="font-medium">{formatDate(member.expires_at)}</p></div>
              </div>
            </div>
            <div className="shrink-0 rounded-lg bg-white p-2">
              <QRCodeSVG value={member.membership_number} size={96} level="M" aria-label={`QR code du numéro ${member.membership_number}`} />
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between bg-white/5 px-6 py-2.5 text-xs text-brand-200">
          <span>{settings.library_name}</span>
          <span className={member.is_valid ? 'text-emerald-300' : 'text-red-300'}>{member.is_valid ? '● Adhésion valide' : member.status === 'suspendu' ? '● Compte suspendu' : '● Adhésion expirée'}</span>
        </div>
      </div>
    </div>
  )
}
