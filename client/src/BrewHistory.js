import { useState } from 'react';
import BrewEntry from './BrewEntry';
import useBrewResource from './useBrewResource';

function BrewHistory() {
  const [result, reloadBrews] = useBrewResource('/api/brews', true);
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

  if (result.status === 'loading') return <p role="status">Loading brews…</p>;
  if (result.status !== 'loaded') {
    return (
      <div className="brew-history-error">
        <p className="brew-error" role="alert">Could not load your brews.</p>
        <button className="brew-link-button" type="button" onClick={reloadBrews}>Try again</button>
      </div>
    );
  }
  const { brews } = result.data;
  if (brews.length === 0) return <p>No brews logged yet.</p>;

  const coffees = new Map(brews
    .filter(({ coffeeId }) => coffeeId != null)
    .map(({ coffeeId, coffeeName }) => [String(coffeeId), coffeeName]));
  const coffeeOptions = [...coffees].sort(([, first], [, second]) => first.localeCompare(second));
  const selectedCoffee = coffees.has(coffeeFilter) ? coffeeFilter : '';
  const visibleBrews = selectedCoffee
    ? brews.filter(({ coffeeId }) => String(coffeeId) === selectedCoffee)
    : brews;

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
        {visibleBrews.map((brew) => <li key={brew.id}><BrewEntry brew={brew} /></li>)}
      </ul>
    </>
  );
}

export default BrewHistory;
