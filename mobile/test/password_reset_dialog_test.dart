import 'package:djelis_mobile/core/errors/app_exception.dart';
import 'package:djelis_mobile/features/auth/presentation/screens/password_reset_dialog.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('rejects invalid addresses then submits the corrected address',
      (tester) async {
    final requests = <String>[];
    await tester.pumpWidget(MaterialApp(
        home: PasswordResetDialog(
      initialEmail: 'incorrect',
      request: (email) async => requests.add(email),
    )));
    await tester.tap(find.text('Recevoir le lien'));
    await tester.pumpAndSettle();
    expect(requests, isEmpty);
    expect(find.text('Vérifiez votre adresse e-mail.'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField), ' user@example.org ');
    await tester.tap(find.text('Recevoir le lien'));
    await tester.pumpAndSettle();
    expect(requests, ['user@example.org']);
    expect(find.textContaining('Si un compte correspond'), findsOneWidget);
    expect(find.text('Recevoir le lien'), findsNothing);
  });

  testWidgets('keeps the form open after a rate limit and allows a retry',
      (tester) async {
    var calls = 0;
    await tester.pumpWidget(MaterialApp(
        home: PasswordResetDialog(
      initialEmail: 'user@example.org',
      request: (_) async {
        if (++calls == 1) throw const AppException('limit', statusCode: 429);
      },
    )));
    await tester.tap(find.text('Recevoir le lien'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Trop de demandes'), findsOneWidget);
    await tester.tap(find.text('Recevoir le lien'));
    await tester.pumpAndSettle();
    expect(find.text('Fermer'), findsOneWidget);
  });
}
