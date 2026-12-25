import { Cloud, CloudRain, CloudSnow, CloudSun, Sun } from 'lucide-react';
import type { WeatherPeriod } from '../types/booking';

interface WeatherWidgetProps {
  weather: WeatherPeriod[] | null;
  error: boolean;
}

function renderIcon(shortForecast: string, className: string) {
  const f = shortForecast.toLowerCase();
  if (f.includes('snow') || f.includes('blizzard') || f.includes('flurr')) {
    return <CloudSnow className={className} aria-hidden="true" />;
  }
  if (f.includes('rain') || f.includes('shower') || f.includes('drizzle')) {
    return <CloudRain className={className} aria-hidden="true" />;
  }
  if (f.includes('cloudy') || f.includes('overcast')) {
    return <Cloud className={className} aria-hidden="true" />;
  }
  if (f.includes('sunny') || f.includes('clear')) {
    return <Sun className={className} aria-hidden="true" />;
  }
  return <CloudSun className={className} aria-hidden="true" />;
}

export function WeatherWidget({ weather, error }: WeatherWidgetProps) {
  if (error) {
    return null;
  }

  if (!weather || weather.length === 0) {
    return (
      <div className="bg-slate-950/45 backdrop-blur-md px-3 py-2 rounded-xl text-white/90 border border-white/15 text-xs">
        <span className="animate-pulse">Loading Tahoe weather…</span>
      </div>
    );
  }

  const today = weather[0];
  const upcomingDays = weather.filter((p) => p.isDaytime && p.number > 1).slice(0, 3);

  return (
    <div
      className="bg-slate-950/50 backdrop-blur-md px-3.5 py-2.5 rounded-xl text-white border border-white/20 shadow-lg"
      aria-label="Current South Lake Tahoe weather forecast"
    >
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 pr-3 border-r border-white/25">
          {renderIcon(today.shortForecast, 'w-7 h-7 text-sky-200 shrink-0')}
          <div className="leading-tight">
            <div className="text-xl font-bold tabular-nums">{today.temperature}°F</div>
            <div className="text-[11px] text-slate-200 font-medium">{today.name}</div>
          </div>
        </div>
        <div className="hidden sm:flex gap-3">
          {upcomingDays.map((period) => (
            <div key={period.name} className="text-center leading-tight min-w-[3.25rem]">
              <p className="font-semibold text-[10px] uppercase tracking-wide text-slate-200 truncate">
                {period.name.slice(0, 3)}
              </p>
              <div className="flex justify-center my-0.5">
                {renderIcon(period.shortForecast, 'w-4 h-4 text-sky-200')}
              </div>
              <p className="text-xs font-semibold tabular-nums">{period.temperature}°</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
