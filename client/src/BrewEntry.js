import brewMethods from './brewMethods';
import brewOutcomes from './brewOutcomes';

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds} sec`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}

function BrewEntry({ brew, linkCoffee = true }) {
  const isEspresso = brew.method === 'espresso';
  const method = brewMethods[brew.method];
  const hasCoffeeLink = linkCoffee && brew.coffeeId != null;
  const Heading = linkCoffee ? 'h2' : 'h3';

  return (
    <article className="brew-entry">
      <div className="brew-entry-heading">
        <div>
          <Heading>
            {hasCoffeeLink ? <a href={`/coffees/${brew.coffeeId}`}>{brew.coffeeName}</a> : method}
          </Heading>
          {hasCoffeeLink && <p className="brew-entry-method">{method}</p>}
        </div>
        <time dateTime={brew.loggedAt}>{dateTime.format(new Date(brew.loggedAt))}</time>
      </div>
      <dl className="brew-measurements">
        <div>
          <dt>Coffee</dt>
          <dd>{brew.coffeeGrams} g</dd>
        </div>
        <div>
          <dt>{isEspresso ? 'Yield' : 'Water'}</dt>
          <dd>{isEspresso ? brew.yieldGrams : brew.waterGrams} g</dd>
        </div>
        <div>
          <dt>Grind</dt>
          <dd>{brew.grindSetting}</dd>
        </div>
        {brew.durationSeconds != null && (
          <div>
            <dt>Brew time</dt>
            <dd>{formatDuration(brew.durationSeconds)}</dd>
          </div>
        )}
        {brew.outcome && (
          <div>
            <dt>Result</dt>
            <dd>{brewOutcomes[brew.outcome]}</dd>
          </div>
        )}
      </dl>
      {brew.tastingNote && <p className="brew-tasting-note">{brew.tastingNote}</p>}
    </article>
  );
}

export default BrewEntry;
