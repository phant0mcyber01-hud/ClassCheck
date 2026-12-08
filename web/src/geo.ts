import type { School, SchoolBranch } from "./types";

export type LatLng = [number, number];

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

export function isValidPolygon(poly: unknown): poly is LatLng[] {
  if (!Array.isArray(poly) || poly.length < 3 || poly.length > 50) return false;
  return poly.every(
    (pt) =>
      Array.isArray(pt) &&
      pt.length === 2 &&
      typeof pt[0] === "number" &&
      typeof pt[1] === "number" &&
      Number.isFinite(pt[0]) &&
      Number.isFinite(pt[1]) &&
      pt[0] >= -90 &&
      pt[0] <= 90 &&
      pt[1] >= -180 &&
      pt[1] <= 180,
  );
}

/** Проверка попадания точки [lat, lng] внутрь многоугольника (Ray-Casting) */
export function isPointInPolygon(lat: number, lng: number, polygon: LatLng[]): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [latI, lngI] = polygon[i];
    const [latJ, lngJ] = polygon[j];
    const intersect =
      latI > lat !== latJ > lat &&
      lng < ((lngJ - lngI) * (lat - latI)) / (latJ - latI || Number.EPSILON) + lngI;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Расстояние в метрах до ближайшего ребра полигона (0, если точка внутри) */
export function distanceToPolygonMeters(lat: number, lng: number, polygon: LatLng[]): number {
  if (polygon.length < 3) return Number.POSITIVE_INFINITY;
  if (isPointInPolygon(lat, lng, polygon)) return 0;

  const kx = 111320 * Math.cos((lat * Math.PI) / 180);
  const ky = 110540;
  let minDist = Number.POSITIVE_INFINITY;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const ax = (polygon[j][1] - lng) * kx;
    const ay = (polygon[j][0] - lat) * ky;
    const bx = (polygon[i][1] - lng) * kx;
    const by = (polygon[i][0] - lat) * ky;

    const dx = bx - ax;
    const dy = by - ay;
    const segLenSq = dx * dx + dy * dy;
    let dist: number;
    if (segLenSq === 0) {
      dist = Math.hypot(ax, ay);
    } else {
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / segLenSq));
      dist = Math.hypot(ax + t * dx, ay + t * dy);
    }
    if (dist < minDist) minDist = dist;
  }

  return minDist;
}

export function polygonCentroid(polygon: LatLng[]): LatLng {
  if (polygon.length === 0) return [0, 0];
  let sumLat = 0;
  let sumLng = 0;
  for (const [la, ln] of polygon) {
    sumLat += la;
    sumLng += ln;
  }
  return [
    Number((sumLat / polygon.length).toFixed(6)),
    Number((sumLng / polygon.length).toFixed(6)),
  ];
}

export function polygonAreaSqMeters(polygon: LatLng[]): number {
  if (polygon.length < 3) return 0;
  const [cLat, cLng] = polygonCentroid(polygon);
  const kx = 111320 * Math.cos((cLat * Math.PI) / 180);
  const ky = 110540;
  let area = 0;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const x1 = (polygon[j][1] - cLng) * kx;
    const y1 = (polygon[j][0] - cLat) * ky;
    const x2 = (polygon[i][1] - cLng) * kx;
    const y2 = (polygon[i][0] - cLat) * ky;
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) / 2;
}

/** Создаёт правильный N-угольник (4-угольник / 5-угольник и др.) вокруг центра */
export function createRegularPolygon(
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
  sides: number,
): LatLng[] {
  const n = Math.max(3, Math.min(20, Math.round(sides)));
  const kx = 111320 * Math.cos((centerLat * Math.PI) / 180) || 111320;
  const ky = 110540;
  // 4-угольник поворачиваем на 45°, чтобы стороны были параллельны сторонам света; 5-угольник вершиной вверх
  const offsetDeg = n === 4 ? 45 : 90;
  const pts: LatLng[] = [];
  for (let i = 0; i < n; i++) {
    const angle = ((offsetDeg + (360 * i) / n) * Math.PI) / 180;
    const dx = Math.cos(angle) * radiusMeters;
    const dy = Math.sin(angle) * radiusMeters;
    pts.push([
      Number((centerLat + dy / ky).toFixed(6)),
      Number((centerLng + dx / kx).toFixed(6)),
    ]);
  }
  return pts;
}

export function evaluateGeofence(
  lat: number,
  lng: number,
  school: Pick<School, "latitude" | "longitude" | "radius_meters" | "geofence_polygon">,
): { inZone: boolean; distanceMeters: number; mode: "polygon" | "circle" } {
  if (isValidPolygon(school.geofence_polygon)) {
    const dist = distanceToPolygonMeters(lat, lng, school.geofence_polygon);
    return {
      inZone: dist <= 0,
      distanceMeters: dist,
      mode: "polygon",
    };
  }
  const dist = haversineMeters(lat, lng, school.latitude, school.longitude);
  return {
    inZone: dist <= school.radius_meters,
    distanceMeters: dist,
    mode: "circle",
  };
}

/** Проверяет попадание в геозону основного корпуса ИЛИ любого активного филиала школы */
export function evaluateMultiGeofence(
  lat: number,
  lng: number,
  school: Pick<School, "name" | "latitude" | "longitude" | "radius_meters" | "geofence_polygon">,
  branches: Pick<SchoolBranch, "id" | "name" | "latitude" | "longitude" | "radius_meters" | "geofence_polygon" | "is_active">[] = [],
): {
  inZone: boolean;
  distanceMeters: number;
  mode: "polygon" | "circle";
  branchId: string | null;
  locationName: string;
  radiusMeters: number;
} {
  const main = evaluateGeofence(lat, lng, school);
  if (main.inZone) {
    return {
      ...main,
      branchId: null,
      locationName: school.name,
      radiusMeters: school.radius_meters,
    };
  }

  let best = {
    ...main,
    branchId: null as string | null,
    locationName: school.name,
    radiusMeters: school.radius_meters,
  };

  for (const b of branches) {
    if (!b.is_active) continue;
    const res = evaluateGeofence(lat, lng, b);
    if (res.inZone) {
      return {
        ...res,
        branchId: b.id,
        locationName: b.name,
        radiusMeters: b.radius_meters,
      };
    }
    if (res.distanceMeters < best.distanceMeters) {
      best = {
        ...res,
        branchId: b.id,
        locationName: b.name,
        radiusMeters: b.radius_meters,
      };
    }
  }

  return best;
}
