import { Board } from '../components/Board';
import { BrandLine, ButtonLink, CalendarIcon, Page, Rule, TextLink } from '../components/ui';
import { exploredBy, stampsOf, type Daily, type PassportCountry } from '../lib/api';
import { COMING_SOON, countryArt } from '../lib/countries';

const dayMonth = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

export function Home({ daily, passport }: { daily: Daily; passport: PassportCountry[] }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const held = passport.find((p) => p.country_iso === daily.country_iso)?.stamps ?? stampsOf(run);

  return (
    <Page
      tab="Today"
      right={
        <span className="flex items-center gap-2 text-[17px] font-semibold">
          <CalendarIcon /> {dayMonth()}
        </span>
      }
    >
      <div className="screen flex-1">
        <div className="flex flex-col items-center gap-2 [grid-area:map]">
          <Rule className="text-[18px]">Today’s country</Rule>
          <Board art={art} explored={exploredBy(run)} counts={held} />
        </div>

        <div className="flex flex-col gap-3 [grid-area:panel]">
          <div className="text-center">
            <BrandLine />
            <h1 className="font-serif text-[30px] leading-tight font-bold min-[860px]:text-[44px]">{run?.finished ? `${daily.country} explored` : `Explore ${daily.country}`}</h1>
            <p className="mt-0.5 text-[17px] text-navy-soft">
              {run?.finished ? `${run.score} of ${daily.questions} right, ${run.points} points` : `${daily.questions} questions. Rarer answers earn rarer stamps.`}
            </p>
          </div>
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

          <section aria-labelledby="next" className="mt-2">
            <h2 id="next" className="mb-1.5 text-[17px] font-bold">
              Coming soon
            </h2>
            <ul className="grid grid-cols-3 items-center gap-2">
              {COMING_SOON.slice(0, 3).map((c) => (
                <li key={c.name}>
                  <img src={c.src} alt={c.name} className="faded w-full" />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Page>
  );
}
