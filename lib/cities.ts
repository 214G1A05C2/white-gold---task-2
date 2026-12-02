export const CITY_IDS = [
  "toronto",
  "mississauga",
  "brampton",
  "vaughan",
  "oakville",
  "milton",
] as const;

export type CityId = (typeof CITY_IDS)[number];

export interface City {
  id: CityId;
  name: string;
  area: string;
  latitude: number;
  longitude: number;
}

/**
 * Coordinates are the city centres used by Open-Meteo. Keeping them in the
 * repo makes the API call deterministic and avoids a second geocoding call.
 */
export const CITIES: readonly City[] = [
  {
    id: "toronto",
    name: "Toronto",
    area: "Downtown & the core",
    latitude: 43.6532,
    longitude: -79.3832,
  },
  {
    id: "mississauga",
    name: "Mississauga",
    area: "Square One & the lakeshore",
    latitude: 43.589,
    longitude: -79.6441,
  },
  {
    id: "brampton",
    name: "Brampton",
    area: "Downtown & the north end",
    latitude: 43.7315,
    longitude: -79.7624,
  },
  {
    id: "vaughan",
    name: "Vaughan",
    area: "Woodbridge & Vaughan Metropolitan Centre",
    latitude: 43.8361,
    longitude: -79.4983,
  },
  {
    id: "oakville",
    name: "Oakville",
    area: "Old Oakville & the lakeshore",
    latitude: 43.4675,
    longitude: -79.6877,
  },
  {
    id: "milton",
    name: "Milton",
    area: "Downtown Milton & the escarpment",
    latitude: 43.5183,
    longitude: -79.8774,
  },
];

const cityById = new Map<string, City>(CITIES.map((city) => [city.id, city]));

export function isCityId(value: string): value is CityId {
  return cityById.has(value);
}

export function getCity(id: CityId): City {
  const city = cityById.get(id);
  if (!city) {
    throw new Error(`Unknown city: ${id}`);
  }
  return city;
}

export function findCity(id: string): City | undefined {
  return cityById.get(id);
}
