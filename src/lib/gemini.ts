import type {
  AiComparableSuggestion,
  AiPricingSuggestion,
  Holiday,
  Prices,
} from '../types/booking';

export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_MODEL_LABEL = 'Gemini 3.5 Flash-Lite';

export async function suggestRatesWithGemini(
  type: 'pricing' | 'comparables',
  apiKey: string,
  prices: Prices,
  holidays: Holiday[]
): Promise<AiPricingSuggestion | AiComparableSuggestion> {
  const nextMonthDate = new Date();
  nextMonthDate.setDate(1);
  nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
  const monthName = nextMonthDate.toLocaleString('default', { month: 'long' });
  const year = nextMonthDate.getFullYear();

  const holidaysThisMonth = holidays
    .filter((h) => h.date.getMonth() === nextMonthDate.getMonth())
    .map((h) => h.name)
    .join(', ');

  const prompt =
    type === 'pricing'
      ? `You are a pricing expert for a vacation rental cabin in South Lake Tahoe, California.
Suggest optimal nightly rates FOR OUR PROPERTY for ${monthName} ${year}.
Our current prices are: Base: $${prices.basePrice}, Weekend: $${prices.weekendPrice}, Holiday: $${prices.holidayPrice}.
Official holidays this month: ${holidaysThisMonth || 'None'}.
Return only a JSON object with keys "basePrice", "weekendPrice", and "holidayPrice".`
      : `You are a market analyst for vacation rentals in South Lake Tahoe, California.
Suggest typical MARKET rates for COMPARABLE properties for ${monthName} ${year}.
Official holidays this month: ${holidaysThisMonth || 'None'}.
Return only a JSON object with keys "weekday", "weekend", and "holiday".`;

  const responseSchema =
    type === 'pricing'
      ? {
          type: 'OBJECT',
          properties: {
            basePrice: { type: 'NUMBER' },
            weekendPrice: { type: 'NUMBER' },
            holidayPrice: { type: 'NUMBER' },
          },
          required: ['basePrice', 'weekendPrice', 'holidayPrice'],
        }
      : {
          type: 'OBJECT',
          properties: {
            weekday: { type: 'NUMBER' },
            weekend: { type: 'NUMBER' },
            holiday: { type: 'NUMBER' },
          },
          required: ['weekday', 'weekend', 'holiday'],
        };

  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema,
        thinkingConfig: { thinkingLevel: 'medium' },
      },
    }),
  });

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = await response.json();
      if (typeof errBody?.error?.message === 'string') {
        detail = errBody.error.message.trim();
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(
      detail
        ? `Gemini API (${response.status}): ${detail}`
        : `Gemini API request failed with status ${response.status}`
    );
  }

  const result = await response.json();
  const parts: Array<{ text?: string; thought?: boolean }> =
    result?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.find((part) => !part.thought && typeof part.text === 'string')?.text;
  if (!text) {
    throw new Error('No suggestions returned from Gemini.');
  }
  return JSON.parse(text) as AiPricingSuggestion | AiComparableSuggestion;
}
