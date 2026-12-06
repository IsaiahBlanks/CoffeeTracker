import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

const originalFetch = global.fetch;
const brewRequests = jest.fn();

beforeEach(() => {
  brewRequests.mockReset();
  global.fetch = jest.fn((url, options) => {
    if (url === '/api/coffees') {
      return Promise.resolve({ ok: true, json: async () => ({ coffees: [{ id: 5, name: 'House roast' }] }) });
    }
    return brewRequests(url, options);
  });
  window.history.replaceState(null, '', '/brews/new');
});

afterEach(() => {
  global.fetch = originalFetch;
});

async function enterBrew({
  coffee = '18.5', liquid = '210', grind = '32 clicks', note = '', minutes = '2', seconds = '15',
  bagName, outcome = '',
} = {}) {
  const coffeePicker = await screen.findByLabelText('Coffee', { exact: true });
  fireEvent.change(coffeePicker, { target: { value: bagName ? 'new' : '5' } });
  if (bagName) fireEvent.change(screen.getByLabelText('Coffee or bag name'), { target: { value: bagName } });
  fireEvent.change(screen.getByLabelText('Coffee (g)'), { target: { value: coffee } });
  const liquidInput = screen.queryByLabelText('Water (g)') || screen.getByLabelText('Beverage yield (g)');
  fireEvent.change(liquidInput, { target: { value: liquid } });
  fireEvent.change(screen.getByLabelText(/grind setting/i), { target: { value: grind } });
  fireEvent.change(screen.getByLabelText('Minutes'), { target: { value: minutes } });
  fireEvent.change(screen.getByLabelText('Seconds'), { target: { value: seconds } });
  fireEvent.change(screen.getByLabelText(/brew result/i), { target: { value: outcome } });
  fireEvent.change(screen.getByLabelText(/tasting note/i), { target: { value: note } });
}

test('saves a new coffee, duration, and outcome and links to the coffee history', async () => {
  brewRequests.mockResolvedValue({ ok: true, json: async () => ({ coffee: { id: 7, name: 'Kenya bag' } }) });
  render(<App />);
  await enterBrew({ bagName: 'Kenya bag', note: 'Citrus and honey', outcome: 'getting-close' });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(brewRequests).toHaveBeenCalledTimes(1);
  const [url, request] = brewRequests.mock.calls[0];
  expect(url).toBe('/api/brews');
  expect(request.method).toBe('POST');
  expect(request.headers).toEqual({ 'Content-Type': 'application/json' });
  expect(JSON.parse(request.body)).toEqual({
    method: 'aeropress',
    coffeeName: 'Kenya bag',
    coffeeGrams: 18.5,
    waterGrams: 210,
    grindSetting: '32 clicks',
    durationSeconds: 135,
    outcome: 'getting-close',
    tastingNote: 'Citrus and honey',
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Brew saved.');
  expect(screen.getByLabelText('Coffee (g)')).toHaveValue(null);
  expect(screen.getByLabelText('Coffee', { exact: true })).toHaveValue('7');
  expect(screen.getByRole('link', { name: 'View this coffee’s brews' })).toHaveAttribute('href', '/coffees/7');
});

test('opens the homepage with links to logging and history', () => {
  window.history.replaceState(null, '', '/');
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Coffee Tracker' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Log a brew' })).toHaveAttribute('href', '/brews/new');
  expect(screen.getByRole('link', { name: 'Brew history' })).toHaveAttribute('href', '/brews');
});

test('saves espresso using beverage yield and keeps the selected method', async () => {
  brewRequests.mockResolvedValue({ ok: true });
  render(<App />);
  const method = screen.getByLabelText('Brew method');
  expect(within(method).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'AeroPress', 'Espresso', 'Pour-over', 'French press',
  ]);

  fireEvent.change(method, { target: { value: 'espresso' } });
  expect(screen.queryByLabelText('Water (g)')).not.toBeInTheDocument();
  await enterBrew({ liquid: '0', minutes: '', seconds: '28' });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));
  expect(screen.getByLabelText('Beverage yield (g)')).toHaveAccessibleDescription('Enter an amount greater than 0 g.');
  expect(brewRequests).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Beverage yield (g)'), { target: { value: '37.5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));
  expect(JSON.parse(brewRequests.mock.calls[0][1].body)).toEqual({
    method: 'espresso',
    coffeeId: 5,
    coffeeGrams: 18.5,
    yieldGrams: 37.5,
    grindSetting: '32 clicks',
    durationSeconds: 28,
    outcome: null,
    tastingNote: '',
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Brew saved.');
  expect(method).toHaveValue('espresso');
});

test.each([
  ['coffee', '', 'Coffee (g)'],
  ['coffee', '0', 'Coffee (g)'],
  ['liquid', '-2', 'Water (g)'],
])('blocks invalid %s quantity %j', async (field, value, fieldLabel) => {
  render(<App />);
  await enterBrew({ [field]: value });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(brewRequests).not.toHaveBeenCalled();
  const invalidInput = screen.getByLabelText(fieldLabel);
  expect(invalidInput).toHaveFocus();
  expect(invalidInput).toHaveAccessibleDescription('Enter an amount greater than 0 g.');
});

test.each([
  ['0', '0', 'Enter a brew time greater than zero.'],
  ['0', '60', 'Enter seconds from 0 to 59.'],
])('blocks invalid brew time of %s minutes and %s seconds', async (minutes, seconds, message) => {
  render(<App />);
  await enterBrew({ minutes, seconds });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));
  expect(screen.getByRole('alert')).toHaveTextContent(message);
  expect(brewRequests).not.toHaveBeenCalled();
});

test('shows the server error and keeps the brew available to retry', async () => {
  brewRequests.mockResolvedValue({
    ok: false,
    json: async () => ({ error: 'Could not save your brew. Please try again.' }),
  });
  render(<App />);
  await enterBrew();
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your brew. Please try again.');
  expect(screen.getByLabelText('Coffee (g)')).toHaveValue(18.5);
  expect(screen.getByRole('button', { name: 'Save brew' })).toBeEnabled();
});

test('shows an error when the server cannot be reached', async () => {
  brewRequests.mockRejectedValue(new Error('Network error'));
  render(<App />);
  await enterBrew();
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your brew. Please try again.');
});

test('shows saved brews and filters the attempts for each coffee', async () => {
  window.history.replaceState(null, '', '/brews');
  const espresso = {
    id: 4, method: 'espresso', coffeeGrams: 18, yieldGrams: 36, grindSetting: '5',
    coffeeId: 5, coffeeName: 'House roast', durationSeconds: 28, outcome: 'dialed-in',
    tastingNote: 'Dark chocolate', loggedAt: '2026-12-06T15:00:00Z',
  };
  const aeropress = {
    id: 3, method: 'aeropress', coffeeGrams: 17, waterGrams: 210, grindSetting: '32',
    tastingNote: null, loggedAt: '2026-12-05T15:00:00Z',
  };
  const poured = { ...aeropress, id: 2, method: 'pour-over', coffeeId: 5, coffeeName: 'House roast', durationSeconds: 135 };
  const frenchPress = { ...aeropress, id: 1, method: 'french-press', coffeeId: 6, coffeeName: 'Kenya bag' };
  brewRequests.mockResolvedValue({ ok: true, json: async () => ({ brews: [espresso, aeropress, poured, frenchPress] }) });
  render(<App />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading brews');
  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

  const [first, second] = await screen.findAllByRole('listitem');
  expect(within(first).getByRole('link', { name: 'House roast' })).toHaveAttribute('href', '/coffees/5');
  expect(first).toHaveTextContent('Espresso');
  expect(first).toHaveTextContent('Yield36 g');
  expect(first).toHaveTextContent('28 sec');
  expect(first).toHaveTextContent('Dialed in');
  expect(first).toHaveTextContent('Dark chocolate');
  expect(first.querySelector('time')).toHaveAttribute('datetime', espresso.loggedAt);
  expect(second).toHaveTextContent('AeroPress');
  expect(second).toHaveTextContent('Water210 g');
  fireEvent.change(screen.getByLabelText('Filter by coffee'), { target: { value: '5' } });
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getAllByRole('heading', { level: 2, name: 'House roast' })).toHaveLength(2);
  expect(screen.queryByText('AeroPress')).not.toBeInTheDocument();
  expect(screen.getByText('2 min 15 sec')).toBeInTheDocument();
  expect(window.location.search).toBe('?coffee=5');
});

test('can retry loading history and shows an empty state', async () => {
  window.history.replaceState(null, '', '/brews');
  brewRequests
    .mockRejectedValueOnce(new Error('Network error'))
    .mockResolvedValueOnce({ ok: true, json: async () => ({ brews: [] }) });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your brews.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No brews logged yet.')).toBeInTheDocument();
});

const previousEspresso = {
  id: 7,
  method: 'espresso',
  coffeeId: 5,
  coffeeName: 'House roast',
  coffeeGrams: 18.5,
  waterGrams: null,
  yieldGrams: 37,
  grindSetting: '5',
  durationSeconds: 29,
  outcome: 'getting-close',
  tastingNote: 'A bit sharp',
  loggedAt: '2026-12-06T15:00:00Z',
};

test('shows the latest recipe and earlier attempts on the coffee page', async () => {
  window.history.replaceState(null, '', '/coffees/5');
  const earlier = { ...previousEspresso, id: 6, grindSetting: '6', outcome: 'needs-adjustment', tastingNote: 'Sour' };
  brewRequests.mockResolvedValue({
    ok: true, json: async () => ({ coffee: { id: 5, name: 'House roast' }, brews: [previousEspresso, earlier] }),
  });
  render(<App />);

  expect(await screen.findByRole('heading', { level: 1, name: 'House roast' })).toBeInTheDocument();
  const latest = within(screen.getByRole('region', { name: 'Latest recipe' }));
  expect(latest.getByText('29 sec')).toBeInTheDocument();
  expect(latest.getByRole('link', { name: 'Brew again' })).toHaveAttribute('href', '/brews/new?repeat=7');
  expect(within(screen.getByRole('region', { name: 'Earlier attempts' })).getByText('Sour')).toBeInTheDocument();
  expect(brewRequests).toHaveBeenCalledWith('/api/coffees/5', expect.anything());
});

test('Brew again prefills the selected recipe and lets the new attempt be saved separately', async () => {
  window.history.replaceState(null, '', '/brews/new?repeat=7');
  brewRequests
    .mockResolvedValueOnce({ ok: true, json: async () => ({ brew: previousEspresso }) })
    .mockResolvedValueOnce({ ok: true });
  render(<App />);

  expect(await screen.findByLabelText('Coffee', { exact: true })).toHaveValue('5');
  expect(screen.getByLabelText('Brew method')).toHaveValue('espresso');
  expect(screen.getByLabelText('Coffee (g)')).toHaveValue(18.5);
  expect(screen.getByLabelText('Beverage yield (g)')).toHaveValue(37);
  expect(screen.getByLabelText('Grind setting')).toHaveValue('5');
  expect(screen.getByLabelText('Minutes')).toHaveValue(0);
  expect(screen.getByLabelText('Seconds')).toHaveValue(29);
  expect(screen.getByLabelText(/brew result/i)).toHaveValue('');
  expect(screen.getByLabelText(/tasting note/i)).toHaveValue('');
  expect(brewRequests).toHaveBeenCalledTimes(1);

  fireEvent.change(screen.getByLabelText('Grind setting'), { target: { value: '4' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));
  const [url, request] = brewRequests.mock.calls[1];
  expect(url).toBe('/api/brews');
  expect(JSON.parse(request.body)).toEqual({
    method: 'espresso',
    coffeeId: 5,
    coffeeGrams: 18.5,
    yieldGrams: 37,
    grindSetting: '4',
    durationSeconds: 29,
    outcome: null,
    tastingNote: '',
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Brew saved.');
});

test('a missing recipe offers a blank brew form', async () => {
  window.history.replaceState(null, '', '/brews/new?repeat=999');
  brewRequests.mockResolvedValue({ ok: false, status: 404 });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Saved brew not found.');
  expect(screen.getByRole('link', { name: 'Start a new brew' })).toHaveAttribute('href', '/brews/new');
  expect(screen.queryByRole('button', { name: 'Save brew' })).not.toBeInTheDocument();
});
