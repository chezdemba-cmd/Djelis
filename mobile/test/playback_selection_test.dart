import 'package:djelis_mobile/features/catalog/data/models/content_model.dart';
import 'package:djelis_mobile/features/catalog/presentation/playback_selection.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const song = ContentModel(id: '1', title: 'Musique', type: 'audio');
  const video = ContentModel(
    id: '2',
    title: 'Clip',
    type: 'audio',
    youtubeId: '12345678901',
  );
  const hidden = ContentModel(id: '3', title: 'Autre', type: 'audio');

  test('un clip utilise son lecteur et reste hors de la file audio', () {
    final selection = PlaybackSelection(video, [video, song]);
    expect(selection.youtubeId, video.youtubeId);
    expect(selection.audio, [song]);
  });

  test('une erreur de signature ne substitue pas un autre titre', () {
    final selection = PlaybackSelection(song, [song, video, hidden]);
    expect(selection.indexIn(['3', '1']), 1);
    expect(() => selection.indexIn(['3']), throwsStateError);
  });

  test('la sélection reste limitée aux titres visibles du profil', () {
    expect(() => PlaybackSelection(hidden, [song]), throwsStateError);
  });
}
