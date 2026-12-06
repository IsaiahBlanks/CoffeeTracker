import BrewForm from './BrewForm';
import BrewHistory from './BrewHistory';
import './App.css';

const logPage = { path: '/brews/new', title: 'Log a brew' };
const historyPage = { path: '/brews', title: 'Brew history' };

function BrewPage({ title, otherPage, children }) {
  return (
    <main className="brew-page">
      <section className="brew-card" aria-labelledby="brew-heading">
        {otherPage && (
          <nav className="brew-nav" aria-label="Coffee Tracker">
            <a href="/">Home</a>
            <a href={otherPage.path}>{otherPage.title}</a>
          </nav>
        )}
        <h1 id="brew-heading">{title}</h1>
        {children}
      </section>
    </main>
  );
}

function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  if (path === logPage.path) {
    return (
      <BrewPage title={logPage.title} otherPage={historyPage}>
        <BrewForm />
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
