import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:just_audio_background/just_audio_background.dart';
import 'package:sentry_flutter/sentry_flutter.dart';
import 'core/config/app_config.dart';
import 'app/app_router.dart';
import 'core/theme/app_theme.dart';
import 'core/network/api_client.dart';
import 'core/storage/secure_storage_service.dart';
import 'features/auth/auth.dart';
import 'features/catalog/catalog.dart';
import 'features/profile/profile.dart';
import 'features/subscription/subscription.dart';
import 'features/downloads/downloads.dart';

import 'package:flutter_dotenv/flutter_dotenv.dart';

Future<void> main() async {
  await runZonedGuarded<Future<void>>(() async {
    WidgetsFlutterBinding.ensureInitialized();
    LicenseRegistry.addLicense(() async* {
      final license = await rootBundle.loadString('assets/fonts/OFL.txt');
      yield LicenseEntryWithLineBreaks(const ['Outfit'], license);
    });

    try {
      await dotenv.load(fileName: ".env");
    } catch (e) {
      debugPrint("Note: .env non chargé (normal en release) : $e");
    }

    // Résolution de la config (fail-fast si API_BASE_URL absente en release).
    final config = AppConfig.init();

    // Service audio de premier plan (notification / écran verrouillé / MediaSession).
    await JustAudioBackground.init(
      androidNotificationChannelId: 'com.djelis.app.audio',
      androidNotificationChannelName: 'Lecture Djeli\'S',
      androidNotificationOngoing: true,
      androidStopForegroundOnPause: true,
    );

    // Capture des erreurs framework Flutter.
    final previousOnError = FlutterError.onError;
    FlutterError.onError = (details) {
      previousOnError?.call(details);
      if (config.sentryDsn.isNotEmpty) {
        Sentry.captureException(details.exception, stackTrace: details.stack);
      }
    };
    // Capture des erreurs asynchrones hors framework.
    PlatformDispatcher.instance.onError = (error, stack) {
      if (config.sentryDsn.isNotEmpty) {
        Sentry.captureException(error, stackTrace: stack);
      }
      return true;
    };

    if (config.sentryDsn.isNotEmpty) {
      await SentryFlutter.init((o) {
        o.dsn = config.sentryDsn;
        o.environment = config.environment;
        o.release = 'djelis_mobile@1.0.0+1';
        o.tracesSampleRate = 0.0; // pas de tracing perf pour le lancement
        o.sendDefaultPii = false; // aucune donnée personnelle envoyée
      });
    }

    runApp(const DjelisApp());
  }, (error, stack) {
    // Zone catch : erreurs non rattrapées ailleurs.
    try {
      if (AppConfig.instance.sentryDsn.isNotEmpty) {
        Sentry.captureException(error, stackTrace: stack);
      }
    } catch (_) {/* config non initialisée */}
    debugPrint('Uncaught zone error: $error\n$stack');
  });
}

class DjelisApp extends StatelessWidget {
  const DjelisApp({super.key});

  @override
  Widget build(BuildContext context) {
    // ── Dependency injection (manual, no service locator needed for MVP) ────────
    final storage = SecureStorageService();
    final api = ApiClient(storage);

    final authRepo = AuthRepository(api: api, storage: storage);
    final catalogRepo = CatalogRepository(api: api);
    final profileRepo = ProfileRepository(api: api, storage: storage);
    final subscriptionRepo = SubscriptionRepository(api: api);
    final downloadRepo = DownloadRepository();

    return RepositoryProvider<CatalogRepository>.value(
      value: catalogRepo,
      child: MultiBlocProvider(
        providers: [
          BlocProvider(
            create: (_) =>
                AuthBloc(repository: authRepo)..add(const AuthCheckSession()),
          ),
          BlocProvider(
            create: (_) => CatalogBloc(repository: catalogRepo)
              ..add(const CatalogLoadFeatured()),
          ),
          BlocProvider(
            create: (_) =>
                ProfileBloc(repository: profileRepo)..add(const ProfileLoad()),
          ),
          BlocProvider(
            create: (_) => SubscriptionBloc(repository: subscriptionRepo),
          ),
          BlocProvider(
            create: (_) => DownloadBloc(repository: downloadRepo),
          ),
        ],
        child: BlocListener<AuthBloc, AuthState>(
          listenWhen: (prev, curr) => prev.runtimeType != curr.runtimeType,
          listener: (context, state) {
            final profileBloc = context.read<ProfileBloc>();
            if (state is AuthAuthenticated) {
              profileBloc.add(const ProfileLoad());
            } else if (state is AuthUnauthenticated) {
              profileBloc.add(const ProfileCleared());
            }
          },
          child: MaterialApp.router(
            title: "Djeli'S",
            debugShowCheckedModeBanner: false,
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: ThemeMode.dark,
            routerConfig: AppRouter.router,
          ),
        ),
      ),
    );
  }
}
