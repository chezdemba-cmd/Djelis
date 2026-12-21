import 'package:equatable/equatable.dart';

/// Métadonnées de lecture conservées avec le fichier hors connexion.
class DownloadItem extends Equatable {
  final String id;
  final String title;
  final String type;
  final String? posterUrl;

  const DownloadItem({
    required this.id,
    required this.title,
    required this.type,
    this.posterUrl,
  });

  factory DownloadItem.fromJson(Map<String, dynamic> json) => DownloadItem(
        id: json['id'] as String,
        title: json['title'] as String,
        type: json['type'] as String? ?? 'film',
        posterUrl: json['poster_url'] as String?,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'type': type,
        'poster_url': posterUrl,
      };

  @override
  List<Object?> get props => [id, title, type, posterUrl];
}
