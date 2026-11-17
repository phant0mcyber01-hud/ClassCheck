import 'package:classcheck/main.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Shows configuration hint when dart-defines are omitted', (tester) async {
    await tester.pumpWidget(const ClassCheckApp());
    expect(find.textContaining('Приложение не настроено'), findsOneWidget);
  });
}
