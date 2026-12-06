import BrewEntry from './BrewEntry';
import BrewPage from './BrewPage';
import useBrewResource from './useBrewResource';

function CoffeeBag({ coffeeId, historyPage }) {
  const [result, reload] = useBrewResource(`/api/coffees/${coffeeId}`, true);

  if (result.status !== 'loaded') {
    return (
      <BrewPage title="Coffee bag" otherPage={historyPage}>
        {result.status === 'loading' && <p role="status">Loading coffee bag…</p>}
        {result.status === 'missing' && <p role="alert">Coffee bag not found.</p>}
        {result.status === 'error' && (
          <div className="brew-history-error">
            <p className="brew-error" role="alert">Could not load this coffee bag.</p>
            <button className="brew-link-button" type="button" onClick={reload}>Try again</button>
          </div>
        )}
      </BrewPage>
    );
  }

  const { coffee, brews } = result.data;
  const [latest, ...earlierBrews] = brews;
  return (
    <BrewPage title={coffee.name} otherPage={historyPage}>
      {latest ? (
        <section className="coffee-bag-section" aria-labelledby="latest-recipe">
          <div className="coffee-bag-heading">
            <h2 id="latest-recipe">Latest recipe</h2>
            <a className="brew-submit" href={`/brews/new?repeat=${latest.id}`}>Brew again</a>
          </div>
          <BrewEntry brew={latest} linkCoffee={false} />
        </section>
      ) : (
        <p>No brews logged for this coffee yet.</p>
      )}
      {earlierBrews.length > 0 && (
        <section className="coffee-bag-section" aria-labelledby="earlier-attempts">
          <h2 id="earlier-attempts">Earlier attempts</h2>
          <ul className="brew-history">
            {earlierBrews.map((brew) => <li key={brew.id}><BrewEntry brew={brew} linkCoffee={false} /></li>)}
          </ul>
        </section>
      )}
    </BrewPage>
  );
}

export default CoffeeBag;
