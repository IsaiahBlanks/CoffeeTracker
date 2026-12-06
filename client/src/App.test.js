import { fireEvent, render, screen, within } from '@testing-library/react';
import App from './App';

const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = jest.fn();
  window.history.replaceState(null, '', '/brews/new');
});

afterEach(() => {
  global.fetch = originalFetch;
});

function enterBrew({ coffee = '18.5', liquid = '210', grind = '32 clicks', note = '' } = {}) {
  fireEvent.change(screen.getByLabelText('Coffee (g)'), { target: { value: coffee } });
  const liquidInput = screen.queryByLabelText('Water (g)') || screen.getByLabelText('Beverage yield (g)');
  fireEvent.change(liquidInput, { target: { value: liquid } });
  fireEvent.change(screen.getByLabelText(/grind setting/i), { target: { value: grind } });
  fireEvent.change(screen.getByLabelText(/tasting note/i), { target: { value: note } });
}

test('sends the entered brew and confirms that it was saved', async () => {
  global.fetch.mockResolvedValue({ ok: true });
  render(<App />);
  enterBrew({ note: 'Citrus and honey' });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(global.fetch).toHaveBeenCalledTimes(1);
  const [url, request] = global.fetch.mock.calls[0];
  expect(url).toBe('/api/brews');
  expect(request.method).toBe('POST');
  expect(request.headers).toEqual({ 'Content-Type': 'application/json' });
  expect(JSON.parse(request.body)).toEqual({
    method: 'aeropress',
    coffeeGrams: 18.5,
    waterGrams: 210,
    grindSetting: '32 clicks',
    tastingNote: 'Citrus and honey',
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Brew saved.');
  expect(screen.getByLabelText('Coffee (g)')).toHaveValue(null);
});

test('opens the homepage with links to logging and history', () => {
  window.history.replaceState(null, '', '/');
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Coffee Tracker' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Log a brew' })).toHaveAttribute('href', '/brews/new');
  expect(screen.getByRole('link', { name: 'Brew history' })).toHaveAttribute('href', '/brews');
});

test('saves espresso using beverage yield and keeps the selected method', async () => {
  global.fetch.mockResolvedValue({ ok: true });
  render(<App />);
  const method = screen.getByLabelText('Brew method');
  expect(within(method).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'AeroPress', 'Espresso', 'Pour-over', 'French press',
  ]);

  fireEvent.change(method, { target: { value: 'espresso' } });
  expect(screen.queryByLabelText('Water (g)')).not.toBeInTheDocument();
  enterBrew({ liquid: '0' });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));
  expect(screen.getByLabelText('Beverage yield (g)')).toHaveAccessibleDescription('Enter an amount greater than 0 g.');
  expect(global.fetch).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Beverage yield (g)'), { target: { value: '37.5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));
  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    method: 'espresso',
    coffeeGrams: 18.5,
    yieldGrams: 37.5,
    grindSetting: '32 clicks',
    tastingNote: '',
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Brew saved.');
  expect(method).toHaveValue('espresso');
});

test.each([
  ['coffee', '', 'Coffee (g)'],
  ['coffee', '0', 'Coffee (g)'],
  ['liquid', '-2', 'Water (g)'],
])('blocks invalid %s quantity %j', (field, value, fieldLabel) => {
  render(<App />);
  enterBrew({ [field]: value });
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(global.fetch).not.toHaveBeenCalled();
  const invalidInput = screen.getByLabelText(fieldLabel);
  expect(invalidInput).toHaveFocus();
  expect(invalidInput).toHaveAccessibleDescription('Enter an amount greater than 0 g.');
});

test('shows the server error and keeps the brew available to retry', async () => {
  global.fetch.mockResolvedValue({
    ok: false,
    json: async () => ({ error: 'Could not save your brew. Please try again.' }),
  });
  render(<App />);
  enterBrew();
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your brew. Please try again.');
  expect(screen.getByLabelText('Coffee (g)')).toHaveValue(18.5);
  expect(screen.getByRole('button', { name: 'Save brew' })).toBeEnabled();
});

test('shows an error when the server cannot be reached', async () => {
  global.fetch.mockRejectedValue(new Error('Network error'));
  render(<App />);
  enterBrew();
  fireEvent.click(screen.getByRole('button', { name: 'Save brew' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not save your brew. Please try again.');
});

test('shows saved brews with the measurements for each method', async () => {
  window.history.replaceState(null, '', '/brews');
  const espresso = {
    id: 2, method: 'espresso', coffeeGrams: 18, yieldGrams: 36, grindSetting: '5',
    tastingNote: 'Dark chocolate', loggedAt: '2026-12-06T15:00:00Z',
  };
  const aeropress = {
    id: 1, method: 'aeropress', coffeeGrams: 17, waterGrams: 210, grindSetting: '32',
    tastingNote: null, loggedAt: '2026-12-05T15:00:00Z',
  };
  global.fetch.mockResolvedValue({ ok: true, json: async () => ({ brews: [espresso, aeropress] }) });
  render(<App />);
  expect(screen.getByRole('status')).toHaveTextContent('Loading brews');
  expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');

  const [first, second] = await screen.findAllByRole('listitem');
  expect(first).toHaveTextContent('Espresso');
  expect(first).toHaveTextContent('Yield36 g');
  expect(first).toHaveTextContent('Dark chocolate');
  expect(first.querySelector('time')).toHaveAttribute('datetime', espresso.loggedAt);
  expect(second).toHaveTextContent('AeroPress');
  expect(second).toHaveTextContent('Water210 g');
});

test('can retry loading history and shows an empty state', async () => {
  window.history.replaceState(null, '', '/brews');
  global.fetch
    .mockRejectedValueOnce(new Error('Network error'))
    .mockResolvedValueOnce({ ok: true, json: async () => ({ brews: [] }) });
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your brews.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No brews logged yet.')).toBeInTheDocument();
});
