import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = jest.fn();
});

afterEach(() => {
  global.fetch = originalFetch;
});

function enterBrew({ coffee = '18.5', water = '210', grind = '32 clicks', note = '' } = {}) {
  fireEvent.change(screen.getByLabelText('Coffee (g)'), { target: { value: coffee } });
  fireEvent.change(screen.getByLabelText('Water (g)'), { target: { value: water } });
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
    coffeeGrams: 18.5,
    waterGrams: 210,
    grindSetting: '32 clicks',
    tastingNote: 'Citrus and honey',
  });
  expect(await screen.findByRole('status')).toHaveTextContent('Brew saved.');
  expect(screen.getByLabelText('Coffee (g)')).toHaveValue(null);
});

test.each([
  ['coffee', '', 'Coffee (g)'],
  ['coffee', '0', 'Coffee (g)'],
  ['water', '-2', 'Water (g)'],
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
