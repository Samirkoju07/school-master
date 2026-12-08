/// Core API client — wraps Dio with interceptors for auth token injection.
library;
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const _storage = FlutterSecureStorage();
const _tokenKey = 'access_token';
const _tenantKey = 'tenant_id';

/// Set API_BASE_URL to the host machine's LAN address when testing on a phone.
const String kBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:8000/api/v1',
);

final dioProvider = Provider<Dio>((ref) {
  final dio = Dio(BaseOptions(
    baseUrl: kBaseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 30),
    headers: {'Content-Type': 'application/json'},
  ));

  dio.interceptors.add(InterceptorsWrapper(
    onRequest: (options, handler) async {
      final token = await _storage.read(key: _tokenKey);
      if (token != null) {
        options.headers['Authorization'] = 'Bearer $token';
      }
      final tenantId = await _storage.read(key: _tenantKey);
      if (tenantId != null) {
        options.headers['X-Tenant-ID'] = tenantId;
      }
      return handler.next(options);
    },
    onError: (DioException e, handler) {
      return handler.next(e);
    },
  ));

  return dio;
});

/// Helper to persist token after login.
Future<void> saveToken(String token) async {
  await _storage.write(key: _tokenKey, value: token);
}

/// Helper to clear token on logout.
Future<void> clearToken() async {
  await _storage.delete(key: _tokenKey);
  await _storage.delete(key: _tenantKey);
}

Future<String?> getToken() async {
  return _storage.read(key: _tokenKey);
}

Future<void> saveTenantId(String tenantId) async {
  await _storage.write(key: _tenantKey, value: tenantId);
}
