import { MapGrid } from '../components/Board';
import { BrandLine, ButtonLink, Page, TextLink } from '../components/ui';
import { exploredBy, type Daily } from '../lib/api';
import { countryArt } from '../lib/countries';

/** Today's country: the whole map, and the way into the questions. */
export function Today({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;

  return (
    <Page tab="Today">
      <div className="screen" style={{ ['--rest' as string]: run?.finished ? '392px' : '346px' }}>
        <div className="map-box">
          <MapGrid art={art} explored={exploredBy(run)} teaser={run ? [] : art.teaser} />
        </div>
        <div className="flex flex-col gap-3 min-[860px]:gap-5">
          <div className="text-center">
            <BrandLine />
            <h1 className="font-serif text-[clamp(34px,10vw,42px)] leading-[1.08] font-bold min-[860px]:text-[52px]">{run?.finished ? `${daily.country} explored` : `Explore ${daily.country}`}</h1>
            <p className="mt-1 text-[clamp(16px,4.3vw,18px)] text-balance min-[860px]:text-[20px]">
              {run?.finished ? `${run.score} of ${daily.questions} right, ${run.points} points` : `The map has lost its colours. ${daily.questions} answers bring them back.`}
            </p>
          </div>
          {run?.finished ? (
            <>
              <ButtonLink href="#/share">Share your stamp</ButtonLink>
              <TextLink href="#/play/again" className="-my-1.5">
                Play again for fun
              </TextLink>
            </>
          ) : (
            <ButtonLink href="#/play" className="text-[25px]">
              {run ? 'Carry on' : 'Play today'}
            </ButtonLink>
          )}
        </div>
      </div>
    </Page>
  );
}
