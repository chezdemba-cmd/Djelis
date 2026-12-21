import 'package:djelis_mobile/core/config/app_config.dart';
import 'package:djelis_mobile/core/network/api_client.dart';
import 'package:djelis_mobile/core/storage/secure_storage_service.dart';
import 'package:djelis_mobile/features/auth/auth.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_test/flutter_test.dart';

class _Storage extends Fake implements SecureStorageService {
  String? access = 'old';
  String? refresh = 'rotation';
  @override
  Future<String?> getAccessToken() async => access;
  @override
  Future<String?> getRefreshToken() async => refresh;
  @override
  Future<void> saveTokens(
      {required String accessToken, required String refreshToken}) async {
    access = accessToken;
    refresh = refreshToken;
  }

  @override
  Future<void> clearAll() async {
    refresh = null;
    access = null;
  }
}

void main() {
  late _Storage storage;
  late ApiClient client;
  late int rotations;
  late int status;
  Object? logoutBody;

  setUp(() {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    AppConfig.init();
    storage = _Storage();
    client = ApiClient(storage);
    rotations = 0;
    status = 200;
    client.dio.interceptors
        .add(InterceptorsWrapper(onRequest: (req, handler) async {
      var code = 200;
      var data = <String, dynamic>{};
      if (req.path == '/auth/logout') {
        logoutBody = req.data;
      } else if (req.path == '/auth/refresh') {
        rotations++;
        await Future<void>.delayed(const Duration(milliseconds: 5));
        code = status;
        data = {'access_token': 'fresh', 'refresh_token': 'second'};
      } else if (req.headers['Authorization'] != 'Bearer fresh') {
        code = 401;
      }
      final response =
          Response(requestOptions: req, data: data, statusCode: code);
      if (code == 200) return handler.resolve(response);
      handler.reject(
          DioException.badResponse(
              statusCode: code, requestOptions: req, response: response),
          true);
    }));
  });
  tearDown(() {
    debugDefaultTargetPlatformOverride = null;
    client.dio.close();
  });

  test('iOS renouvelle une seule fois les appels simultanés', () async {
    expect(client.dio.options.headers['X-App-Platform'], 'flutter-ios');
    await Future.wait(
        [client.dio.get('/profiles'), client.dio.get('/stream/history')]);
    expect(rotations, 1);
    expect(storage.refresh, 'second');
  });
  test('une panne pendant le renouvellement conserve la session', () async {
    status = 503;
    await expectLater(
        client.dio.get('/profiles'), throwsA(isA<DioException>()));
    expect(storage.refresh, 'rotation');
  });
  test('le refus de connexion ne déclenche pas de renouvellement', () async {
    await expectLater(
        client.dio.post('/auth/login'), throwsA(isA<DioException>()));
    expect(rotations, 0);
  });
  test('la déconnexion révoque le jeton et vide le trousseau', () async {
    await AuthRepository(api: client, storage: storage).logout();
    expect(logoutBody, {'refresh_token': 'rotation'});
    expect(storage.refresh, isNull);
  });
}
