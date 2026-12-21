import 'dart:convert';

import '../../../../core/network/api_client.dart';
import '../../../../core/storage/secure_storage_service.dart';
import '../models/user_model.dart';

class AuthRepository {
  final ApiClient _api;
  final SecureStorageService _storage;

  AuthRepository(
      {required ApiClient api, required SecureStorageService storage})
      : _api = api,
        _storage = storage;

  Future<void> requestPasswordReset(String email) async {
    final response = await _api.post<Map<String, dynamic>>(
      '/auth/forgot-password',
      data: {'email': email.trim().toLowerCase()},
    );
    if (response['success'] != true) {
      throw const FormatException('Réponse de récupération invalide');
    }
  }

  Future<AuthTokens> loginWithEmail({
    required String email,
    required String password,
  }) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/login',
      data: {'email': email, 'password': password},
    );
    final tokens = AuthTokens.fromJson(data);
    await _persistSession(tokens);
    return tokens;
  }

  Future<AuthTokens> loginWithPhone({
    required String phone,
    required String password,
  }) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/login',
      data: {'phone': phone, 'password': password},
    );
    final tokens = AuthTokens.fromJson(data);
    await _persistSession(tokens);
    return tokens;
  }

  Future<AuthTokens> registerWithEmail({
    required String email,
    required String password,
    required String countryCode,
  }) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/register/email',
      data: {
        'email': email,
        'password': password,
        'country_code': countryCode,
      },
    );
    final tokens = AuthTokens.fromJson(data);
    await _persistSession(tokens);
    return tokens;
  }

  Future<AuthTokens> registerWithPhone({
    required String phone,
    required String password,
    required String countryCode,
  }) async {
    final data = await _api.post<Map<String, dynamic>>(
      '/auth/register/phone',
      data: {
        'phone': phone,
        'password': password,
        'country_code': countryCode,
      },
    );
    final tokens = AuthTokens.fromJson(data);
    await _persistSession(tokens);
    return tokens;
  }

  Future<void> verifyOtp({
    required String phone,
    required String otp,
  }) async {
    await _api.post<Map<String, dynamic>>(
      '/auth/verify/otp',
      data: {'phone': phone, 'otp': otp},
    );
  }

  Future<void> logout() async {
    try {
      final token = await _storage.getRefreshToken();
      if (token != null) {
        await _api.post<void>('/auth/logout', data: {'refresh_token': token});
      }
    } catch (_) {
      // Always clear local session even if server call fails.
    } finally {
      await _storage.clearAll();
    }
  }

  /// Suppression définitive du compte (exigence Google Play).
  /// Appelle `DELETE /users/me` puis purge la session locale.
  Future<void> deleteAccount() async {
    await _api.dio.delete<void>('/users/me');
    await _storage.clearAll();
  }

  Future<UserModel?> restoreSession() async {
    if (!await _storage.hasTokens) return null;
    final userJson = await _storage.getUser();
    if (userJson == null || userJson.isEmpty) return null;
    try {
      return UserModel.fromJson(
        jsonDecode(userJson) as Map<String, dynamic>,
      );
    } catch (_) {
      await _storage.clearAll();
      return null;
    }
  }

  Future<void> _persistSession(AuthTokens tokens) async {
    await _storage.saveTokens(
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    );
    await _storage.saveUserId(tokens.user.id);
    await _storage.saveUser(jsonEncode(tokens.user.toJson()));
  }
}
