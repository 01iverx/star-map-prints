import { describe, expect, it } from 'vitest';
import { Horizon, MakeTime, Observer } from 'astronomy-engine';
import { timeZoneOffsetMinutes, zonedTimeToUtc } from './time';
import { computeSky, moonPhaseName, toHorizontal, twilightFor, zodiacFor } from './sky';
import { project } from './projection';
import { Rotation_EQD_HOR } from 'astronomy-engine';
import { moonLitPath } from '../poster/moon';
import { liftBlack } from '../poster/config';
import { formatCoordinates, formatMoment } from '../poster/format';
import { monogram, sealText } from '../poster/Signature';

describe('time zones', () => {
  it('converts the Shenzhen sample to UTC', () => {
    expect(zonedTimeToUtc('2026-10-24', '18:06', 'Asia/Shanghai').toISOString()).toBe('2026-10-24T10:06:00.000Z');
  });

  it('handles DST in summer and winter', () => {
    expect(zonedTimeToUtc('2026-07-04', '21:30', 'America/New_York').toISOString()).toBe('2026-07-05T01:30:00.000Z');
    expect(zonedTimeToUtc('2026-01-15', '09:00', 'Europe/London').toISOString()).toBe('2026-01-15T09:00:00.000Z');
    expect(zonedTimeToUtc('2026-07-15', '09:00', 'Europe/London').toISOString()).toBe('2026-07-15T08:00:00.000Z');
  });

  it('picks the first occurrence in a DST overlap and shifts forward in a gap', () => {
    // US clocks fall back at 02:00 on 2026-11-01: 01:30 happens twice.
    expect(zonedTimeToUtc('2026-11-01', '01:30', 'America/New_York').toISOString()).toBe('2026-11-01T05:30:00.000Z');
    // US clocks spring forward at 02:00 on 2026-03-08: 02:30 does not exist.
    expect(zonedTimeToUtc('2026-03-08', '02:30', 'America/New_York').toISOString()).toBe('2026-03-08T07:30:00.000Z');
  });

  it('handles years below 100 (Date.UTC would map them to 19xx)', () => {
    const want = new Date(Date.UTC(2000, 5, 1, 12));
    want.setUTCFullYear(50);
    expect(zonedTimeToUtc('0050-06-01', '12:00', 'UTC').getTime()).toBe(want.getTime());
    expect(timeZoneOffsetMinutes(want, 'UTC')).toBe(0);
  });

  it('supports half-hour zones and the southern hemisphere', () => {
    expect(timeZoneOffsetMinutes(new Date('2026-06-01T00:00:00Z'), 'Asia/Kolkata')).toBe(330);
    expect(zonedTimeToUtc('2026-01-10', '20:00', 'Australia/Sydney').toISOString()).toBe('2026-01-10T09:00:00.000Z');
  });
});

describe('sky computation', () => {
  const utc = new Date('2026-10-24T10:06:00Z');
  const lat = 22.54;
  const lon = 114.06;
  const sky = computeSky({ utc, latitude: lat, longitude: lon });

  it('only keeps stars above the horizon', () => {
    expect(sky.stars.length).toBeGreaterThan(1500);
    expect(sky.stars.every((s) => s.alt > 0)).toBe(true);
  });

  it('puts the celestial pole at an altitude equal to the latitude', () => {
    expect(sky.grid.pole.alt).toBeCloseTo(lat, 1);
    expect(Math.min(sky.grid.pole.az, 360 - sky.grid.pole.az)).toBeLessThan(0.5);
  });

  it('agrees with Astronomy Engine Horizon() for an equator-of-date position', () => {
    const time = MakeTime(utc);
    const obs = new Observer(lat, lon, 0);
    const rot = Rotation_EQD_HOR(time, obs);
    // Sirius-like position, of date
    const raH = 6.77;
    const dec = -16.74;
    const ours = toHorizontal(raH * 15, dec, rot, time);
    const ref = Horizon(time, obs, raH, dec);
    expect(ours.alt).toBeCloseTo(ref.altitude, 3);
    expect(ours.az).toBeCloseTo(ref.azimuth, 3);
  });

  it('reports a dusk sun for the Shenzhen sample (sunset is ~17:50 local)', () => {
    expect(sky.sun.alt).toBeLessThan(0);
    expect(sky.sun.alt).toBeGreaterThan(-8);
    expect(['civil', 'nautical']).toContain(sky.twilight);
  });

  it('gives Scorpio for 24 October and correct twilight bands', () => {
    expect(zodiacFor(MakeTime(utc)).en).toBe('Scorpio');
    expect(twilightFor(10)).toBe('day');
    expect(twilightFor(-3)).toBe('civil');
    expect(twilightFor(-20)).toBe('night');
  });

  it('names moon phases', () => {
    expect(moonPhaseName(0)).toBe('new');
    expect(moonPhaseName(90)).toBe('firstQuarter');
    expect(moonPhaseName(180)).toBe('full');
    expect(moonPhaseName(350)).toBe('new');
  });
});

describe('seal and monogram', () => {
  it('pads names to four seal characters the traditional way', () => {
    expect(sealText('段云逸')).toEqual(['段', '云', '逸', '印']);
    expect(sealText('张三')).toEqual(['张', '三', '之', '印']);
    expect(sealText('李')).toEqual(['李', '印']);
    expect(sealText('欧阳修文')).toEqual(['欧', '阳', '修', '文']);
    expect(sealText('홍길동')).toEqual(['홍', '길', '동', '인']);
    expect(sealText('さくら')).toEqual(['さ', 'く', 'ら']);
  });

  it('uses first and last initials for Latin names', () => {
    expect(monogram('Chen Kun')).toBe('CK');
    expect(monogram('Ada')).toBe('A');
    expect(monogram('jean luc picard')).toBe('JP');
  });
});

describe('projection', () => {
  it('maps zenith to centre, north up, east left', () => {
    expect(project({ alt: 90, az: 0 }, 100)).toEqual([-0, -0]);
    const [nx, ny] = project({ alt: 0, az: 0 }, 100);
    expect(nx).toBeCloseTo(0);
    expect(ny).toBeCloseTo(-100);
    const [ex, ey] = project({ alt: 0, az: 90 }, 100);
    expect(ex).toBeCloseTo(-100);
    expect(ey).toBeCloseTo(0);
  });
});

describe('poster helpers', () => {
  it('draws no moon at new moon and a disc otherwise', () => {
    expect(moonLitPath(10, 0)).toBe('');
    expect(moonLitPath(10, 180)).toContain('A');
  });

  it('lifts blacks without touching lighter colours', () => {
    expect(liftBlack('#000000', 18)).toBe('#121212');
    expect(liftBlack('#f3eee4', 18)).toBe('#f3eee4');
  });

  it('formats the poster lines', () => {
    expect(formatMoment('2026-10-24', '18:06', 'en')).toBe('24th October 2026 · 6:06 PM');
    expect(formatMoment('2026-10-24', '00:05', 'zh')).toBe('2026年10月24日 00:05');
    expect(formatCoordinates(22.5431, 114.0579, 'en')).toBe('22.5431° N · 114.0579° E');
    expect(formatCoordinates(-33.8688, -70.6, 'zh')).toBe('南纬 33.8688° · 西经 70.6000°');
    expect(formatCoordinates(-0.00001, -0.00001, 'en')).toBe('0.0000° N · 0.0000° E');
  });

  it('formats dates and coordinates in every poster language', () => {
    const d = (l: Parameters<typeof formatMoment>[2]) => formatMoment('2026-10-24', '18:06', l);
    expect(d('zh-Hant')).toBe('2026年10月24日 18:06');
    expect(d('ja')).toBe('2026年10月24日 18:06');
    expect(d('ko')).toContain('2026년 10월 24일');
    expect(d('fr')).toContain('24 octobre 2026');
    expect(d('es')).toContain('24 de octubre de 2026');
    expect(d('de')).toContain('24. Oktober 2026');
    for (const l of ['zh-Hant', 'ja', 'ko', 'fr', 'es', 'de'] as const) expect(d(l)).toContain('18:06');
    expect(formatCoordinates(48.8566, 2.3522, 'fr')).toBe('48.8566° N · 2.3522° E');
    expect(formatCoordinates(40.4, -3.7, 'es')).toBe('40.4000° N · 3.7000° O');
    expect(formatCoordinates(52.52, 13.405, 'de')).toBe('52.5200° N · 13.4050° O');
    expect(formatCoordinates(35.68, 139.76, 'ja')).toBe('北緯 35.6800° · 東経 139.7600°');
    expect(formatCoordinates(25.03, 121.56, 'zh-Hant')).toBe('北緯 25.0300° · 東經 121.5600°');
    expect(formatCoordinates(37.56, 126.97, 'ko')).toBe('북위 37.5600° · 동경 126.9700°');
  });
});
