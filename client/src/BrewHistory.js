import { useEffect, useState } from 'react';
import brewMethods from './brewMethods';

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function BrewEntry({ brew }) {
  const isEspresso = brew.method === 'espresso';

  return (
    <li className="brew-entry">
      <div className="brew-entry-heading">
        <h2>{brewMethods[brew.method]}</h2>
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
      </dl>
      {brew.tastingNote && <p className="brew-tasting-note">{brew.tastingNote}</p>}
    </li>
  );
}

function BrewHistory() {
  const [result, setResult] = useState({ status: 'loading' });
  const [request, setRequest] = useState(0);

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

  return (
    <ul className="brew-history">
      {result.brews.map((brew) => <BrewEntry key={brew.id} brew={brew} />)}
    </ul>
  );
}

export default BrewHistory;
