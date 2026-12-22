# Identité visuelle Android de Djeli’S

Les fichiers de `assets/branding` reprennent le logo du projet. `app_icon.png` reprend le visuel iOS 1024 × 1024. `splash_logo.png` reprend l’icône web avec une marge de protection. Le fond blanc et la marge de l’icône adaptative sont réglés dans `pubspec.yaml`.

Après modification de ces fichiers, exécuter dans `mobile` avec Flutter 3.47.2 et vérifier le rendu sur Android dans les deux thèmes.

```powershell
flutter pub get
dart run flutter_launcher_icons
dart run flutter_native_splash:create
```

Inclure les ressources générées de `android/app/src/main/res` dans le commit. Les règles de sauvegarde et de réseau dans `res/xml` restent indépendantes de cette génération. Le catalogue d’icônes iOS reste dans Runner.

La police variable Outfit et sa licence sont embarquées dans l’application. Les sources proviennent du [dépôt Google Fonts](https://github.com/google/fonts/tree/main/ofl/outfit). Le thème et le texte de la licence fonctionnent hors ligne.
