import { useEffect, useState } from 'react';
import brewMethods from './brewMethods';
import brewOutcomes from './brewOutcomes';

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds} sec`;
  return `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}

function BrewEntry({ brew }) {
  const isEspresso = brew.method === 'espresso';
  const method = brewMethods[brew.method];

  return (
    <li className="brew-entry">
      <div className="brew-entry-heading">
        <div>
          <h2>{brew.coffeeName || method}</h2>
          {brew.coffeeName && <p className="brew-entry-method">{method}</p>}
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
    </li>
  );
}

function BrewHistory() {
  const [result, setResult] = useState({ status: 'loading' });
  const [request, setRequest] = useState(0);
  const [coffeeFilter, setCoffeeFilter] = useState(() => (
    new URLSearchParams(window.location.search).get('coffee') || ''
  ));

  function changeCoffeeFilter(event) {
    const coffeeId = event.target.value;
    const url = new URL(window.location.href);
    if (coffeeId) {
      url.searchParams.set('coffee', coffeeId);
    } else {
      url.searchParams.delete('coffee');
    }
    window.history.replaceState(null, '', url);
    setCoffeeFilter(coffeeId);
  }

  function reloadBrews() {
    setResult({ status: 'loading' });
    setRequest((current) => current + 1);
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadBrews() {
      try {
        const response = await fetch('/api/brews', { signal: controller.signal });
        if (!response.ok) throw new Error('Could not load brews');
        const { brews } = await response.json();
        if (!controller.signal.aborted) setResult({ status: 'loaded', brews });
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' });
      }
    }

    function refreshOnBackOrForward(event) {
      if (event.persisted) reloadBrews();
    }

    loadBrews();
    window.addEventListener('pageshow', refreshOnBackOrForward);
    return () => {
      controller.abort();
      window.removeEventListener('pageshow', refreshOnBackOrForward);
    };
  }, [request]);

  if (result.status === 'loading') return <p role="status">Loading brews…</p>;
  if (result.status === 'error') {
    return (
      <div className="brew-history-error">
        <p className="brew-error" role="alert">Could not load your brews.</p>
        <button className="brew-link-button" type="button" onClick={reloadBrews}>Try again</button>
      </div>
    );
  }
  if (result.brews.length === 0) return <p>No brews logged yet.</p>;

  const coffees = new Map(result.brews
    .filter(({ coffeeId }) => coffeeId != null)
    .map(({ coffeeId, coffeeName }) => [String(coffeeId), coffeeName]));
  const coffeeOptions = [...coffees].sort(([, first], [, second]) => first.localeCompare(second));
  const selectedCoffee = coffees.has(coffeeFilter) ? coffeeFilter : '';
  const visibleBrews = selectedCoffee
    ? result.brews.filter(({ coffeeId }) => String(coffeeId) === selectedCoffee)
    : result.brews;

  return (
    <>
      {coffeeOptions.length > 0 && (
        <div className="brew-field brew-history-filter">
          <label htmlFor="coffeeFilter">Filter by coffee</label>
          <select id="coffeeFilter" value={selectedCoffee} onChange={changeCoffeeFilter}>
            <option value="">All coffees</option>
            {coffeeOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
      )}
      <ul className="brew-history">
        {visibleBrews.map((brew) => <BrewEntry key={brew.id} brew={brew} />)}
      </ul>
    </>
  );
}

export default BrewHistory;
