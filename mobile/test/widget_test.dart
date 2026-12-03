import 'package:classcheck/config.dart';
import 'package:classcheck/main.dart';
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
      apkUrl: 'https://classcheck-school.netlify.app/apps',
      notes: 'Update',
    );
    const same = AppUpdateInfo(
      version: AppConfig.appVersion,
      build: AppConfig.appBuild,
      mandatory: false,
      apkUrl: 'https://classcheck-school.netlify.app/apps',
      notes: 'Same',
    );
    expect(newer.hasUpdate, isTrue);
    expect(same.hasUpdate, isFalse);
  });
}
