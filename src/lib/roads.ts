export type RoadSeverity = 'open' | 'r1' | 'r2' | 'r3' | 'held' | 'closed';

export interface RoadCheckpoint {
  locationName: string;
  direction: string;
  elevationFt: number | null;
  statusCode: string;
  severity: RoadSeverity;
  updatedAt: string | null;
}

export interface RoadSignAlert {
  route: string;
  direction: string;
  locationName: string;
  message: string;
  isClosure: boolean;
  updatedAt: string | null;
}

export interface CorridorStatus {
  id: 'us-50' | 'i-80' | 'sr-89' | 'sr-88';
  route: 'US-50' | 'I-80' | 'SR-89' | 'SR-88';
  name: string;
  role: string;
  severity: RoadSeverity;
  badgeLabel: string;
  summary: string;
  closedLocations: string[];
  heldLocations: string[];
  chainLocations: string[];
  seasonalNotes: string[];
  truckAdvisory: boolean;
  alerts: RoadSignAlert[];
  tahoeroadsUrl: string;
  caltransRoadUrl: string;
}

export interface HighwayCamera {
  id: string;
  name: string;
  route: string;
  locationNote: string;
  elevationFt: number;
  imageUrl: string;
}

export interface TahoeRoadConditions {
  corridors: CorridorStatus[];
  fetchedAt: Date;
  feedUpdatedAt: string | null;
  partialError: boolean;
}

export const TAHOE_ROADS_LINKS = {
  routeGuide: 'https://tahoeroads.info/route/bay-area-to-south-lake',
  home: 'https://tahoeroads.info/',
  quickMap: 'https://quickmap.dot.ca.gov/',
  caltransUs50: 'https://roads.dot.ca.gov/?roadnumber=50',
} as const;

export const TAHOE_HIGHWAY_CAMERAS: HighwayCamera[] = [
  {
    id: 'pioneer-trail',
    name: 'US-50 · Pioneer Trail Roundabout',
    route: 'US-50',
    locationNote: 'Meyers (near home)',
    elevationFt: 6351,
    imageUrl: 'https://cwwp2.dot.ca.gov/data/d3/cctv/image/pioneertrailed50eb1/pioneertrailed50eb1.jpg',
  },
  {
    id: 'meyers-jct',
    name: 'US-50 · Meyers / SR-89 Roundabout',
    route: 'US-50',
    locationNote: 'Meyers Junction',
    elevationFt: 6345,
    imageUrl: 'https://cwwp2.dot.ca.gov/data/d3/cctv/image/hwy50atmeyers/hwy50atmeyers.jpg',
  },
  {
    id: 'echo-summit',
    name: 'US-50 · Echo Summit',
    route: 'US-50',
    locationNote: 'Primary Pass',
    elevationFt: 7427,
    imageUrl: 'https://cwwp2.dot.ca.gov/data/d3/cctv/image/hwy50atechosummit/hwy50atechosummit.jpg',
  },
  {
    id: 'donner-summit',
    name: 'I-80 · Donner Summit',
    route: 'I-80',
    locationNote: 'Northern Alternate',
    elevationFt: 7221,
    imageUrl: 'https://cwwp2.dot.ca.gov/data/d3/cctv/image/hwy80atdonnersummit/hwy80atdonnersummit.jpg',
  },
];

const CALTRANS_FEEDS = {
  d3Cc: 'https://cwwp2.dot.ca.gov/data/d3/cc/ccStatusD03.json',
  d3Cms: 'https://cwwp2.dot.ca.gov/data/d3/cms/cmsStatusD03.json',
  d10Cc: 'https://cwwp2.dot.ca.gov/data/d10/cc/ccStatusD10.json',
  d10Cms: 'https://cwwp2.dot.ca.gov/data/d10/cms/cmsStatusD10.json',
} as const;

interface RawCaltransCcRow {
  cc?: {
    inService?: string | boolean;
    recordTimestamp?: { recordDate?: string; recordTime?: string };
    location?: {
      route?: string;
      direction?: string;
      locationName?: string;
      elevation?: string;
    };
    statusData?: {
      status?: string;
      statusDescription?: string;
      statusTimestamp?: { statusDate?: string; statusTime?: string };
    };
  };
}

interface RawCaltransCmsRow {
  cms?: {
    inService?: string | boolean;
    recordTimestamp?: { recordDate?: string; recordTime?: string };
    location?: {
      route?: string;
      direction?: string;
      locationName?: string;
    };
    message?: {
      messageTimestamp?: { messageDate?: string; messageTime?: string };
      phase1?: { phase1Line1?: string; phase1Line2?: string; phase1Line3?: string };
      phase2?: { phase2Line1?: string; phase2Line2?: string; phase2Line3?: string };
    };
  };
}

const SEVERITY_RANK: Record<RoadSeverity, number> = {
  open: 0,
  r1: 1,
  r2: 2,
  r3: 3,
  held: 4,
  closed: 5,
};

const SEVERITY_BADGE: Record<RoadSeverity, string> = {
  open: 'Open · No Chains',
  r1: 'R-1 Chains',
  r2: 'R-2 Chains',
  r3: 'R-3 All Chains',
  held: 'Traffic Held',
  closed: 'Closed',
};

interface CorridorConfig {
  id: CorridorStatus['id'];
  route: CorridorStatus['route'];
  name: string;
  role: string;
  tahoeroadsUrl: string;
  caltransRoadUrl: string;
  closurePattern: RegExp;
  otherRouteOnlyPattern?: RegExp;
}

const CORRIDORS: CorridorConfig[] = [
  {
    id: 'us-50',
    route: 'US-50',
    name: 'Echo Summit & Meyers',
    role: 'Primary route from Bay Area / Sacramento',
    tahoeroadsUrl: 'https://tahoeroads.info/hwy/us-50',
    caltransRoadUrl: 'https://roads.dot.ca.gov/?roadnumber=50',
    closurePattern: /\b(?:US[\s-]*50|HWY[\s-]*50|[EW]B[\s-]*50|ROADWAY|HWY)\s+CLOSED\b/i,
  },
  {
    id: 'i-80',
    route: 'I-80',
    name: 'Donner Summit',
    role: 'Northern alternate via Truckee & SR-89 / SR-267',
    tahoeroadsUrl: 'https://tahoeroads.info/hwy/i-80',
    caltransRoadUrl: 'https://roads.dot.ca.gov/?roadnumber=80',
    closurePattern: /\b(?:I[\s-]*80|HWY[\s-]*80|[EW]B[\s-]*80|ROADWAY)\s+CLOSED\b/i,
    otherRouteOnlyPattern: /\bUS[\s-]*50\b/i,
  },
  {
    id: 'sr-89',
    route: 'SR-89',
    name: 'Emerald Bay & Luther Pass',
    role: 'Tahoe Basin West Shore & South connection',
    tahoeroadsUrl: 'https://tahoeroads.info/hwy/sr-89',
    caltransRoadUrl: 'https://roads.dot.ca.gov/?roadnumber=89',
    closurePattern: /\b(?:SR[\s-]*89|HWY[\s-]*89|EMERALD\s+BAY|EBAY|ROADWAY)\s+CLOSED\b/i,
    otherRouteOnlyPattern: /^\s*I[\s-]*80\s+CHAIN\s+CONTROL\s*$/i,
  },
  {
    id: 'sr-88',
    route: 'SR-88',
    name: 'Carson Pass & Kirkwood',
    role: 'Southern Sierra alternate into Meyers via SR-89',
    tahoeroadsUrl: 'https://tahoeroads.info/hwy/sr-88',
    caltransRoadUrl: 'https://roads.dot.ca.gov/?roadnumber=88',
    closurePattern: /\b(?:SR[\s-]*88|HWY[\s-]*88|HWY|CARSON\s+PASS|CARSON\s+SPUR|ROADWAY)\s+CLOSED\b/i,
  },
];

const RELEVANT_CMS_PATTERN =
  /\b(CLOSED|CLOSURE|CHAIN|CHAINS|UNSTABLE\s+SNOW|SNOW|ICE|ICY|HIGH\s+WIND|WINDS|FLOOD|HOLD|HOLDING|AVALANCHE|SLIDE|BLIZZARD|SPINOUT|WEATHER|DELAY|TRACTION)\b/i;

const IGNORED_CMS_PATTERN =
  /\b(DON'?T\s+DUI|DUI\s+DEATHS|MINUTES\s+TO:|REST\s+AREA\s+CLOSED|CLICK\s+IT|CHECK\s+YOUR\s+BRAKES|STEEP\s+DOWNGRADE|AMBER\s+ALERT|SILVER\s+ALERT)\b/i;

const NON_ROADWAY_CLOSURE_PATTERN = /\b(REST\s+AREA|OFF[\s-]*RAMP|ON[\s-]*RAMP|RAMP|LANE|SHOULDER)\s+CLOSED\b/i;

function isTrueFlag(value: unknown): boolean {
  return String(value ?? '').trim().toLowerCase() === 'true';
}

function classifyStatusCode(rawCode: string): { severity: RoadSeverity; truckOnly: boolean } {
  const code = rawCode.trim().toUpperCase();
  if (code === 'RC' || code === 'ROAD CLOSED' || code === 'CLOSED') {
    return { severity: 'closed', truckOnly: false };
  }
  if (code === 'HT') {
    return { severity: 'held', truckOnly: false };
  }
  if (code === 'R-3' || code === 'R3') {
    return { severity: 'r3', truckOnly: false };
  }
  if (code === 'R-2' || code === 'R2') {
    return { severity: 'r2', truckOnly: false };
  }
  if (code === 'R-1' || code === 'R1') {
    return { severity: 'r1', truckOnly: false };
  }
  if (code === 'MAX' || code === 'TS') {
    return { severity: 'open', truckOnly: true };
  }
  return { severity: 'open', truckOnly: false };
}

function cleanLocationName(raw: string): string {
  return raw
    .replace(/\s*\(unselect for split control\)\s*/gi, '')
    .replace(/\s*-\s*OTL Truck Screens\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatTitleCaseIfAllCaps(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, '');
  if (letters.length > 3 && letters === letters.toUpperCase()) {
    return name
      .toLowerCase()
      .replace(/\b([a-z])/g, (_, ch: string) => ch.toUpperCase())
      .replace(/\b(Alp|Eld|Wo|Eo|Jct|Rd|Hwy|Sr|Us)\b/g, (m) => m.toUpperCase());
  }
  return name;
}

function formatCaltransTimestamp(dateStr?: string, timeStr?: string): string | null {
  if (!dateStr || !timeStr) return null;
  const dateParts = dateStr.split('-').map(Number);
  const timeParts = timeStr.split(':').map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return null;
  const [year, month, day] = dateParts;
  const [hour, minute] = timeParts;
  if ([year, month, day, hour, minute].some((n) => Number.isNaN(n))) return null;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = months[month - 1] ?? '';
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  const minutePadded = String(minute).padStart(2, '0');
  return `${monthLabel} ${day}, ${hour12}:${minutePadded} ${suffix} PT`;
}

function buildCmsMessage(msg?: NonNullable<RawCaltransCmsRow['cms']>['message']): string {
  if (!msg) return '';
  const p1 = [msg.phase1?.phase1Line1, msg.phase1?.phase1Line2, msg.phase1?.phase1Line3]
    .map((line) => (line ?? '').trim())
    .filter(Boolean)
    .join(' ');
  const p2 = [msg.phase2?.phase2Line1, msg.phase2?.phase2Line2, msg.phase2?.phase2Line3]
    .map((line) => (line ?? '').trim())
    .filter(Boolean)
    .join(' ');
  return [p1, p2].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();
}

function dedupeStrings(items: string[], maxCount = 4): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
      if (out.length >= maxCount) break;
    }
  }
  return out;
}

function formatLocationList(locations: string[], maxShown = 3): string {
  const unique = dedupeStrings(locations, locations.length);
  if (unique.length === 0) return '';
  if (unique.length <= maxShown) return unique.join(', ');
  return `${unique.slice(0, maxShown).join(', ')} +${unique.length - maxShown} more`;
}

export function parseCaltransRoadData(input: {
  ccRows: RawCaltransCcRow[];
  cmsRows: RawCaltransCmsRow[];
  fetchedAt?: Date;
  partialError?: boolean;
}): TahoeRoadConditions {
  const fetchedAt = input.fetchedAt ?? new Date();
  let latestRecordKey = '';
  let latestRecordLabel: string | null = null;

  const trackRecordTimestamp = (ts?: { recordDate?: string; recordTime?: string }) => {
    if (!ts?.recordDate || !ts?.recordTime) return;
    const key = `${ts.recordDate}T${ts.recordTime}`;
    if (key > latestRecordKey) {
      latestRecordKey = key;
      latestRecordLabel = formatCaltransTimestamp(ts.recordDate, ts.recordTime);
    }
  };

  // Index checkpoints by route
  const checkpointsByRoute = new Map<string, Map<string, RoadCheckpoint>>();
  const truckAdvisoryRoutes = new Set<string>();
  const seasonalNotesByRoute = new Map<string, Set<string>>();

  for (const row of input.ccRows) {
    const cc = row?.cc;
    if (!cc || !isTrueFlag(cc.inService)) continue;
    trackRecordTimestamp(cc.recordTimestamp);

    const route = (cc.location?.route ?? '').trim().toUpperCase();
    if (!route) continue;
    const rawStatus = cc.statusData?.status ?? '';
    const { severity, truckOnly } = classifyStatusCode(rawStatus);

    if (truckOnly) {
      truckAdvisoryRoutes.add(route);
      continue;
    }
    if (severity === 'open') continue;

    const locationName = formatTitleCaseIfAllCaps(cleanLocationName(cc.location?.locationName ?? ''));
    if (!locationName) continue;

    // Monitor Pass on SR-89 is a seasonal winter closure far south of the Tahoe basin;
    // keep it as a separate note so guests see actual Lake Tahoe / Emerald Bay status clearly.
    if (route === 'SR-89' && /monitor\s+pass/i.test(locationName) && severity === 'closed') {
      if (!seasonalNotesByRoute.has(route)) seasonalNotesByRoute.set(route, new Set());
      seasonalNotesByRoute.get(route)!.add('Monitor Pass closed (seasonal)');
      continue;
    }

    const direction = (cc.location?.direction ?? '').trim();
    const dedupeKey = `${direction.toLowerCase()}|${locationName.toLowerCase()}`;
    const elevNum = Number(cc.location?.elevation);
    const checkpoint: RoadCheckpoint = {
      locationName,
      direction,
      elevationFt: Number.isFinite(elevNum) && elevNum > 0 ? elevNum : null,
      statusCode: rawStatus.trim().toUpperCase(),
      severity,
      updatedAt: formatCaltransTimestamp(
        cc.statusData?.statusTimestamp?.statusDate,
        cc.statusData?.statusTimestamp?.statusTime
      ),
    };

    if (!checkpointsByRoute.has(route)) checkpointsByRoute.set(route, new Map());
    const routeMap = checkpointsByRoute.get(route)!;
    const existing = routeMap.get(dedupeKey);
    if (!existing || SEVERITY_RANK[checkpoint.severity] > SEVERITY_RANK[existing.severity]) {
      routeMap.set(dedupeKey, checkpoint);
    }
  }

  // Index relevant CMS alerts by route
  const alertsByRoute = new Map<string, RoadSignAlert[]>();
  const seenCmsByRoute = new Map<string, Set<string>>();

  for (const row of input.cmsRows) {
    const cms = row?.cms;
    if (!cms || !isTrueFlag(cms.inService)) continue;
    trackRecordTimestamp(cms.recordTimestamp);

    const route = (cms.location?.route ?? '').trim().toUpperCase();
    const config = CORRIDORS.find((c) => c.route === route);
    if (!config) continue;

    const message = buildCmsMessage(cms.message);
    if (!message) continue;
    if (IGNORED_CMS_PATTERN.test(message)) continue;
    if (!RELEVANT_CMS_PATTERN.test(message)) continue;
    if (config.otherRouteOnlyPattern && config.otherRouteOnlyPattern.test(message)) continue;

    const normalizedKey = message.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!seenCmsByRoute.has(route)) seenCmsByRoute.set(route, new Set());
    if (seenCmsByRoute.get(route)!.has(normalizedKey)) continue;
    seenCmsByRoute.get(route)!.add(normalizedKey);

    const isClosure =
      config.closurePattern.test(message) && !NON_ROADWAY_CLOSURE_PATTERN.test(message);

    const alert: RoadSignAlert = {
      route,
      direction: (cms.location?.direction ?? '').trim(),
      locationName: cleanLocationName(cms.location?.locationName ?? ''),
      message,
      isClosure,
      updatedAt: formatCaltransTimestamp(
        cms.message?.messageTimestamp?.messageDate,
        cms.message?.messageTimestamp?.messageTime
      ),
    };

    if (!alertsByRoute.has(route)) alertsByRoute.set(route, []);
    alertsByRoute.get(route)!.push(alert);
  }

  const corridors: CorridorStatus[] = CORRIDORS.map((config) => {
    const checkpoints = Array.from(checkpointsByRoute.get(config.route)?.values() ?? []);
    const alerts = (alertsByRoute.get(config.route) ?? []).sort((a, b) => Number(b.isClosure) - Number(a.isClosure));
    const seasonalNotes = Array.from(seasonalNotesByRoute.get(config.route) ?? []);
    const truckAdvisory = truckAdvisoryRoutes.has(config.route);

    let severity: RoadSeverity = 'open';
    for (const cp of checkpoints) {
      if (SEVERITY_RANK[cp.severity] > SEVERITY_RANK[severity]) {
        severity = cp.severity;
      }
    }

    const hasCmsClosure = alerts.some((a) => a.isClosure);
    if (hasCmsClosure && SEVERITY_RANK.closed > SEVERITY_RANK[severity]) {
      severity = 'closed';
    }

    const closedLocations = dedupeStrings(
      checkpoints.filter((c) => c.severity === 'closed').map((c) => c.locationName),
      8
    );
    const heldLocations = dedupeStrings(
      checkpoints.filter((c) => c.severity === 'held').map((c) => c.locationName),
      8
    );
    const chainLocations = dedupeStrings(
      checkpoints
        .filter((c) => c.severity === 'r1' || c.severity === 'r2' || c.severity === 'r3')
        .map((c) => c.locationName),
      10
    );

    const summaryParts: string[] = [];
    if (closedLocations.length > 0) {
      summaryParts.push(`Closed at ${formatLocationList(closedLocations, 2)}`);
    } else if (hasCmsClosure) {
      summaryParts.push('Caltrans sign reports roadway closure');
    }
    if (heldLocations.length > 0) {
      summaryParts.push(`Traffic held at ${formatLocationList(heldLocations, 2)}`);
    }
    if (chainLocations.length > 0) {
      const highestChain = checkpoints
        .filter((c) => c.severity === 'r1' || c.severity === 'r2' || c.severity === 'r3')
        .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])[0];
      const chainLabel = highestChain ? highestChain.statusCode : 'Chains';
      summaryParts.push(`${chainLabel} active: ${formatLocationList(chainLocations, 3)}`);
    }

    if (summaryParts.length === 0) {
      if (truckAdvisory) {
        summaryParts.push('Open for passenger vehicles (truck chain screening active)');
      } else {
        summaryParts.push('No chain controls or closures reported');
      }
    }

    return {
      id: config.id,
      route: config.route,
      name: config.name,
      role: config.role,
      severity,
      badgeLabel: SEVERITY_BADGE[severity],
      summary: summaryParts.join(' · '),
      closedLocations,
      heldLocations,
      chainLocations,
      seasonalNotes,
      truckAdvisory,
      alerts: alerts.slice(0, 3),
      tahoeroadsUrl: config.tahoeroadsUrl,
      caltransRoadUrl: config.caltransRoadUrl,
    };
  });

  return {
    corridors,
    fetchedAt,
    feedUpdatedAt: latestRecordLabel,
    partialError: Boolean(input.partialError),
  };
}

async function fetchJsonWithTimeout<T>(url: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal, cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Caltrans feed failed (${res.status}) for ${url}`);
  }
  return (await res.json()) as T;
}

export async function fetchTahoeRoadConditions(signal?: AbortSignal): Promise<TahoeRoadConditions> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 9000);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const [d3Cc, d3Cms, d10Cc, d10Cms] = await Promise.allSettled([
      fetchJsonWithTimeout<{ data?: RawCaltransCcRow[] }>(CALTRANS_FEEDS.d3Cc, controller.signal),
      fetchJsonWithTimeout<{ data?: RawCaltransCmsRow[] }>(CALTRANS_FEEDS.d3Cms, controller.signal),
      fetchJsonWithTimeout<{ data?: RawCaltransCcRow[] }>(CALTRANS_FEEDS.d10Cc, controller.signal),
      fetchJsonWithTimeout<{ data?: RawCaltransCmsRow[] }>(CALTRANS_FEEDS.d10Cms, controller.signal),
    ]);

    const anySucceeded = [d3Cc, d3Cms, d10Cc, d10Cms].some((r) => r.status === 'fulfilled');
    if (!anySucceeded) {
      throw new Error('Unable to reach live Caltrans District 3 / 10 road feeds.');
    }

    const ccRows: RawCaltransCcRow[] = [
      ...(d3Cc.status === 'fulfilled' && Array.isArray(d3Cc.value?.data) ? d3Cc.value.data : []),
      ...(d10Cc.status === 'fulfilled' && Array.isArray(d10Cc.value?.data) ? d10Cc.value.data : []),
    ];
    const cmsRows: RawCaltransCmsRow[] = [
      ...(d3Cms.status === 'fulfilled' && Array.isArray(d3Cms.value?.data) ? d3Cms.value.data : []),
      ...(d10Cms.status === 'fulfilled' && Array.isArray(d10Cms.value?.data) ? d10Cms.value.data : []),
    ];

    const partialError = d3Cc.status === 'rejected' || d10Cc.status === 'rejected';

    return parseCaltransRoadData({
      ccRows,
      cmsRows,
      fetchedAt: new Date(),
      partialError,
    });
  } finally {
    globalThis.clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}
