import { describe, expect, it } from 'vitest';
import { parseCaltransRoadData } from '../lib/roads';

describe('parseCaltransRoadData', () => {
  it('reports all four Tahoe corridors open when only R-0 rows are present', () => {
    const result = parseCaltransRoadData({
      ccRows: [
        {
          cc: {
            inService: 'true',
            recordTimestamp: { recordDate: '2026-12-30', recordTime: '09:05:00' },
            location: { route: 'US-50', direction: 'East', locationName: 'Twin Bridges', elevation: '6161' },
            statusData: { status: 'R-0' },
          },
        },
      ],
      cmsRows: [],
    });

    expect(result.feedUpdatedAt).toBe('Dec 30, 9:05 AM PT');
    expect(result.corridors).toHaveLength(4);
    for (const corridor of result.corridors) {
      expect(corridor.severity).toBe('open');
      expect(corridor.badgeLabel).toBe('Open · No Chains');
      expect(corridor.summary).toContain('No chain controls');
    }
  });

  it('elevates US-50 to closed when Caltrans CMS posts roadway closure alongside HT and R-2 checkpoints', () => {
    const result = parseCaltransRoadData({
      ccRows: [
        {
          cc: {
            inService: 'true',
            location: { route: 'US-50', direction: 'East', locationName: 'Sand Flat', elevation: '4000' },
            statusData: { status: 'HT' },
          },
        },
        {
          cc: {
            inService: 'true',
            location: { route: 'US-50', direction: 'East', locationName: "Fred's Place", elevation: '5000' },
            statusData: { status: 'R-2' },
          },
        },
        {
          cc: {
            inService: 'true',
            location: { route: 'US-50', direction: 'East', locationName: "Fred's Place", elevation: '5000' },
            statusData: { status: 'MAX' },
          },
        },
      ],
      cmsRows: [
        {
          cms: {
            inService: 'True',
            recordTimestamp: { recordDate: '2026-12-30', recordTime: '09:01:38' },
            location: { route: 'US-50', direction: 'East', locationName: '001 - Placerville' },
            message: {
              phase1: {
                phase1Line1: 'UNSTABLE SNOW ',
                phase1Line2: 'US-50 CLOSED',
                phase1Line3: 'AT SLY PARK',
              },
            },
          },
        },
        {
          cms: {
            inService: 'True',
            location: { route: 'US-50', direction: 'East', locationName: '002 - El Dorado Hills' },
            message: {
              phase1: {
                phase1Line1: 'UNSTABLE SNOW',
                phase1Line2: 'US-50 CLOSED',
                phase1Line3: 'AT SLY PARK',
              },
            },
          },
        },
        {
          cms: {
            inService: 'True',
            location: { route: 'US-50', direction: 'West', locationName: '167 - 20th St' },
            message: {
              phase1: {
                phase1Line1: "DON'T DUI",
                phase1Line2: '4 DUI DEATHS',
                phase1Line3: 'EVERY DAY IN CA',
              },
            },
          },
        },
      ],
    });

    const us50 = result.corridors.find((c) => c.id === 'us-50')!;
    expect(us50.severity).toBe('closed');
    expect(us50.badgeLabel).toBe('Closed');
    expect(us50.heldLocations).toEqual(['Sand Flat']);
    expect(us50.chainLocations).toEqual(["Fred's Place"]);
    expect(us50.truckAdvisory).toBe(true);
    // Duplicate Sly Park messages deduplicated and DUI PSA filtered out
    expect(us50.alerts).toHaveLength(1);
    expect(us50.alerts[0].message).toBe('UNSTABLE SNOW US-50 CLOSED AT SLY PARK');
    expect(us50.alerts[0].isClosure).toBe(true);
  });

  it('ignores US-50 closure signs posted on I-80 and ignores truck-only MAX/TS for passenger severity', () => {
    const result = parseCaltransRoadData({
      ccRows: [
        {
          cc: {
            inService: 'true',
            location: { route: 'I-80', direction: 'West', locationName: 'Mogul', elevation: '4724' },
            statusData: { status: 'TS' },
          },
        },
      ],
      cmsRows: [
        {
          cms: {
            inService: 'True',
            location: { route: 'I-80', direction: 'East', locationName: '160 - Chiles Rd' },
            message: {
              phase1: {
                phase1Line1: 'UNSTABLE SNOW',
                phase1Line2: 'US-50 CLOSED',
                phase1Line3: 'AT SLY PARK',
              },
            },
          },
        },
        {
          cms: {
            inService: 'True',
            location: { route: 'I-80', direction: 'East', locationName: 'Soda Springs' },
            message: {
              phase1: {
                phase1Line1: 'REST AREA CLOSED',
              },
            },
          },
        },
      ],
    });

    const i80 = result.corridors.find((c) => c.id === 'i-80')!;
    expect(i80.severity).toBe('open');
    expect(i80.truckAdvisory).toBe(true);
    expect(i80.summary).toContain('Open for passenger vehicles');
    expect(i80.alerts).toHaveLength(0);
  });

  it('treats SR-89 Monitor Pass as a seasonal note while keeping Emerald Bay closures and D10 SR-88 closures active', () => {
    const result = parseCaltransRoadData({
      ccRows: [
        {
          cc: {
            inService: 'true',
            location: { route: 'SR-89', direction: 'East', locationName: 'MONITOR PASS', elevation: '5731' },
            statusData: { status: 'ROAD CLOSED' },
          },
        },
        {
          cc: {
            inService: 'true',
            location: { route: 'SR-89', direction: 'North', locationName: 'Luther Pass', elevation: '7732' },
            statusData: { status: 'R-2' },
          },
        },
        {
          cc: {
            inService: 'true',
            location: {
              route: 'SR-88',
              direction: 'East',
              locationName: 'EAST OF CAPLES LAKE - CARSON PASS',
              elevation: '7880',
            },
            statusData: { status: 'ROAD CLOSED' },
          },
        },
      ],
      cmsRows: [],
    });

    const sr89 = result.corridors.find((c) => c.id === 'sr-89')!;
    expect(sr89.severity).toBe('r2');
    expect(sr89.seasonalNotes).toEqual(['Monitor Pass closed (seasonal)']);

    const sr88 = result.corridors.find((c) => c.id === 'sr-88')!;
    expect(sr88.severity).toBe('closed');
    expect(sr88.closedLocations[0]).toContain('Carson Pass');
  });
});
