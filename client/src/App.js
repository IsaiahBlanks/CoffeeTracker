import { useState } from 'react';
import './App.css';

const emptyBrew = {
  coffeeGrams: '',
  waterGrams: '',
  grindSetting: '',
  tastingNote: '',
};

const quantities = [
  { name: 'coffeeGrams', label: 'Coffee (g)' },
  { name: 'waterGrams', label: 'Water (g)' },
];

const saveError = 'Could not save your brew. Please try again.';

function App() {
  const [brew, setBrew] = useState(emptyBrew);
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  function changeField(event) {
    const { name, value } = event.target;
    setBrew((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function saveBrew(event) {
    event.preventDefault();
    if (isSaving) return;
    setFeedback(null);

    const payload = {
      coffeeGrams: Number(brew.coffeeGrams),
      waterGrams: Number(brew.waterGrams),
      grindSetting: brew.grindSetting.trim(),
      tastingNote: brew.tastingNote.trim(),
    };

    const errors = {};
    for (const { name } of quantities) {
      if (!Number.isFinite(payload[name]) || payload[name] <= 0) {
        errors[name] = 'Enter an amount greater than 0 g.';
      }
    }
    if (!payload.grindSetting) {
      errors.grindSetting = 'Enter your grind setting.';
    }
    setFieldErrors(errors);

    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      event.currentTarget.elements.namedItem(firstInvalidField).focus();
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch('/api/brews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (response.ok) {
        setBrew(emptyBrew);
        setFeedback({ text: 'Brew saved.', isError: false });
      } else {
        const result = await response.json().catch(() => null);
        setFeedback({ text: result?.error || saveError, isError: true });
      }
    } catch {
      setFeedback({ text: saveError, isError: true });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="brew-page">
      <section className="brew-card" aria-labelledby="brew-heading">
        <h1 id="brew-heading">Log an AeroPress brew</h1>
        <form onSubmit={saveBrew} noValidate>
          <fieldset className="brew-fields" disabled={isSaving}>
            <div className="brew-quantities">
              {quantities.map(({ name, label }) => (
                <div className="brew-field" key={name}>
                  <label htmlFor={name}>{label}</label>
                  <input
                    id={name}
                    name={name}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    required
                    value={brew[name]}
                    onChange={changeField}
                    aria-invalid={Boolean(fieldErrors[name])}
                    aria-describedby={fieldErrors[name] ? `${name}-error` : undefined}
                  />
                  {fieldErrors[name] && (
                    <p id={`${name}-error`} className="brew-error" role="alert">
                      {fieldErrors[name]}
                    </p>
                  )}
                </div>
              ))}
            </div>
            <div className="brew-field">
              <label htmlFor="grindSetting">Grind setting</label>
              <input
                id="grindSetting"
                name="grindSetting"
                type="text"
                maxLength={100}
                required
                value={brew.grindSetting}
                onChange={changeField}
                aria-invalid={Boolean(fieldErrors.grindSetting)}
                aria-describedby={fieldErrors.grindSetting ? 'grindSetting-error' : undefined}
              />
              {fieldErrors.grindSetting && (
                <p id="grindSetting-error" className="brew-error" role="alert">
                  {fieldErrors.grindSetting}
                </p>
              )}
            </div>
            <div className="brew-field">
              <label htmlFor="tastingNote">
                Tasting note <span className="brew-optional">(optional)</span>
              </label>
              <textarea
                id="tastingNote"
                name="tastingNote"
                rows={3}
                maxLength={2000}
                value={brew.tastingNote}
                onChange={changeField}
              />
            </div>
            <button className="brew-submit" type="submit">
              {isSaving ? 'Saving…' : 'Save brew'}
            </button>
          </fieldset>
          {feedback && (
            <p
              className={feedback.isError ? 'brew-feedback brew-error' : 'brew-feedback brew-success'}
              role={feedback.isError ? 'alert' : 'status'}
            >
              {feedback.text}
            </p>
          )}
        </form>
      </section>
    </main>
  );
}

export default App;
