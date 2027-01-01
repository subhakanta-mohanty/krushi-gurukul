export interface RealWorldStation {
  id: string;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  climateNote: string;
}

export interface LiveHourlyPoint {
  hour: number;
  tempC: number;
  rhPct: number;
  solarWm2: number;
  windMs: number;
  rainMmHr: number;
  cloudCoverPct: number;
}

export interface LiveWeatherSnapshot {
  stationId: string;
  stationName: string;
  latitude: number;
  longitude: number;
  elevationM: number;
  tempC: number;
  rhPct: number;
  pressureKpa: number;
  solarWm2: number;
  directNormalWm2: number;
  diffuseWm2: number;
  windMs: number;
  cloudCoverPct: number;
  rainMmHr: number;
  localSolarHour: number;
  fetchedAtIso: string;
  source: 'open-meteo-live';
  hourlyProfile: LiveHourlyPoint[];
}

export interface SolarEphemeris {
  dayOfYear: number;
  declinationDeg: number;
  equationOfTimeMin: number;
  solarElevationDeg: number;
  solarZenithDeg: number;
  solarAzimuthDeg: number;
  airMass: number;
  extraterrestrialWm2: number;
  clearSkyGhiWm2: number;
}

export const REAL_WORLD_STATIONS: RealWorldStation[] = [
  {
    id: 'nashik-in',
    name: 'Nashik Polyhouse Belt',
    region: 'Maharashtra, India',
    latitude: 19.9975,
    longitude: 73.7898,
    elevationM: 584,
    climateNote: 'Semi-arid Deccan plateau · commercial rose, tomato & capsicum hubs',
  },
  {
    id: 'naaldwijk-nl',
    name: 'Westland / Naaldwijk',
    region: 'South Holland, Netherlands',
    latitude: 51.9942,
    longitude: 4.2094,
    elevationM: 2,
    climateNote: 'Maritime high-tech Venlo glasshouse capital · high CO₂ & LED integration',
  },
  {
    id: 'almeria-es',
    name: 'Almería El Ejido',
    region: 'Andalusia, Spain',
    latitude: 36.7763,
    longitude: -2.8145,
    elevationM: 80,
    climateNote: 'Mediterranean coastal arid · intense solar radiation & passive vents',
  },
  {
    id: 'salinas-us',
    name: 'Salinas Valley',
    region: 'California, USA',
    latitude: 36.6777,
    longitude: -121.6555,
    elevationM: 16,
    climateNote: 'Cool marine layer · precision lettuce, pepper & berry production',
  },
  {
    id: 'bhubaneswar-in',
    name: 'Bhubaneswar Coastal Farm',
    region: 'Odisha, India',
    latitude: 20.2961,
    longitude: 85.8245,
    elevationM: 45,
    climateNote: 'Humid tropical coastal · high VPD management & monsoon drainage focus',
  },
];

/**
 * Standard International Barometric Formula: P(z) in kPa from elevation z (m).
 */
export function barometricPressureFromElevationKpa(elevationM: number): number {
  const z = Math.max(-100, Math.min(5000, elevationM));
  const p = 101.325 * Math.pow(1 - 2.25577e-5 * z, 5.25588);
  return Number(p.toFixed(2));
}

export function getDayOfYear(date = new Date()): number {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.max(1, Math.min(365, Math.floor(diff / 86400000)));
}

/**
 * NOAA / Spencer (1971) Astronomical Solar Ephemeris & Kasten-Young (1989) Air Mass.
 * Computes exact solar declination, EoT, zenith, elevation, azimuth, and clear-sky GHI.
 */
export function computeSolarEphemeris(
  latDeg: number,
  dayOfYear: number,
  solarHour: number,
  elevationM = 584,
): SolarEphemeris {
  const doy = Math.max(1, Math.min(365, Math.round(dayOfYear)));
  // Fractional year angle B in radians (Spencer 1971)
  const gamma = ((2 * Math.PI) / 365) * (doy - 1 + (solarHour - 12) / 24);

  // Solar declination (radians -> degrees)
  const declRad =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const declinationDeg = (declRad * 180) / Math.PI;

  // Equation of Time in minutes
  const equationOfTimeMin =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const latRad = (latDeg * Math.PI) / 180;
  const hourAngleRad = (((solarHour - 12) * 15) * Math.PI) / 180;

  const sinElev = Math.max(
    -1,
    Math.min(
      1,
      Math.sin(latRad) * Math.sin(declRad) +
        Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad),
    ),
  );
  const elevRad = Math.asin(sinElev);
  const solarElevationDeg = (elevRad * 180) / Math.PI;
  const solarZenithDeg = 90 - solarElevationDeg;

  // Solar azimuth measured clockwise from North (0..360 deg)
  const cosAz = Math.max(
    -1,
    Math.min(
      1,
      (Math.sin(declRad) - Math.sin(latRad) * sinElev) /
        Math.max(1e-5, Math.cos(latRad) * Math.cos(elevRad)),
    ),
  );
  let azDeg = (Math.acos(cosAz) * 180) / Math.PI;
  if (hourAngleRad > 0) {
    azDeg = 360 - azDeg;
  }

  // Earth-Sun orbital eccentricity correction (Solar Constant I_sc = 1361 W/m²)
  const eccFactor = 1 + 0.033 * Math.cos((2 * Math.PI * doy) / 365);
  const extraterrestrialWm2 = sinElev > 0 ? 1361 * eccFactor * sinElev : 0;

  // Kasten & Young (1989) relative optical Air Mass with pressure correction
  let airMass = 38;
  let clearSkyGhiWm2 = 0;
  if (solarElevationDeg > 0.5) {
    const zRad = (solarZenithDeg * Math.PI) / 180;
    const am0 = 1 / (Math.cos(zRad) + 0.50572 * Math.pow(96.07995 - solarZenithDeg, -1.6364));
    const pRatio = barometricPressureFromElevationKpa(elevationM) / 101.325;
    airMass = Math.min(38, am0 * pRatio);
    // Meinel & Meinel / FAO-56 clear-sky transmittance model (a_s + b_s ≈ 0.75 + 2e-5*z)
    const tauBeam = 0.765 * Math.pow(0.7, Math.pow(airMass, 0.678)) + 0.14;
    clearSkyGhiWm2 = Math.max(0, Math.min(1180, extraterrestrialWm2 * Math.min(0.84, tauBeam)));
  }

  return {
    dayOfYear: doy,
    declinationDeg: Number(declinationDeg.toFixed(2)),
    equationOfTimeMin: Number(equationOfTimeMin.toFixed(1)),
    solarElevationDeg: Number(solarElevationDeg.toFixed(1)),
    solarZenithDeg: Number(solarZenithDeg.toFixed(1)),
    solarAzimuthDeg: Number(azDeg.toFixed(1)),
    airMass: Number(airMass.toFixed(2)),
    extraterrestrialWm2: Math.round(extraterrestrialWm2),
    clearSkyGhiWm2: Math.round(clearSkyGhiWm2),
  };
}

interface OpenMeteoResponse {
  elevation?: number;
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    surface_pressure?: number;
    shortwave_radiation?: number;
    direct_normal_irradiance?: number;
    diffuse_radiation?: number;
    wind_speed_10m?: number;
    cloud_cover?: number;
    precipitation?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    relative_humidity_2m?: number[];
    shortwave_radiation?: number[];
    wind_speed_10m?: number[];
    precipitation?: number[];
    cloud_cover?: number[];
  };
}

/**
 * Fetches live real-world meteorological & solar irradiance data from Open-Meteo (WMO / ICON / GFS).
 */
export async function fetchLiveStationWeather(
  station: RealWorldStation,
  signal?: AbortSignal,
): Promise<LiveWeatherSnapshot> {
  const params = new URLSearchParams({
    latitude: station.latitude.toFixed(4),
    longitude: station.longitude.toFixed(4),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'surface_pressure',
      'shortwave_radiation',
      'direct_normal_irradiance',
      'diffuse_radiation',
      'wind_speed_10m',
      'cloud_cover',
      'precipitation',
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'shortwave_radiation',
      'wind_speed_10m',
      'precipitation',
      'cloud_cover',
    ].join(','),
    wind_speed_unit: 'ms',
    forecast_days: '1',
    timezone: 'auto',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const data = (await res.json()) as OpenMeteoResponse;
  const cur = data.current;
  if (!cur || typeof cur.temperature_2m !== 'number') {
    throw new Error('Malformed meteorological payload');
  }

  // Extract local solar clock hour from Open-Meteo timezone-aware ISO timestamp (YYYY-MM-DDTHH:MM)
  let localSolarHour = 12.0;
  if (typeof cur.time === 'string') {
    const m = cur.time.match(/T(\d{2}):(\d{2})/);
    if (m) {
      localSolarHour = Number((Number(m[1]) + Number(m[2]) / 60).toFixed(2));
    }
  }

  const elevationM = typeof data.elevation === 'number' ? Math.round(data.elevation) : station.elevationM;
  const pressureKpa =
    typeof cur.surface_pressure === 'number'
      ? Number((cur.surface_pressure / 10).toFixed(2))
      : barometricPressureFromElevationKpa(elevationM);

  const hourlyProfile: LiveHourlyPoint[] = [];
  const hTimes = data.hourly?.time ?? [];
  for (let i = 0; i < Math.min(24, hTimes.length); i++) {
    hourlyProfile.push({
      hour: i,
      tempC: Number((data.hourly?.temperature_2m?.[i] ?? cur.temperature_2m).toFixed(1)),
      rhPct: Math.round(data.hourly?.relative_humidity_2m?.[i] ?? cur.relative_humidity_2m ?? 55),
      solarWm2: Math.round(data.hourly?.shortwave_radiation?.[i] ?? cur.shortwave_radiation ?? 0),
      windMs: Number((data.hourly?.wind_speed_10m?.[i] ?? cur.wind_speed_10m ?? 2.2).toFixed(1)),
      rainMmHr: Number((data.hourly?.precipitation?.[i] ?? cur.precipitation ?? 0).toFixed(1)),
      cloudCoverPct: Math.round(data.hourly?.cloud_cover?.[i] ?? cur.cloud_cover ?? 25),
    });
  }

  return {
    stationId: station.id,
    stationName: station.name,
    latitude: station.latitude,
    longitude: station.longitude,
    elevationM,
    tempC: Number(cur.temperature_2m.toFixed(1)),
    rhPct: Math.round(Math.max(10, Math.min(100, cur.relative_humidity_2m ?? 55))),
    pressureKpa,
    solarWm2: Math.round(Math.max(0, cur.shortwave_radiation ?? 0)),
    directNormalWm2: Math.round(Math.max(0, cur.direct_normal_irradiance ?? 0)),
    diffuseWm2: Math.round(Math.max(0, cur.diffuse_radiation ?? 0)),
    windMs: Number(Math.max(0.2, cur.wind_speed_10m ?? 2.0).toFixed(1)),
    cloudCoverPct: Math.round(Math.max(0, Math.min(100, cur.cloud_cover ?? 20))),
    rainMmHr: Number(Math.max(0, cur.precipitation ?? 0).toFixed(1)),
    localSolarHour,
    fetchedAtIso: new Date().toISOString(),
    source: 'open-meteo-live',
    hourlyProfile,
  };
}

/**
 * Smoothly interpolates an hourly live meteorological forecast profile at any fractional hour [0..24).
 */
export function sampleLiveWeatherAtHour(
  live: LiveWeatherSnapshot,
  solarHour: number,
): {
  tempC: number;
  rhPct: number;
  solarWm2: number;
  windMs: number;
  rainMmHr: number;
  cloudCoverPct: number;
} {
  if (!live.hourlyProfile || live.hourlyProfile.length < 2) {
    return {
      tempC: live.tempC,
      rhPct: live.rhPct,
      solarWm2: live.solarWm2,
      windMs: live.windMs,
      rainMmHr: live.rainMmHr,
      cloudCoverPct: live.cloudCoverPct,
    };
  }
  const h = ((solarHour % 24) + 24) % 24;
  const idx0 = Math.floor(h) % live.hourlyProfile.length;
  const idx1 = (idx0 + 1) % live.hourlyProfile.length;
  const frac = h - Math.floor(h);
  const a = live.hourlyProfile[idx0];
  const b = live.hourlyProfile[idx1];
  const lerp = (x: number, y: number) => x + (y - x) * frac;

  return {
    tempC: Number(lerp(a.tempC, b.tempC).toFixed(1)),
    rhPct: Math.round(Math.max(12, Math.min(99, lerp(a.rhPct, b.rhPct)))),
    solarWm2: Math.round(Math.max(0, lerp(a.solarWm2, b.solarWm2))),
    windMs: Number(Math.max(0.2, lerp(a.windMs, b.windMs)).toFixed(1)),
    rainMmHr: Number(Math.max(0, lerp(a.rainMmHr, b.rainMmHr)).toFixed(1)),
    cloudCoverPct: Math.round(Math.max(0, Math.min(100, lerp(a.cloudCoverPct, b.cloudCoverPct)))),
  };
}
