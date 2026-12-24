import { MapGrid } from '../components/Board';
import { BrandLine, ButtonLink, Page, TextLink } from '../components/ui';
import { exploredBy, type Daily } from '../lib/api';
import { countryArt, NEXT_UP } from '../lib/countries';

export function Home({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;

  return (
    <Page tab="Today">
      <div className="screen" style={{ ['--rest' as string]: run?.finished ? '482px' : '450px' }}>
        <div className="map-box">
          <MapGrid art={art} explored={exploredBy(run)} teaser={run ? [] : art.teaser} />
        </div>
        <div className="flex flex-col gap-3">
          <div className="text-center">
            <BrandLine />
            <h1 className="font-serif text-[clamp(34px,10vw,42px)] leading-[1.08] font-bold min-[860px]:text-[52px]">{run?.finished ? `${daily.country} explored` : `Explore ${daily.country}`}</h1>
            <p className="mt-1 text-[18px]">
              {run?.finished ? `${run.score} of ${daily.questions} right, ${run.points} points` : `${daily.questions} questions. Open the map.`}
            </p>
          </div>
          {run?.finished ? (
            <>
              <ButtonLink href="#/share">Share postcard</ButtonLink>
              <TextLink href="#/play/again" className="-my-1.5">
                Play again for fun
              </TextLink>
            </>
          ) : (
            <ButtonLink href="#/play" className="text-[25px]">
              {run ? 'Carry on' : 'Play today'}
            </ButtonLink>
          )}
          <section aria-labelledby="next">
            <h2 id="next" className="mb-1.5 text-[17px] font-bold">
              Coming soon
            </h2>
            <ul className="grid grid-cols-3 gap-3">
              {NEXT_UP.map((c) => (
                <li key={c.name}>
                  <img src={c.src} alt={c.name} className="aspect-[3/2] w-full" />
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </Page>
  );
}
