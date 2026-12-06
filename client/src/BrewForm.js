import { useEffect, useState } from 'react';
import brewMethods from './brewMethods';
import brewOutcomes from './brewOutcomes';
import useBrewResource from './useBrewResource';

const emptyBrew = {
  coffeeId: '',
  coffeeName: '',
  coffeeGrams: '',
  waterGrams: '',
  yieldGrams: '',
  grindSetting: '',
  minutes: '',
  seconds: '',
  outcome: '',
  tastingNote: '',
};

const saveError = 'Could not save your brew. Please try again.';

function previousBrewSettings(recipe) {
  if (!recipe) return emptyBrew;

  return {
    ...emptyBrew,
    coffeeId: recipe.coffeeId?.toString() ?? '',
    coffeeGrams: recipe.coffeeGrams.toString(),
    waterGrams: recipe.waterGrams?.toString() ?? '',
    yieldGrams: recipe.yieldGrams?.toString() ?? '',
    grindSetting: recipe.grindSetting,
    minutes: recipe.durationSeconds == null ? '' : String(Math.floor(recipe.durationSeconds / 60)),
    seconds: recipe.durationSeconds == null ? '' : String(recipe.durationSeconds % 60),
  };
}

function FieldError({ name, error }) {
  if (!error) return null;
  return <p id={`${name}-error`} className="brew-error" role="alert">{error}</p>;
}

function NumberField({ name, label, value, onChange, error, step = 1, max, required, groupError }) {
  return (
    <div className="brew-field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type="number"
        inputMode={step === 'any' ? 'decimal' : 'numeric'}
        min="0"
        max={max}
        step={step}
        required={required}
        value={value}
        onChange={onChange}
        aria-invalid={Boolean(error || groupError)}
        aria-describedby={error ? `${name}-error` : groupError}
      />
      <FieldError name={name} error={error} />
    </div>
  );
}

function BrewForm({ recipe }) {
  const [method, setMethod] = useState(recipe?.method ?? 'aeropress');
  const [brew, setBrew] = useState(() => previousBrewSettings(recipe));
  const [coffees, setCoffees] = useState(null);
  const [coffeeLoadFailed, setCoffeeLoadFailed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const isEspresso = method === 'espresso';
  const liquidField = isEspresso ? 'yieldGrams' : 'waterGrams';
  const addingCoffee = brew.coffeeId === 'new' || coffees?.length === 0;
  const quantities = [
    { name: 'coffeeGrams', label: 'Coffee (g)' },
    { name: liquidField, label: isEspresso ? 'Beverage yield (g)' : 'Water (g)' },
  ];

  useEffect(() => {
    const controller = new AbortController();

    async function loadCoffees() {
      try {
        const response = await fetch('/api/coffees', { signal: controller.signal });
        if (!response.ok) throw new Error('Could not load coffees');
        const { coffees: savedCoffees } = await response.json();
        if (!controller.signal.aborted) setCoffees(savedCoffees);
      } catch {
        if (!controller.signal.aborted) {
          setCoffees(recipe?.coffeeId == null ? [] : [{ id: recipe.coffeeId, name: recipe.coffeeName }]);
          setCoffeeLoadFailed(true);
        }
      }
    }

    loadCoffees();
    return () => controller.abort();
  }, [recipe]);

  function changeField(event) {
    const { name, value } = event.target;
    setBrew((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({
      ...current,
      [name]: undefined,
      ...(name === 'minutes' || name === 'seconds' ? { duration: undefined } : {}),
    }));
  }

  async function saveBrew(event) {
    event.preventDefault();
    if (isSaving || coffees === null) return;
    setFeedback(null);

    const minutes = Number(brew.minutes);
    const seconds = Number(brew.seconds);
    const durationSeconds = minutes * 60 + seconds;
    const payload = {
      method,
      ...(addingCoffee ? { coffeeName: brew.coffeeName.trim() } : { coffeeId: Number(brew.coffeeId) }),
      coffeeGrams: Number(brew.coffeeGrams),
      [liquidField]: Number(brew[liquidField]),
      grindSetting: brew.grindSetting.trim(),
      durationSeconds,
      outcome: brew.outcome || null,
      tastingNote: brew.tastingNote.trim(),
    };

    const errors = {};
    if (addingCoffee && !payload.coffeeName) {
      errors.coffeeName = 'Enter a coffee or bag name.';
    } else if (!addingCoffee && !brew.coffeeId) {
      errors.coffeeId = 'Choose a coffee.';
    }
    for (const { name } of quantities) {
      if (!Number.isFinite(payload[name]) || payload[name] <= 0) {
        errors[name] = 'Enter an amount greater than 0 g.';
      }
    }
    if (!payload.grindSetting) {
      errors.grindSetting = 'Enter your grind setting.';
    }
    if (!Number.isSafeInteger(minutes) || minutes < 0) {
      errors.minutes = 'Enter a whole number of minutes.';
    }
    if (!Number.isInteger(seconds) || seconds < 0 || seconds > 59) {
      errors.seconds = 'Enter seconds from 0 to 59.';
    }
    if (!errors.minutes && !errors.seconds && (!Number.isSafeInteger(durationSeconds) || durationSeconds <= 0)) {
      errors.duration = 'Enter a brew time greater than zero.';
    }
    setFieldErrors(errors);

    const firstInvalidField = Object.keys(errors)[0];
    if (firstInvalidField) {
      const fieldToFocus = firstInvalidField === 'duration' ? 'minutes' : firstInvalidField;
      event.currentTarget.elements.namedItem(fieldToFocus).focus();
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
        let coffeeId = brew.coffeeId;
        if (addingCoffee) {
          const { coffee } = await response.json();
          setCoffees((current) => [...current.filter(({ id }) => id !== coffee.id), coffee]
            .sort((first, second) => first.name.localeCompare(second.name)));
          setCoffeeLoadFailed(false);
          coffeeId = String(coffee.id);
        }
        setBrew({ ...emptyBrew, coffeeId });
        setFeedback({ text: 'Brew saved.', isError: false, coffeeId });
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
    <form onSubmit={saveBrew} noValidate>
      <fieldset className="brew-fields" disabled={isSaving}>
        {coffees === null && <p className="brew-coffee-message" role="status">Loading coffees…</p>}
        {coffeeLoadFailed && (
          <p className="brew-coffee-message" role="status">Could not load the coffee list.</p>
        )}
        {coffees?.length > 0 && (
          <div className="brew-field">
            <label htmlFor="coffeeId">Coffee</label>
            <select
              id="coffeeId"
              name="coffeeId"
              value={brew.coffeeId}
              onChange={changeField}
              required
              aria-invalid={Boolean(fieldErrors.coffeeId)}
              aria-describedby={fieldErrors.coffeeId ? 'coffeeId-error' : undefined}
            >
              <option value="">Choose a coffee</option>
              {coffees.map((coffee) => <option key={coffee.id} value={coffee.id}>{coffee.name}</option>)}
              <option value="new">Add a coffee</option>
            </select>
            <FieldError name="coffeeId" error={fieldErrors.coffeeId} />
          </div>
        )}
        {addingCoffee && (
          <div className="brew-field">
            <label htmlFor="coffeeName">Coffee or bag name</label>
            <input
              id="coffeeName"
              name="coffeeName"
              maxLength={120}
              value={brew.coffeeName}
              onChange={changeField}
              required
              aria-invalid={Boolean(fieldErrors.coffeeName)}
              aria-describedby={fieldErrors.coffeeName ? 'coffeeName-error' : undefined}
            />
            <FieldError name="coffeeName" error={fieldErrors.coffeeName} />
          </div>
        )}
        <div className="brew-field">
          <label htmlFor="method">Brew method</label>
          <select id="method" value={method} onChange={(event) => setMethod(event.target.value)}>
            {Object.entries(brewMethods).map(([value, name]) => (
              <option key={value} value={value}>{name}</option>
            ))}
          </select>
        </div>
        <div className="brew-quantities">
          {quantities.map(({ name, label }) => (
            <NumberField
              key={name}
              name={name}
              label={label}
              value={brew[name]}
              onChange={changeField}
              error={fieldErrors[name]}
              step="any"
              required
            />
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
          <FieldError name="grindSetting" error={fieldErrors.grindSetting} />
        </div>
        <fieldset className="brew-time">
          <legend>Brew time</legend>
          <div className="brew-quantities">
            <NumberField
              name="minutes"
              label="Minutes"
              value={brew.minutes}
              onChange={changeField}
              error={fieldErrors.minutes}
              groupError={fieldErrors.duration ? 'duration-error' : undefined}
            />
            <NumberField
              name="seconds"
              label="Seconds"
              value={brew.seconds}
              onChange={changeField}
              error={fieldErrors.seconds}
              groupError={fieldErrors.duration ? 'duration-error' : undefined}
              max={59}
            />
          </div>
          <FieldError name="duration" error={fieldErrors.duration} />
        </fieldset>
        <div className="brew-field">
          <label htmlFor="outcome">Brew result <span className="brew-optional">(optional)</span></label>
          <select id="outcome" name="outcome" value={brew.outcome} onChange={changeField}>
            <option value="">Choose a result</option>
            {Object.entries(brewOutcomes).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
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
        <button className="brew-submit" type="submit" disabled={coffees === null}>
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
      {feedback?.coffeeId && (
        <a className="brew-coffee-history-link" href={`/coffees/${feedback.coffeeId}`}>
          View this coffee’s brews
        </a>
      )}
    </form>
  );
}

export function RepeatBrewForm({ brewId }) {
  const [result, reload] = useBrewResource(`/api/brews/${encodeURIComponent(brewId)}`);

  if (result.status === 'loaded') return <BrewForm recipe={result.data.brew} />;
  if (result.status === 'loading') return <p role="status">Loading recipe…</p>;

  return (
    <div className="brew-history-error">
      <p className="brew-error" role="alert">
        {result.status === 'missing' ? 'Saved brew not found.' : 'Could not load this recipe.'}
      </p>
      {result.status === 'error' && <button className="brew-link-button" type="button" onClick={reload}>Try again</button>}
      <a className="brew-coffee-history-link" href="/brews/new">Start a new brew</a>
    </div>
  );
}

export default BrewForm;
