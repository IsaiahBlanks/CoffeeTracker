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

export default BrewPage;
