import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../profile/profile.dart';
import '../../data/models/content_model.dart';
import '../../data/repositories/catalog_repository.dart';
import '../../../player/player.dart';
import '../playback_selection.dart';

class DjelisonScreen extends StatefulWidget {
  const DjelisonScreen({super.key});

  @override
  State<DjelisonScreen> createState() => _DjelisonScreenState();
}

class _DjelisonScreenState extends State<DjelisonScreen> {
  List<ContentModel> _contents = [];
  Map<String, List<String>> _categories = {};
  static const _sections = {
    'sons': ('Sons', Icons.music_note),
    'clips': ('Clips', Icons.music_video),
    'recits': ('Récits', Icons.auto_stories),
    'podcasts': ('Podcasts', Icons.mic),
    'live': ('Live', Icons.sensors),
  };
  String _section = 'sons';
  String _category = '';
  int _revision = 0;
  bool _isLoading = true;
  bool _loadFailed = false;
  bool _isFetchingStream = false;

  @override
  void initState() {
    super.initState();
    _loadContents();
  }

  Future<void> _loadContents() async {
    if (!_isLoading) {
      setState(() {
        _isLoading = true;
        _loadFailed = false;
      });
    }
    try {
      final contents = await context.read<CatalogRepository>().getDjelison();
      if (!mounted) return;
      setState(() {
        _contents = contents.tracks;
        _categories = contents.categories;
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _loadFailed = true;
      });
    }
  }

  Future<void> _playContent(ContentModel content) async {
    if (_isFetchingStream) return;
    setState(() => _isFetchingStream = true);
    final repo = context.read<CatalogRepository>();
    final revision = _revision;

    try {
      final profile = context.read<ProfileBloc>().state;
      final selection = PlaybackSelection(content, _visible(profile));
      if (selection.youtubeId != null) {
        if (AudioPlayerService.instance.isPlaying) {
          await AudioPlayerService.instance.pause();
        }
        if (!mounted ||
            revision != _revision ||
            context.read<ProfileBloc>().state != profile) return;
        context.push('/player', extra: {
          'youtubeId': selection.youtubeId,
          'contentId': content.id,
          'title': content.title,
        });
        return;
      }

      String? episodeIdOf(ContentModel c) =>
          c.episodes.isNotEmpty ? c.episodes.first.id : null;

      final resolved = await Future.wait(
        selection.audio.map((c) async {
          try {
            final url = await repo.getStreamToken(
                contentId: c.id,
                episodeId: episodeIdOf(c),
                profileId:
                    profile is ProfileReady ? profile.selected?.id : null);
            return AudioTrack(
              contentId: c.id,
              episodeId: episodeIdOf(c),
              title: c.title,
              artist: c.categoryName ?? "DjeliSon",
              artUrl: c.posterUrl,
              url: url,
            );
          } catch (_) {
            return null;
          }
        }),
      );
      final tracks = resolved.whereType<AudioTrack>().toList();
      if (!mounted ||
          revision != _revision ||
          context.read<ProfileBloc>().state != profile) return;
      final startIndex = selection.indexIn(tracks.map((t) => t.contentId));

      await AudioPlayerService.instance
          .setQueue(tracks, initialIndex: startIndex);
      if (!mounted) return;
      context.push('/audio-player');
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
              'Impossible de charger le flux audio. Vérifiez votre connexion.'),
        ),
      );
    } finally {
      if (mounted) setState(() => _isFetchingStream = false);
    }
  }

  List<ContentModel> _visible(ProfileState profile) {
    final kids =
        profile is ProfileReady && (profile.selected?.isChild ?? false);
    return _contents.where((track) {
      final section = track.section ??
          ((track.youtubeId?.isNotEmpty ?? false) ? 'clips' : 'sons');
      return (!kids || isKidsFriendly(track.ageRating)) &&
          section == _section &&
          (_category.isEmpty || track.subcategory == _category);
    }).toList();
  }

  void _select(String section, [String category = '']) {
    setState(() {
      _revision++;
      _section = section;
      _category = category;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: AppTheme.primaryGold),
      );
    }

    if (_loadFailed) {
      return Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text('Impossible de charger DjeliSon.'),
          TextButton(onPressed: _loadContents, child: const Text('Réessayer')),
        ]),
      );
    }
    final visible = _visible(context.watch<ProfileBloc>().state);

    final (label, icon) = _sections[_section]!;
    return ListView(
      padding: const EdgeInsets.only(top: 8, bottom: 40),
      children: [
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 10),
          padding: const EdgeInsets.all(4),
          decoration: BoxDecoration(
              color: AppTheme.darkSurface,
              borderRadius: BorderRadius.circular(20)),
          child: Row(children: [
            for (final entry in _sections.entries)
              Expanded(
                  child: _sectionButton(
                      entry.key, entry.value.$1, entry.value.$2)),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 14, 14, 18),
          child: Wrap(spacing: 7, runSpacing: 4, children: [
            for (final category in ['', ...?_categories[_section]])
              ChoiceChip(
                showCheckmark: false,
                label: Text(category.isEmpty ? 'Tout' : category),
                selected: category == _category,
                onSelected: (_) => _select(_section, category),
                selectedColor: AppTheme.primaryGold.withValues(alpha: .14),
                side: BorderSide(
                    color: category == _category
                        ? AppTheme.primaryGold
                        : Colors.white24),
                labelStyle: TextStyle(
                    color: category == _category
                        ? AppTheme.primaryGold
                        : Colors.white),
                shape: const StadiumBorder(),
                visualDensity: VisualDensity.compact,
              ),
          ]),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Text(_category.isEmpty ? label : '$label · $_category',
              style:
                  const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
        ),
        const SizedBox(height: 10),
        if (visible.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 38),
            child: Column(children: [
              Icon(icon, size: 38, color: AppTheme.primaryGold),
              const SizedBox(height: 12),
              Text(
                  _section == 'live'
                      ? 'Aucun direct pour le moment.'
                      : 'Aucun titre dans cette catégorie pour le moment.',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Colors.white70)),
              if (_category.isNotEmpty)
                TextButton(
                    onPressed: () => _select(_section),
                    child: const Text('Tout afficher')),
            ]),
          )
        else
          ...visible.map((track) => _buildTrackItem(context, track)),
      ],
    );
  }

  Widget _sectionButton(String id, String label, IconData icon) {
    final selected = id == _section;
    final color = selected ? Colors.black : Colors.white70;
    return Semantics(
      button: true,
      selected: selected,
      child: Material(
        color: selected ? AppTheme.primaryGold : Colors.transparent,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: () => _select(id),
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 3, vertical: 10),
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              Icon(icon, color: color, size: 21),
              const SizedBox(height: 4),
              FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(label,
                      style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: color))),
            ]),
          ),
        ),
      ),
    );
  }

  Widget _buildTrackItem(BuildContext context, ContentModel content) {
    final durationMin =
        content.episodes.isNotEmpty ? content.episodes.first.durationMin : null;

    return GestureDetector(
      onTap: _isFetchingStream ? null : () => _playContent(content),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppTheme.darkSurface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: Colors.white.withValues(alpha: 0.05)),
        ),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: AppTheme.darkCard,
                borderRadius: BorderRadius.circular(8),
                image: content.posterUrl != null
                    ? DecorationImage(
                        image: NetworkImage(content.posterUrl!),
                        fit: BoxFit.cover,
                      )
                    : null,
              ),
              child: content.posterUrl == null
                  ? const Icon(Icons.music_note, color: AppTheme.primaryGold)
                  : null,
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    content.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.bold,
                      fontSize: 14,
                    ),
                  ),
                  Text(
                    content.subcategory == null ||
                            content.subcategory == 'Autres'
                        ? _sections[_section]!.$1
                        : content.subcategory!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.grey,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            if (durationMin != null && durationMin > 0)
              Text(
                '$durationMin min',
                style: const TextStyle(color: Colors.grey, fontSize: 12),
              ),
            const SizedBox(width: 12),
            _isFetchingStream
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                        strokeWidth: 2, color: AppTheme.primaryGold),
                  )
                : const Icon(Icons.play_circle_fill, color: Colors.white),
          ],
        ),
      ),
    );
  }
}
