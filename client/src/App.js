import BrewForm, { RepeatBrewForm } from './BrewForm';
import BrewHistory from './BrewHistory';
import BrewPage from './BrewPage';
import CoffeeBag from './CoffeeBag';
import './App.css';

const logPage = { path: '/brews/new', title: 'Log a brew' };
const historyPage = { path: '/brews', title: 'Brew history' };

function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === logPage.path) {
    const repeatId = new URLSearchParams(window.location.search).get('repeat');
    return (
      <BrewPage title={repeatId ? 'Brew again' : logPage.title} otherPage={historyPage}>
        {repeatId ? <RepeatBrewForm brewId={repeatId} /> : <BrewForm />}
      </BrewPage>
    );
  }
  if (path === historyPage.path) {
    return (
      <BrewPage title={historyPage.title} otherPage={logPage}>
        <BrewHistory />
      </BrewPage>
    );
  }
  const coffeePath = path.match(/^\/coffees\/([1-9]\d*)$/);
  if (coffeePath) {
    return <CoffeeBag coffeeId={coffeePath[1]} historyPage={historyPage} />;
  }
  return (
    <BrewPage title="Coffee Tracker">
      <nav className="brew-home-actions" aria-label="Coffee Tracker">
        <a className="brew-submit" href={logPage.path}>{logPage.title}</a>
        <a className="brew-link-button" href={historyPage.path}>{historyPage.title}</a>
      </nav>
    </BrewPage>
  );
}

export default App;
