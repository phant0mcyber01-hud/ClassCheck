import test from "node:test";
import assert from "node:assert/strict";
import {
  createRegularPolygon,
  distanceToPolygonMeters,
  evaluateGeofence,
  isPointInPolygon,
  isValidPolygon,
  polygonAreaSqMeters,
  polygonCentroid,
} from "../src/geo.ts";

test("валидация и расчёты полигональной геозоны (4-угольник и 5-угольник)", () => {
  const centerLat = 41.3111;
  const centerLng = 69.2797;

  assert.equal(isValidPolygon(null), false);
  assert.equal(isValidPolygon([[41.31, 69.27], [41.32, 69.28]]), false); // меньше 3 точек

  // 4-угольник радиусом ~80м
  const quad = createRegularPolygon(centerLat, centerLng, 80, 4);
  assert.equal(quad.length, 4);
  assert.equal(isValidPolygon(quad), true);
  assert.equal(isPointInPolygon(centerLat, centerLng, quad), true);
  assert.equal(distanceToPolygonMeters(centerLat, centerLng, quad), 0);

  // Точка примерно в 120м севернее центра находится вне 4-угольника
  const farLat = centerLat + 120 / 110540;
  assert.equal(isPointInPolygon(farLat, centerLng, quad), false);
  const dOut = distanceToPolygonMeters(farLat, centerLng, quad);
  assert.ok(dOut > 40 && dOut < 90, `Ожидалась дистанция ~63м, получено ${dOut}`);

  // 5-угольник
  const pentagon = createRegularPolygon(centerLat, centerLng, 100, 5);
  assert.equal(pentagon.length, 5);
  assert.equal(isPointInPolygon(centerLat, centerLng, pentagon), true);
  const area = polygonAreaSqMeters(pentagon);
  assert.ok(area > 20000 && area < 26000, `Площадь 5-угольника ~23776 м², получено ${area}`);

  const [cLat, cLng] = polygonCentroid(pentagon);
  assert.ok(Math.abs(cLat - centerLat) < 0.0001);
  assert.ok(Math.abs(cLng - centerLng) < 0.0001);
});

test("evaluateGeofence переключается между полигоном и кругом", () => {
  const quad = createRegularPolygon(55.751244, 37.618423, 60, 4);
  const polyEvalInside = evaluateGeofence(55.751244, 37.618423, {
    latitude: 55.751244,
    longitude: 37.618423,
    radius_meters: 80,
    geofence_polygon: quad,
  });
  assert.equal(polyEvalInside.mode, "polygon");
  assert.equal(polyEvalInside.inZone, true);
  assert.equal(polyEvalInside.distanceMeters, 0);

  const circleEval = evaluateGeofence(55.751244, 37.618423, {
    latitude: 55.751244,
    longitude: 37.618423,
    radius_meters: 80,
    geofence_polygon: null,
  });
  assert.equal(circleEval.mode, "circle");
  assert.equal(circleEval.inZone, true);
  assert.ok(circleEval.distanceMeters < 0.1);
});
