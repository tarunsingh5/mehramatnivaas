import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  Map as MapIcon,
  OctagonAlert,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import {
  TAHOE_HIGHWAY_CAMERAS,
  TAHOE_ROADS_LINKS,
  type CorridorStatus,
  type RoadSeverity,
  type TahoeRoadConditions,
} from '../lib/roads';

interface RoadConditionsSectionProps {
  roads: TahoeRoadConditions | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}

interface SeverityTheme {
  badge: string;
  cardBorder: string;
  dot: string;
  alertBg: string;
}

const SEVERITY_THEMES: Record<RoadSeverity, SeverityTheme> = {
  open: {
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    cardBorder: 'border-slate-200',
    dot: 'bg-emerald-500',
    alertBg: 'bg-slate-50 border-slate-200 text-slate-700',
  },
  r1: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    cardBorder: 'border-amber-200',
    dot: 'bg-amber-500',
    alertBg: 'bg-amber-50/70 border-amber-200 text-amber-900',
  },
  r2: {
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
    cardBorder: 'border-orange-200',
    dot: 'bg-orange-500',
    alertBg: 'bg-orange-50/70 border-orange-200 text-orange-900',
  },
  r3: {
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    cardBorder: 'border-rose-200',
    dot: 'bg-rose-600',
    alertBg: 'bg-rose-50/80 border-rose-200 text-rose-900',
  },
  held: {
    badge: 'bg-red-50 text-red-800 border-red-200',
    cardBorder: 'border-red-200',
    dot: 'bg-red-600',
    alertBg: 'bg-red-50/80 border-red-200 text-red-900',
  },
  closed: {
    badge: 'bg-red-100 text-red-900 border-red-300',
    cardBorder: 'border-red-300',
    dot: 'bg-red-600',
    alertBg: 'bg-red-50 border-red-200 text-red-900',
  },
};

function renderSeverityIcon(severity: RoadSeverity) {
  if (severity === 'open') {
    return <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  if (severity === 'closed' || severity === 'held') {
    return <OctagonAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  if (severity === 'r3') {
    return <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
  return <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
}

export function RoadStatusHeroPill({
  roads,
  loading,
}: {
  roads: TahoeRoadConditions | null;
  loading: boolean;
}) {
  const us50 = roads?.corridors.find((c) => c.id === 'us-50');
  const dotClass = us50 ? SEVERITY_THEMES[us50.severity].dot : 'bg-sky-300';
  const label = us50
    ? `US-50: ${us50.severity === 'open' ? 'Open' : us50.badgeLabel}`
    : loading
      ? 'Checking US-50…'
      : 'Tahoe Roads';

  return (
    <a
      href="#road-conditions"
      className="inline-flex items-center gap-2 bg-slate-950/50 hover:bg-slate-950/65 backdrop-blur-md px-3 py-2 rounded-xl text-white border border-white/20 shadow-lg text-xs font-semibold transition-colors"
      aria-label="Jump to live Tahoe driving and road conditions"
    >
      <span className={`w-2 h-2 rounded-full ${dotClass} shrink-0`} aria-hidden="true" />
      <Car className="w-3.5 h-3.5 text-sky-200 shrink-0" aria-hidden="true" />
      <span className="truncate max-w-[11rem] sm:max-w-none">{label}</span>
    </a>
  );
}

function CorridorCard({ corridor }: { corridor: CorridorStatus }) {
  const theme = SEVERITY_THEMES[corridor.severity];

  return (
    <article
      className={`rounded-xl border ${theme.cardBorder} bg-white p-4 sm:p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-3`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-900 text-white text-xs font-bold tracking-wide">
                {corridor.route}
              </span>
              <h3 className="text-base font-bold text-slate-900 truncate">{corridor.name}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">{corridor.role}</p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold shrink-0 ${theme.badge}`}
          >
            {renderSeverityIcon(corridor.severity)}
            <span>{corridor.badgeLabel}</span>
          </span>
        </div>

        <p className="mt-3 text-sm text-slate-700 leading-snug">{corridor.summary}</p>

        {corridor.seasonalNotes.length > 0 && (
          <p className="mt-1.5 text-xs text-slate-500">
            Note: {corridor.seasonalNotes.join(' · ')}
          </p>
        )}

        {corridor.alerts.length > 0 && (
          <div className={`mt-3 rounded-lg border px-3 py-2 space-y-1.5 text-xs ${theme.alertBg}`}>
            {corridor.alerts.slice(0, 2).map((alert) => (
              <div key={`${alert.route}-${alert.message}`} className="flex items-start gap-1.5 leading-snug">
                <span className="font-bold uppercase tracking-wide shrink-0 text-[10px] mt-0.5">
                  Sign:
                </span>
                <span>{alert.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
        <a
          href={corridor.tahoeroadsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900 hover:underline"
        >
          <span>TahoeRoads.info {corridor.route}</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
        <a
          href={corridor.caltransRoadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 hover:underline"
        >
          <span>Caltrans Log</span>
          <ExternalLink className="w-3 h-3" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export function RoadConditionsSection({
  roads,
  loading,
  error,
  onRefresh,
}: RoadConditionsSectionProps) {
  const [showCameras, setShowCameras] = useState(true);
  const [camTick, setCamTick] = useState(() => Date.now());
  const [failedCams, setFailedCams] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!showCameras) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        setCamTick(Date.now());
      }
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [showCameras]);

  const handleRefreshAll = () => {
    setFailedCams({});
    setCamTick(Date.now());
    onRefresh();
  };

  return (
    <section
      id="road-conditions"
      className="mt-12 pt-10 border-t border-slate-200 scroll-mt-6 fade-in-section"
      aria-labelledby="road-conditions-heading"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-700 mb-1">
            <Car className="w-4 h-4" aria-hidden="true" />
            <span>Getting Here Safely</span>
          </div>
          <h2 id="road-conditions-heading" className="text-2xl sm:text-3xl font-bold text-slate-900">
            Live Tahoe Driving &amp; Road Conditions
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Real-time Caltrans District 3 &amp; 10 chain controls, closures, and summit cameras for your drive to Meyers.
            {roads?.feedUpdatedAt ? (
              <span className="ml-1.5 text-slate-600 font-medium">
                Updated {roads.feedUpdatedAt}.
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Refreshing…' : 'Refresh'}</span>
          </button>

          <a
            href={TAHOE_ROADS_LINKS.routeGuide}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <span>TahoeRoads.info Bay Area → SLT</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>

          <a
            href={TAHOE_ROADS_LINKS.quickMap}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors"
          >
            <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Caltrans QuickMap</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {error && !roads && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Live Caltrans feeds are temporarily unreachable from your browser. Check{' '}
              <a
                href={TAHOE_ROADS_LINKS.routeGuide}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                TahoeRoads.info
              </a>{' '}
              or{' '}
              <a
                href={TAHOE_ROADS_LINKS.quickMap}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline"
              >
                Caltrans QuickMap
              </a>{' '}
              before departing.
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefreshAll}
            className="text-xs font-semibold text-amber-900 underline self-start sm:self-center shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !roads ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-xl border border-slate-200 bg-slate-50 animate-pulse p-5"
            />
          ))}
        </div>
      ) : roads ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {roads.corridors.map((corridor) => (
            <CorridorCard key={corridor.id} corridor={corridor} />
          ))}
        </div>
      ) : null}

      {/* Live Caltrans Highway Cameras */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 mb-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-sky-700 shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-800">
              Live Caltrans Highway Cameras
            </h3>
            <span className="hidden sm:inline text-xs text-slate-500">
              · Auto-refreshes every 60s
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowCameras((prev) => !prev)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
            aria-expanded={showCameras}
          >
            <span>{showCameras ? 'Hide' : 'Show'}</span>
            {showCameras ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {showCameras && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {TAHOE_HIGHWAY_CAMERAS.map((cam) => {
              const isFailed = Boolean(failedCams[cam.id]);
              return (
                <a
                  key={cam.id}
                  href={cam.imageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-lg border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="relative aspect-video bg-slate-900 overflow-hidden">
                    {isFailed ? (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs px-3 text-center">
                        <Camera className="w-5 h-5 mb-1 opacity-60" aria-hidden="true" />
                        <span>Camera feed momentarily unavailable</span>
                      </div>
                    ) : (
                      <img
                        src={`${cam.imageUrl}?t=${camTick}`}
                        alt={`${cam.name} live Caltrans traffic camera`}
                        loading="lazy"
                        onError={() =>
                          setFailedCams((prev) => ({
                            ...prev,
                            [cam.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    )}
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-semibold">
                      {cam.elevationFt.toLocaleString()} ft
                    </span>
                  </div>
                  <div className="px-3 py-2">
                    <div className="text-xs font-semibold text-slate-800 truncate">{cam.name}</div>
                    <div className="text-[11px] text-slate-500">{cam.locationNote}</div>
                  </div>
                </a>
              );
            })}
          </div>
        )}
      </div>

      {/* Chain Control Quick Reference */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
          <Info className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
          <span>California Chain Control Guide (Always carry chains in winter)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600">
          <div className="rounded-lg bg-white border border-slate-200/80 p-3">
            <span className="inline-block font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded mb-1">
              R-1
            </span>
            <p className="leading-relaxed">
              Chains required on all vehicles except passenger cars/light trucks with snow tires on drive wheels. Chains must still be carried.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 p-3">
            <span className="inline-block font-bold text-orange-800 bg-orange-50 border border-orange-200 px-1.5 py-0.5 rounded mb-1">
              R-2
            </span>
            <p className="leading-relaxed">
              Chains required except 4WD/AWD vehicles with M+S snow-tread tires on all 4 wheels. 4WD/AWD vehicles must still carry chains.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 p-3">
            <span className="inline-block font-bold text-rose-800 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded mb-1">
              R-3
            </span>
            <p className="leading-relaxed">
              Chains required on all vehicles with no exceptions (rare; Caltrans typically closes the highway before issuing R-3).
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
