import 'package:classcheck/config.dart';
import 'package:classcheck/main.dart';
import 'package:classcheck/services/attendance_service.dart';
import 'package:classcheck/services/update_service.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Shows configuration hint when dart-defines are omitted', (tester) async {
    await tester.pumpWidget(const ClassCheckApp());
    expect(find.textContaining('Приложение не настроено'), findsOneWidget);
  });

  test('AppUpdateInfo compares build numbers cleanly', () {
    const newer = AppUpdateInfo(
      version: '1.0.9',
      build: AppConfig.appBuild + 1,
      mandatory: false,
      apkUrl: 'https://phant0mcyber01-hud.github.io/ClassCheck/apps',
      notes: 'Update',
    );
    const same = AppUpdateInfo(
      version: AppConfig.appVersion,
      build: AppConfig.appBuild,
      mandatory: false,
      apkUrl: 'https://phant0mcyber01-hud.github.io/ClassCheck/apps',
      notes: 'Same',
    );
    expect(newer.hasUpdate, isTrue);
    expect(same.hasUpdate, isFalse);
  });

  test('Polygon geofence (4-gon and 5-gon) validates inside and outside coordinates', () {
    final svc = AttendanceService.instance;
    const quad = [
      [55.7518, 37.6176],
      [55.7518, 37.6192],
      [55.7506, 37.6192],
      [55.7506, 37.6176],
    ];
    expect(svc.isPointInPolygon(55.7512, 37.6184, quad), isTrue);
    expect(svc.distanceToPolygonMeters(55.7512, 37.6184, quad), equals(0.0));
    expect(svc.isPointInPolygon(55.7530, 37.6184, quad), isFalse);
    expect(svc.distanceToPolygonMeters(55.7530, 37.6184, quad), greaterThan(100.0));

    const pentagon = [
      [55.7520, 37.6184],
      [55.7515, 37.6195],
      [55.7506, 37.6191],
      [55.7506, 37.6177],
      [55.7515, 37.6173],
    ];
    expect(svc.isPointInPolygon(55.7512, 37.6184, pentagon), isTrue);
    expect(svc.isPointInPolygon(55.7495, 37.6184, pentagon), isFalse);
  });
}
