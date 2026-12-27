import { useState } from 'react';

import { askOf } from '../components/Perks';
import { Back, Button, ButtonLink, Page } from '../components/ui';
import type { PassportCountry } from '../lib/api';
import { countryArt, LEVELS } from '../lib/countries';
import { savedPerks, savePerk, unlocked, type Perk } from '../lib/perks';

/** One perk: the place it could take you, the stamp that opened it, and the ticket. */
export function PerkPage({ perk, passport }: { perk: Perk; passport: PassportCountry[] }) {
  const [saved, setSaved] = useState(() => savedPerks().includes(perk.id));
  const open = unlocked(perk, passport);
  const { needs } = perk;
  const art = 'iso' in needs ? countryArt(needs.iso)! : null;
  const stamp = art && 'level' in needs ? art.stamps[needs.level - 1] : null;
  return (
    <Page tab="Passport">
      <Back href="#/passport/perks">All perks</Back>
      <div className="mx-auto w-full max-w-[560px] text-center">
        <h1 className="font-serif text-[clamp(38px,11.5vw,56px)] leading-none font-bold">A little further.</h1>
        <p className="ruled mt-2 mb-4 font-serif text-[18px] text-teal! italic">{open ? 'Travel perk unlocked' : 'A perk to aim for'}</p>
        <div className="perk-view">
          <img src={perk.art} alt="" />
          {stamp && <img src={stamp.src} alt={`${LEVELS['level' in needs ? needs.level - 1 : 0].name} stamp: ${stamp.name}`} className={`perk-stamp ${open ? 'lands' : 'unearned'}`} />}
        </div>
        <div className="perk-ticket">
          <div className="min-w-0 text-left">
            <p className="mb-1.5 inline-block rounded-sm bg-gold/25 px-2.5 py-0.5 text-[14px] font-bold">Example offer</p>
            <h2 className="font-serif text-[clamp(22px,6.600vw,30px)] leading-[1.080] font-bold">{perk.title}</h2>
            <p className="mt-1 text-[16px] leading-snug">{perk.by}</p>
          </div>
          <p className="perk-off">
            {perk.off}%<span>off</span>
          </p>
        </div>
        <p className="my-3.5 font-serif text-[18px] leading-snug italic">{open ? (stamp ? `Opened by your ${LEVELS['level' in needs ? needs.level - 1 : 0].name} ${art!.name} stamp` : 'Opened by your passport') : askOf(perk)}</p>
        {open ? (
          <Button
            onClick={() => {
              savePerk(perk.id, !saved);
              setSaved(!saved);
            }}
            outline={saved}
          >
            {saved ? 'Saved. Tap to remove' : 'Save perk'}
          </Button>
        ) : (
          <ButtonLink href={art && 'iso' in needs && needs.iso !== 'JP' ? `#/c/${needs.iso}` : '#/today'}>{art && 'iso' in needs && needs.iso !== 'JP' ? `Explore ${art.name}` : 'Play today'}</ButtonLink>
        )}
        <details className="perk-details">
          <summary>Offer details</summary>
          <ul>
            {perk.details.map((d) => (
              <li key={d}>{d}</li>
            ))}
            <li>This is an example. No business has offered it yet, and it can’t be used.</li>
          </ul>
        </details>
        <p className="ruled mt-3 mb-6 text-[15px] italic">Your points and stamps stay yours</p>
      </div>
    </Page>
  );
}
