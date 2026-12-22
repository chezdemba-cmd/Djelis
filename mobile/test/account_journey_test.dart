import 'package:djelis_mobile/app/app_router.dart';
import 'package:djelis_mobile/core/config/app_config.dart';
import 'package:djelis_mobile/core/network/api_client.dart';
import 'package:djelis_mobile/core/storage/secure_storage_service.dart';
import 'package:djelis_mobile/core/theme/app_theme.dart';
import 'package:djelis_mobile/features/auth/auth.dart';
import 'package:djelis_mobile/features/catalog/catalog.dart';
import 'package:djelis_mobile/features/profile/profile.dart';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('Compte mobile, profil Jeunesse, catalogue filtré, déconnexion',
      (tester) async {
    await tester.runAsync(() async {
      final loader = FontLoader('Outfit')
        ..addFont(rootBundle.load('assets/fonts/Outfit.ttf'));
      await loader.load();
    });
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 640);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    FlutterSecureStorage.setMockInitialValues({});
    AppConfig.init();
    final storage = SecureStorageService();
    final api = ApiClient(storage);
    final profile = ProfileRepository(api: api, storage: storage);
    final auth = AuthRepository(api: api, storage: storage);
    final catalog = CatalogRepository(api: api);
    addTearDown(() => api.dio.close());
    final seen = <String>[];
    api.dio.interceptors
        .add(InterceptorsWrapper(onRequest: (req, handler) async {
      seen.add(req.path);
      // Laisser le routeur afficher la page avant la réponse du service simulé.
      await Future<void>.delayed(const Duration(milliseconds: 90));
      Object data = switch (req.path) {
        '/auth/login' => {
            'access_token': 'fictif',
            'refresh_token': 'local',
            'user': {'id': 'user', 'email': 'test@example.org'}
          },
        '/profiles' => [
            {'id': '1', 'name': 'Principal'},
            {'id': '2', 'name': 'Junior', 'isChild': true}
          ],
        '/catalogue/contents' => {
            'sections': [
              {
                'id': 'sons',
                'categories': ['Tradi', 'Rap']
              },
              {
                'id': 'clips',
                'categories': ['Tradi', 'Rap']
              },
              {
                'id': 'recits',
                'categories': ['Contes']
              },
              {
                'id': 'podcasts',
                'categories': ['Culture']
              },
              {
                'id': 'live',
                'categories': ['Concerts', 'Émissions']
              },
            ],
            'data': [
              {
                'id': '03',
                'title': 'Son mandingue',
                'type': 'audio',
                'section': 'sons',
                'subcategory': 'Tradi'
              },
              {
                'id': '04',
                'title': 'Festival test',
                'type': 'audio',
                'section': 'live',
                'subcategory': 'Concerts',
                'youtube_id': 'example0003'
              },
              {
                'id': '05',
                'title': 'Radio test',
                'type': 'audio',
                'section': 'live',
                'subcategory': 'Émissions',
                'youtube_id': 'example0004'
              },
              {
                'id': '01',
                'title': 'Titre famille',
                'subcategory': 'Rap',
                'type': 'audio',
                'youtube_id': 'example0001',
                'age_rating': 'G'
              },
              {
                'id': '02',
                'title': 'Titre adulte',
                'type': 'audio',
                'youtube_id': 'example0002',
                'age_rating': '18+'
              }
            ]
          },
        '/catalogue/featured' || '/auth/logout' => <String, dynamic>{},
        _ => throw StateError('Requête imprévue ${req.path}'),
      };
      handler
          .resolve(Response(requestOptions: req, data: data, statusCode: 200));
    }));
    await tester.pumpWidget(RepositoryProvider<CatalogRepository>.value(
        value: catalog,
        child: MultiBlocProvider(
            providers: [
              BlocProvider(
                  create: (_) => AuthBloc(repository: auth)
                    ..add(const AuthCheckSession())),
              BlocProvider(
                  create: (_) => CatalogBloc(repository: catalog)
                    ..add(const CatalogLoadFeatured())),
              BlocProvider(
                  create: (_) => ProfileBloc(repository: profile)
                    ..add(const ProfileLoad())),
            ],
            child: BlocListener<AuthBloc, AuthState>(
                listenWhen: (a, b) => a.runtimeType != b.runtimeType,
                listener: (context, state) {
                  if (state is AuthAuthenticated)
                    context.read<ProfileBloc>().add(const ProfileLoad());
                  if (state is AuthUnauthenticated)
                    context.read<ProfileBloc>().add(const ProfileCleared());
                },
                child: MaterialApp.router(
                    theme: AppTheme.darkTheme,
                    routerConfig: AppRouter.router)))));

    // Les indicateurs de chargement peuvent tourner pendant les transitions.
    Future<void> waitForText(String text) async {
      final target = find.text(text);
      for (int i = 0; i < 40 && target.evaluate().isEmpty; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      await tester.pumpAndSettle(const Duration(milliseconds: 100),
          EnginePhase.sendSemanticsUpdate, const Duration(seconds: 5));
      expect(target, findsOneWidget);
    }

    await waitForText('Se connecter');

    await tester.enterText(
        find.byType(TextFormField).first, 'test@example.org');
    await tester.enterText(find.byType(TextFormField).last, 'LocalExample123');
    await tester.tap(find.text('Se connecter'));
    await waitForText('Junior');
    expect(seen, contains('/auth/login'));

    await tester.tap(find.text('Junior'));
    await waitForText('Son mandingue');
    Future<void> choose(String label) async {
      await tester.tap(find.text(label).first);
      await tester.pumpAndSettle();
    }

    expect(find.text('Titre famille'), findsNothing);
    await choose('Clips');
    expect(find.text('Titre famille'), findsWidgets);
    expect(find.text('Titre adulte'), findsNothing);
    await choose('Tradi');
    expect(find.text('Titre famille'), findsNothing);
    await choose('Rap');
    expect(find.text('Titre famille'), findsOneWidget);
    await choose('Récits');
    expect(find.text('Contes'), findsOneWidget);
    await choose('Podcasts');
    expect(find.text('Culture'), findsOneWidget);
    await choose('Live');
    expect(find.text('Festival test'), findsOneWidget);
    expect(find.text('Radio test'), findsOneWidget);
    await choose('Concerts');
    expect(find.text('Radio test'), findsNothing);
    await choose('Émissions');
    expect(find.text('Festival test'), findsNothing);
    expect(find.text('Radio test'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.account_circle_outlined));
    await waitForText('Mon compte');
    await tester.ensureVisible(find.text('Se déconnecter'));
    await tester.tap(find.text('Se déconnecter'));
    await waitForText('Se déconnecter ?');
    await tester.tap(find.widgetWithText(FilledButton, 'Se déconnecter'));
    await waitForText('Se connecter');
    expect(seen, contains('/auth/logout'));
    expect(await storage.getAccessToken(), isNull);
    expect(await storage.getSelectedProfile(), isNull);
    expect(tester.takeException(), isNull);
  });
}
