import type { WeatherPeriod } from '../types/booking';

const NWS_POINTS_URL = 'https://api.weather.gov/points/38.94,-119.98';

export async function fetchTahoeWeather(signal?: AbortSignal): Promise<WeatherPeriod[]> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const pointsRes = await fetch(NWS_POINTS_URL, { signal: controller.signal });
    if (!pointsRes.ok) throw new Error(`Weather points request failed (${pointsRes.status})`);
    const pointsData = await pointsRes.json();
    const forecastUrl: string | undefined = pointsData?.properties?.forecast;
    if (!forecastUrl) throw new Error('Missing forecast URL from NWS response.');

    const forecastRes = await fetch(forecastUrl, { signal: controller.signal });
    if (!forecastRes.ok) throw new Error(`Weather forecast request failed (${forecastRes.status})`);
    const forecastData = await forecastRes.json();
    const periods: WeatherPeriod[] = forecastData?.properties?.periods ?? [];
    if (!Array.isArray(periods) || periods.length === 0) {
      throw new Error('No forecast periods returned.');
    }
    return periods;
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}
