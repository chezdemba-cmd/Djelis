import '../data/models/content_model.dart';

/// Une sélection YouTube passe directement au lecteur intégré. Une piste absente
/// ou dont la signature échoue ne doit jamais être remplacée par une autre.
class PlaybackSelection {
  final ContentModel selected;
  final List<ContentModel> audio;

  PlaybackSelection(this.selected, List<ContentModel> visible)
      : audio = [
          for (final item in visible)
            if (item.youtubeId?.isNotEmpty != true) item,
        ] {
    if (!visible.any((item) => item.id == selected.id)) {
      throw StateError('Titre indisponible pour ce profil');
    }
  }

  String? get youtubeId =>
      selected.youtubeId?.isNotEmpty == true ? selected.youtubeId : null;

  int indexIn(Iterable<String> playableIds) {
    final index = playableIds.toList().indexOf(selected.id);
    if (index < 0) throw StateError('Piste indisponible');
    return index;
  }
}
