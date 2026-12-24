import { Stamp } from '../components/Stamp';
import { ButtonLink, CalendarIcon, Page, Rule, TextLink } from '../components/ui';
import { partsOf, type Daily, type PassportStamp } from '../lib/api';
import { COMING_SOON, countryArt } from '../lib/countries';

export function Home({ daily, passport }: { daily: Daily; passport: PassportStamp[] }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const parts = partsOf(run);
  const collected = passport.flatMap((p) => {
    const a = countryArt(p.country_iso);
    return a ? [{ ...p, art: a }] : [];
  });

  return (
    <Page
      right={
        <span className="flex items-center gap-2 text-[17px] font-semibold">
          <CalendarIcon /> Today
        </span>
      }
    >
      <div className="screen flex-1">
        <div className="flex flex-col items-center gap-2 [grid-area:stamp]">
          <Rule className="text-[18px]">Today’s country</Rule>
          <Stamp art={art} parts={parts} started={!!run} className="stamp-size" />
        </div>

        <div className="flex flex-col gap-3 [grid-area:panel]">
          <h1 className="text-center text-[20px] font-bold min-[860px]:text-[28px]">
            {run?.finished ? `${daily.country} explored, ${run.score} of ${daily.questions}` : `${daily.questions} questions`}
          </h1>
          {run?.finished ? (
            <>
              <ButtonLink href="#/share">Share postcard</ButtonLink>
              <TextLink href="#/play/again">Play again for fun</TextLink>
            </>
          ) : (
            <ButtonLink href="#/play" className="text-[25px]">
              {run ? 'Carry on' : 'Play today'}
            </ButtonLink>
          )}

          <section aria-labelledby="collection" className="mt-1">
            <div className="flex items-center justify-between">
              <h2 id="collection" className="text-[19px] font-bold">
                Your collection
              </h2>
              <TextLink href="#/passport">See passport</TextLink>
            </div>
            <ul className="grid grid-cols-3 items-center gap-2">
              {collected.slice(0, 3).map((c) => (
                <li key={c.country_iso}>
                  <Stamp art={c.art} parts={c.parts} className="w-full" />
                </li>
              ))}
              {COMING_SOON.slice(0, 3 - Math.min(3, collected.length)).map((c) => (
                <li key={c.name}>
                  <img src={c.src} alt={`${c.name}, coming soon`} className="w-full faded" />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Page>
  );
}
