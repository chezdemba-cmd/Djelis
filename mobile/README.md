# Application Flutter Djeli’S

L’écran de connexion adapte sa largeur au téléphone et à la tablette. La police Outfit est embarquée avec sa licence. [Le guide des ressources Android](docs/ANDROID_ASSETS.md) décrit les icônes et l’écran de démarrage.

Le test `test/account_journey_test.dart` navigue de la connexion à la déconnexion en passant par le profil Jeunesse et le catalogue. Le routeur et la police sont ceux de l’application. Les réponses réseau et le stockage sont simulés.

Dans DjeliSon, `CatalogRepository.getDjelison()` charge les titres et les catégories de Sons, Clips, Récits, Podcasts et Live. Le choix « Tout » réunit les titres de la rubrique autorisés pour le profil. Le filtre limite aussi la file audio. Les liens YouTube, dont les concerts et émissions en direct, ouvrent le lecteur vidéo intégré.

Sur Android, `MainActivity` partage le moteur Flutter de `AudioServiceActivity` avec le service audio. La CI construit les deux variantes de test à partir du même code et vérifie que « Se connecter » apparaît sur un émulateur x86-64 Android 15. La variante ARM64 est destinée au téléphone. Tester la lecture, les commandes de notification et la reprise après interruption sur appareil réel.

Le workflow GitHub Actions **Android et iOS** compile les deux applications. L’APK ARM64 de test utilise une clé temporaire et l’API publique de production. Une mise à jour avec une autre clé exige une réinstallation qui efface les données locales. Réserver cet APK à un appareil de test. Voir [la signature Play](docs/ANDROID_SIGNING.md) et [la préparation iOS et TestFlight](docs/IOS.md).

Le fichier lib/main.dart assemble les dépôts et les BLoC. Le routeur lib/app/app_router.dart compose les neuf routes. Le réseau, le stockage sécurisé, le thème et la configuration restent dans core.

| Entrée de fonctionnalité | Contrat |
| --- | --- |
| auth/auth.dart | Compte, connexion et état de session. Le compte utilise la sélection de profil. |
| profile/profile.dart | Sélection de profil et filtrage jeunesse. |
| catalog/catalog.dart | Catalogue, détail et écrans de lecture. Utilise auth, profile, downloads et player. |
| downloads/downloads.dart | Téléchargements, progression et dépôt de fichiers. DownloadItem relit les anciennes clés id, title, type et poster_url. |
| player/player.dart | Service audio et pistes pour le catalogue. |
| subscription/subscription.dart | Forfaits, dépôt et état d’abonnement. |

Lancer `flutter analyze` et `flutter test` avec Flutter 3.47.2. Pour les tests sur une nouvelle copie, utiliser .env.example comme .env. Sous Windows, le lanceur de tests de cette version génère des imports invalides si le chemin contient une apostrophe. Utiliser alors une copie sans apostrophe. Depuis la racine du dépôt, `npm run check:boundaries` contrôle également les imports entre fonctionnalités.
