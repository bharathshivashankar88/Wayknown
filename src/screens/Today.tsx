import { MapGrid } from '../components/Board';
import { Countdown } from '../components/Countdown';
import { ButtonLink, ClockIcon, Heading, Page, TextLink } from '../components/ui';
import { at, exploredBy, type Daily } from '../lib/api';
import { countryArt, LEVELS } from '../lib/countries';
import { COLUMNS, ROWS } from '../lib/grid';

/** A country before its questions: today's, or one of the open ones. */
export function Today({ daily }: { daily: Daily }) {
  const art = countryArt(daily.country_iso)!;
  const { run } = daily;
  const done = !!run?.finished;
  const explored = exploredBy(run);
  const open = run ? explored.length * COLUMNS : art.teaser.length;
  const best = Math.max(0, ...(run?.questions.map((q) => q.stamp ?? 0) ?? []));
  const stamp = art.stamps[Math.max(best, 1) - 1];

  return (
    <Page tab={daily.pack ? 'Home' : 'Today'}>
      <div className="journey">
        <div className="journey-bar">
          <span className="font-serif text-[clamp(17px,4.6vw,20px)] font-bold">{daily.pack ? 'Open journey' : 'Today’s journey'}</span>
          <span className="h-px flex-1 bg-gold" />
          {daily.pack ? (
            <span>{!done ? 'Five questions' : daily.left ? 'More tomorrow' : 'All played'}</span>
          ) : (
            <span className="flex items-center gap-1.5">
              <ClockIcon />
              <span>
                <Countdown short /> left
              </span>
            </span>
          )}
        </div>
        <div className="journey-title">
          <Heading>{done ? `${daily.country} explored` : `Explore ${daily.country}`}</Heading>
          <p className="text-[clamp(16px,4.6vw,20px)] text-navy-soft">{done ? `${run.score} of ${daily.questions} right, ${run.points} points` : (daily.theme ?? 'Bring the map back to life.')}</p>
        </div>
        <div className="journey-map">
          <div className="map-box">
            <MapGrid art={art} explored={explored} teaser={run ? [] : art.teaser} />
          </div>
          <p className="ruled">
            {open} of {COLUMNS * ROWS} tiles revealed
          </p>
        </div>
        <div className="journey-go">
          <div className="frame collect">
            <div>
              <p className="font-serif text-[clamp(20px,5.8vw,26px)] leading-tight font-bold">{best ? `${LEVELS[best - 1].name} stamp` : 'Collect a stamp'}</p>
              <p className="text-[16px] text-navy-soft">{best ? stamp.name : 'Common to Legendary'}</p>
            </div>
            <img src={stamp.small} alt="" className="collect-stamp" />
          </div>
          {done ? (
            <>
              {daily.pack && <p className="text-center text-[17px]">{daily.left ? `Five new questions about ${daily.country} tomorrow.` : `You’ve played every set for ${daily.country}. More are on the way.`}</p>}
              <ButtonLink href={at(daily, 'share')}>Dare a friend</ButtonLink>
              <TextLink href={daily.pack ? '#/ranking/world' : '#/play/again'}>{daily.pack ? 'See the World ranking' : 'Play again for fun'}</TextLink>
            </>
          ) : (
            <>
              <ButtonLink href={at(daily, 'play')} className="text-[25px]">
                {run ? 'Carry on' : daily.pack ? 'Start' : 'Play today'}
              </ButtonLink>
              <p className="text-center text-[16px] text-navy-soft">
                {daily.questions} questions, 2 tries each. Rare stamps need an answer within 20 seconds.
              </p>
            </>
          )}
        </div>
      </div>
    </Page>
  );
}
