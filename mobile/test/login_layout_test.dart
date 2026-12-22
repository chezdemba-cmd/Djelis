import 'package:djelis_mobile/core/theme/app_theme.dart';
import 'package:djelis_mobile/features/auth/auth.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

class _LocalRepository extends Fake implements AuthRepository {}

void main() {
  for (final size in [const Size(320, 640), const Size(1024, 1366)]) {
    testWidgets('Connexion et inscription sur ${size.width} px',
        (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = size;
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);

      await tester.pumpWidget(
        BlocProvider(
          create: (_) => AuthBloc(repository: _LocalRepository()),
          child:
              MaterialApp(theme: AppTheme.darkTheme, home: const LoginScreen()),
        ),
      );
      final email = find.byType(TextFormField).first;
      final field = tester.getRect(email);
      expect(field.width, size.width.clamp(0, 520) - 48);
      expect(field.center.dx, size.width / 2);
      expect(find.text('Mot de passe oublié ?'), findsOneWidget);

      Future<void> tapText(String label) async {
        final target = find.text(label);
        await tester.ensureVisible(target);
        await tester.pumpAndSettle();
        await tester.tap(target);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      }

      await tapText('Se connecter');
      expect(find.text('Champ requis'), findsNWidgets(2));
      await tapText('Téléphone');
      expect(find.text('Numéro de Téléphone'), findsOneWidget);
      expect(find.text('Mot de passe oublié ?'), findsNothing);
      await tapText("S'inscrire");
      expect(find.text('Déjà un compte ?'), findsOneWidget);
      await tapText('Email');
      expect(find.text('Adresse Email'), findsOneWidget);
      expect(find.text('Mot de passe oublié ?'), findsNothing);
    });
  }
}
