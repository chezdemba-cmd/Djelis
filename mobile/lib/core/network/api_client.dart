import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import '../config/app_config.dart';
import '../errors/app_exception.dart';
import '../storage/secure_storage_service.dart';

/// URL de base de l'API, résolue par [AppConfig] (dart-define > .env > dev only).
String get apiBaseUrl => AppConfig.instance.apiBaseUrl;

class ApiClient {
  late final Dio _dio;
  final SecureStorageService _storage;

  ApiClient(this._storage) {
    _dio = Dio(BaseOptions(
      baseUrl: apiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-App-Platform': 'flutter-${defaultTargetPlatform.name.toLowerCase()}',
        'X-App-Version': '1.0.1',
      },
    ));

    _dio.interceptors.addAll([
      _AuthInterceptor(_storage, _dio),
      _ErrorInterceptor(),
    ]);
  }

  Dio get dio => _dio;

  Future<T> get<T>(String path, {Map<String, dynamic>? queryParameters}) async {
    try {
      final res = await _dio.get<T>(path, queryParameters: queryParameters);
      return res.data as T;
    } on DioException catch (e) {
      if (e.error is AppException) throw e.error as AppException;
      rethrow;
    }
  }

  Future<T> post<T>(String path, {dynamic data}) async {
    try {
      final res = await _dio.post<T>(path, data: data);
      return res.data as T;
    } on DioException catch (e) {
      if (e.error is AppException) throw e.error as AppException;
      rethrow;
    }
  }

  Future<T> patch<T>(String path, {dynamic data}) async {
    try {
      final res = await _dio.patch<T>(path, data: data);
      return res.data as T;
    } on DioException catch (e) {
      if (e.error is AppException) throw e.error as AppException;
      rethrow;
    }
  }
}

// ─── Auth interceptor (injects Bearer + refreshes on 401) ────────────────────

class _AuthInterceptor extends Interceptor {
  final SecureStorageService _storage;
  final Dio _dio;
  Future<String?>? _refresh;

  _AuthInterceptor(this._storage, this._dio);

  @override
  void onRequest(
      RequestOptions options, RequestInterceptorHandler handler) async {
    // Skip auth header for login / register routes
    if (_isPublicRoute(options.path)) return handler.next(options);
    final token = await _storage.getAccessToken();
    if (token != null) {
      options.headers['Authorization'] = 'Bearer $token';
    }
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    final request = err.requestOptions;
    if (err.response?.statusCode != 401 ||
        _isPublicRoute(request.path) ||
        request.extra['retried'] == true) {
      return handler.next(err);
    }

    try {
      final current = await _storage.getAccessToken();
      final alreadyRenewed = current != null &&
          request.headers['Authorization'] != 'Bearer $current';
      final token = alreadyRenewed
          ? current
          : await (_refresh ??= _renew().whenComplete(() => _refresh = null));
      if (token == null) return handler.next(err);
      request.extra['retried'] = true;
      request.headers['Authorization'] = 'Bearer $token';
      final response = await _dio.fetch<dynamic>(request);
      handler.resolve(response);
    } on DioException catch (failure) {
      handler.next(failure);
    } catch (_) {
      handler.next(err);
    }
  }

  Future<String?> _renew() async {
    final refreshToken = await _storage.getRefreshToken();
    if (refreshToken == null) return null;
    try {
      final res = await _dio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refresh_token': refreshToken},
      );
      if (await _storage.getRefreshToken() != refreshToken) return null;
      final access = res.data!['access_token'] as String;
      await _storage.saveTokens(
        accessToken: access,
        refreshToken: res.data!['refresh_token'] as String,
      );
      return access;
    } on DioException catch (failure) {
      if (failure.response?.statusCode == 401 &&
          await _storage.getRefreshToken() == refreshToken) {
        await _storage.clearAll();
      }
      rethrow;
    }
  }

  bool _isPublicRoute(String path) =>
      path.startsWith('/auth/') || path.startsWith('/plans');
}

// ─── Error interceptor (maps HTTP errors → AppException) ─────────────────────

class _ErrorInterceptor extends Interceptor {
  @override
  void onError(DioException err, ErrorInterceptorHandler handler) {
    AppException? appException;
    if (err.type == DioExceptionType.connectionTimeout ||
        err.type == DioExceptionType.receiveTimeout ||
        err.type == DioExceptionType.sendTimeout ||
        err.type == DioExceptionType.connectionError) {
      appException = const NetworkException();
    } else {
      final code = err.response?.statusCode;
      final body = err.response?.data;
      final message = body is Map ? body['message'] : null;
      final msg = message is String ? message : null;
      if (code == 429) {
        appException = const AppException(
            'Trop de demandes. Réessayez plus tard.',
            statusCode: 429);
      } else if (code == 400 &&
          err.requestOptions.path == '/auth/forgot-password') {
        appException = const AppException('Vérifiez votre adresse e-mail.',
            statusCode: 400);
      } else if (code == 401) {
        appException = UnauthorizedException(msg ?? 'Session expirée');
      } else if (code == 404) {
        appException = NotFoundException(msg ?? 'Introuvable');
      } else if (code != null && code >= 500) {
        appException = ServerException(msg ?? 'Erreur serveur');
      }
    }

    if (appException != null) {
      handler.reject(
        DioException(
          requestOptions: err.requestOptions,
          response: err.response,
          type: err.type,
          error: appException,
        ),
      );
      return;
    }
    handler.next(err);
  }
}
