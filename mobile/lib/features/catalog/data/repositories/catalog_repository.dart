import '../../../../core/network/api_client.dart';
import '../models/content_model.dart';

class CatalogRepository {
  final ApiClient _api;

  CatalogRepository({required ApiClient api}) : _api = api;

  /// Returns hero + category rows for the home page.
  Future<FeaturedCatalogModel> getFeatured({String? countryCode}) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/catalogue/featured',
      queryParameters: countryCode != null ? {'country': countryCode} : null,
    );
    return FeaturedCatalogModel.fromJson(data);
  }

  Future<({List<ContentModel> tracks, Map<String, List<String>> categories})>
      getDjelison() async {
    final response = await _api.get<Map<String, dynamic>>(
      '/catalogue/contents',
      queryParameters: {'type': 'audio', 'limit': 50},
    );
    final sections = (response['sections'] as List?) ?? const [];
    return (
      tracks: (response['data'] as List)
          .map((item) => ContentModel.fromJson(item as Map<String, dynamic>))
          .toList(),
      categories: {
        for (final section in sections)
          section['id'] as String:
              List<String>.from(section['categories'] as List),
      },
    );
  }

  Future<List<ContentModel>> getContents({
    String? type,
    String? categoryId,
    String? countryCode,
    int page = 1,
    int limit = 20,
  }) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/catalogue/contents',
      queryParameters: {
        if (type != null) 'type': type,
        if (categoryId != null) 'category': categoryId,
        if (countryCode != null) 'country': countryCode,
        'page': page,
        'limit': limit,
      },
    );
    final rawList = data['data'] as List<dynamic>;
    return rawList
        .map((e) => ContentModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<ContentModel> getContentDetail(String contentId) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/catalogue/contents/$contentId',
    );
    return ContentModel.fromJson(data);
  }

  Future<List<ContentModel>> search(String query, {int page = 1}) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/catalogue/search',
      queryParameters: {'q': query, 'page': page},
    );
    final rawList = data['data'] as List<dynamic>;
    return rawList
        .map((e) => ContentModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<ContentModel>> getPopular({String? countryCode}) async {
    final data = await _api.get<Map<String, dynamic>>(
      '/catalogue/popular',
      queryParameters: countryCode != null ? {'country': countryCode} : null,
    );
    final rawList = data['data'] as List<dynamic>? ?? [];
    return rawList
        .map((e) => ContentModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Sends playback progress to the backend.
  ///
  /// Le backend EXIGE un `profile_id` valide (il ne retombe plus sur un profil
  /// arbitraire). Sans profil sélectionné, on n'envoie rien : la progression
  /// reprendra à la prochaine lecture avec un profil actif.
  Future<void> reportProgress({
    required String contentId,
    String? episodeId,
    required int progressSec,
    required String quality,
    required String deviceType,
    String? profileId,
  }) async {
    if (profileId == null || profileId.isEmpty) return;
    try {
      await _api.post<void>(
        '/stream/progress',
        data: {
          'content_id': contentId,
          if (episodeId != null) 'episode_id': episodeId,
          'profile_id': profileId,
          'progress_sec': progressSec,
          'quality_used': quality,
          'device_type': deviceType,
        },
      );
    } catch (_) {
      // Progress reporting is fire-and-forget; never block the player.
    }
  }

  /// Fetches a signed streaming URL from the backend.
  ///
  /// Le serveur refuse un titre hors Jeunesse sans profil adulte.
  Future<String> getStreamToken({
    required String contentId,
    required String? profileId,
    String? episodeId,
    String quality = 'auto',
  }) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/stream/token',
      data: {
        'content_id': contentId,
        if (episodeId != null) 'episode_id': episodeId,
        if (profileId != null) 'profile_id': profileId,
        if (quality != 'auto') 'quality': quality,
      },
    );
    return data['signed_url'] as String;
  }
}
