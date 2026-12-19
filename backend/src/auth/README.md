# Authentification

Entrée Nest : AuthModule ; contrôleur : /api/v1/auth. Dépendances : Prisma, JwtService, notifications e-mail/SMS et throttler.

RegisterDto et LoginDto sont des classes concrètes héritant de DeviceDto. Ne pas les remplacer par des types intersections dans les paramètres décorés : la métadonnée doit rester la classe afin que ValidationPipe applique les décorateurs. Les noms JSON existants deviceUuid/deviceName/os et les en-têtes x-device-* sont conservés.

La configuration commune configure() de bootstrap.ts installe le même ValidationPipe dans le runtime standard/serverless et les tests HTTP. auth-validation.spec.ts teste sans base les refus avant appel du service. Le test e2e avec base réutilise cette configuration mais n'est pas exécuté lors des tests unitaires.
