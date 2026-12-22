# Djeli’S pour iPhone et iPad

Le projet `ios/Runner.xcworkspace` cible iOS 15 et les versions suivantes. L’identifiant proposé est `com.djelis.app`. Vérifier sa disponibilité dans le compte Apple avant la première signature. Le catalogue AppIcon contient les icônes iOS.

## Vérifier depuis Windows

Le premier essai utilise un Mac Intel hébergé. En cas de manque de capacité, relancer uniquement le job iOS depuis GitHub Actions pour utiliser un Mac Apple Silicon. Le SDK Flutter est choisi selon le processeur du Mac. Dans les deux cas, la compilation pour appareil cible les appareils Apple.

Dans GitHub Actions, lancer **Android et iOS**. Ce contrôle se lance aussi après un changement mobile sur `main`. Il compile une version pour appareil sans signature, puis une version de développement pour les simulateurs. Il vérifie le processus après 15 secondes sur chaque format et conserve deux captures pendant sept jours. Vérifier visuellement l’écran de connexion dans `demarrage-ios`. Aucune session privée n’est utilisée.

## Reproduire sur macOS

Dans `mobile`, avec Flutter 3.47.2, Xcode et CocoaPods, créer un fichier `.env` contenant uniquement `APP_ENV=production` sur une copie de travail propre. Ce fichier est inclus dans l’application. Ne jamais y placer de secret.

```sh
export AUDIO_SESSION_MICROPHONE=0
flutter pub get
flutter analyze
flutter test
flutter build ios --release --no-codesign --dart-define=API_BASE_URL=https://api.djelis.com/api/v1 --dart-define=LAUNCH_MODE_V1=true
open ios/Runner.xcworkspace
```

## Première distribution

Dans Xcode, sélectionner l’équipe Apple du propriétaire pour Runner, vérifier l’identifiant, la signature automatique, les groupes du trousseau et la lecture audio en arrière-plan. Sur appareil, tester la connexion après redémarrage, la déconnexion, le profil jeunesse, les clips, le changement de piste, une interruption audio, le verrouillage de l’écran et la perte du réseau.

Pour TestFlight, renseigner la fiche de confidentialité selon les traitements effectifs, attribuer un numéro de build inédit puis créer une archive signée avec `flutter build ipa --release --dart-define=API_BASE_URL=https://api.djelis.com/api/v1 --dart-define=LAUNCH_MODE_V1=true`. La CI ne dépose aucun binaire chez Apple. Voir [le guide Flutter](https://docs.flutter.dev/deployment/ios).
