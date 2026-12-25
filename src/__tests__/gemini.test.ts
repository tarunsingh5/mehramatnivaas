import { afterEach, describe, expect, it, vi } from 'vitest';
import { suggestRatesWithGemini } from '../lib/gemini';
import type { Holiday, Prices } from '../types/booking';

const samplePrices: Prices = { basePrice: 200, weekendPrice: 275, holidayPrice: 350 };
const sampleHolidays: Holiday[] = [];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('suggestRatesWithGemini', () => {
  it('calls gemini-3.5-flash-lite with thinkingConfig medium and skips thought parts', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'Considering seasonal Tahoe demand...' },
                { text: JSON.stringify({ basePrice: 240, weekendPrice: 320, holidayPrice: 410 }) },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await suggestRatesWithGemini('pricing', 'test-key', samplePrices, sampleHolidays);

    expect(result).toEqual({ basePrice: 240, weekendPrice: 320, holidayPrice: 410 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toContain('models/gemini-3.5-flash-lite:generateContent');
    const body = JSON.parse(calledInit.body as string);
    expect(body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'medium' });
  });

  it('surfaces detailed API error messages on HTTP 402 responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 402,
      json: async () => ({
        error: {
          code: 402,
          message: 'Your prepayment credits are depleted.',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      suggestRatesWithGemini('pricing', 'test-key', samplePrices, sampleHolidays)
    ).rejects.toThrow('Gemini API (402): Your prepayment credits are depleted.');
  });
});
