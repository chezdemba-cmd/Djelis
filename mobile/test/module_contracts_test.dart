import 'package:djelis_mobile/app/app_router.dart';
import 'package:djelis_mobile/features/downloads/downloads.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('les neuf routes publiques restent accessibles', () {
    final config = AppRouter.router.configuration;
    for (final path in [
      '/',
      '/login',
      '/profiles',
      '/detail',
      '/player',
      '/audio-player',
      '/plans',
      '/downloads',
      '/account',
    ]) {
      final match = config.findMatch(Uri.parse(path));
      expect(match.isError, isFalse, reason: path);
      expect(match.last.route.path, path);
    }
    expect(config.findMatch(Uri.parse('/absent')).isError, isTrue);
  });

  test('les métadonnées des anciens téléchargements restent lisibles', () {
    final item = DownloadItem.fromJson({
      'id': '123',
      'title': 'Titre',
      'type': 'video',
      'poster_url': 'https://example.org/cover.jpg',
      'episodes': [],
    });
    expect(item.id, '123');
    expect(item.posterUrl, 'https://example.org/cover.jpg');
    expect(DownloadItem.fromJson(item.toJson()), item);
  });
}
