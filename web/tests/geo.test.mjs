import test from "node:test";
import assert from "node:assert/strict";
import {
  createRegularPolygon,
  distanceToPolygonMeters,
  evaluateGeofence,
  evaluateMultiGeofence,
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

test("evaluateMultiGeofence определяет основной корпус, активный филиал и ближайшую точку", () => {
  const school = {
    name: "Основной корпус",
    latitude: 41.3111,
    longitude: 69.2797,
    radius_meters: 100,
    geofence_polygon: null,
  };
  const branches = [
    {
      id: "b-active",
      name: "Филиал №2 (Юнусабад)",
      latitude: 41.365,
      longitude: 69.29,
      radius_meters: 150,
      geofence_polygon: null,
      is_active: true,
    },
    {
      id: "b-inactive",
      name: "Закрытый филиал",
      latitude: 41.25,
      longitude: 69.2,
      radius_meters: 150,
      geofence_polygon: null,
      is_active: false,
    },
  ];

  // Внутри активного филиала
  const inBranch = evaluateMultiGeofence(41.3651, 69.2901, school, branches);
  assert.equal(inBranch.inZone, true);
  assert.equal(inBranch.branchId, "b-active");
  assert.equal(inBranch.locationName, "Филиал №2 (Юнусабад)");

  // Неактивный филиал игнорируется
  const inInactive = evaluateMultiGeofence(41.25, 69.2, school, branches);
  assert.equal(inInactive.inZone, false);
  assert.equal(inInactive.branchId, null);

  // Снаружи всех — возвращается ближайший корпус
  const nearBranch = evaluateMultiGeofence(41.368, 69.29, school, branches);
  assert.equal(nearBranch.inZone, false);
  assert.equal(nearBranch.branchId, "b-active");
});
