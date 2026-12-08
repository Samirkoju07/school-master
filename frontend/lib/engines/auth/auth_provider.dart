import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';
import '../branding/branding_provider.dart';
import 'auth_repository.dart';

// ── Auth State ────────────────────────────────────────────────────────────────

enum AuthStatus { loading, authenticated, unauthenticated }

class AuthState {
  final AuthStatus status;
  final UserProfile? user;
  final String? error;

  const AuthState({
    this.status = AuthStatus.loading,
    this.user,
    this.error,
  });

  AuthState copyWith({AuthStatus? status, UserProfile? user, String? error}) =>
      AuthState(
        status: status ?? this.status,
        user: user ?? this.user,
        error: error,
      );
}

// ── Auth Notifier ────────────────────────────────────────────────────────────

class AuthNotifier extends StateNotifier<AuthState> {
  final AuthRepository _repo;
  final Ref _ref;

  AuthNotifier(this._repo, this._ref) : super(const AuthState()) {
    _checkAuth();
  }

  Future<void> _checkAuth() async {
    final token = await getToken();
    if (token == null) {
      state = state.copyWith(status: AuthStatus.unauthenticated);
      return;
    }
    try {
      final user = await _repo.getMe();
      if (user.tenantId != null) {
        await saveTenantId(user.tenantId!);
        _ref.read(brandingProvider.notifier).fetchBranding();
      }
      state = state.copyWith(status: AuthStatus.authenticated, user: user);
    } catch (_) {
      await clearToken();
      state = state.copyWith(status: AuthStatus.unauthenticated);
    }
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(status: AuthStatus.loading, error: null);
    try {
      final response = await _repo.login(email, password);
      await saveToken(response.accessToken);
      final user = await _repo.getMe();
      if (user.tenantId != null) {
        await saveTenantId(user.tenantId!);
        _ref.read(brandingProvider.notifier).fetchBranding();
      }
      state = state.copyWith(status: AuthStatus.authenticated, user: user);
      return true;
    } catch (e) {
      final msg = _parseError(e);
      state = state.copyWith(status: AuthStatus.unauthenticated, error: msg);
      return false;
    }
  }

  Future<bool> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
  }) async {
    state = state.copyWith(status: AuthStatus.loading, error: null);
    try {
      await _repo.register(
        firstName: firstName,
        lastName: lastName,
        email: email,
        password: password,
      );
      // Auto-login after registration
      return login(email, password);
    } catch (e) {
      final msg = _parseError(e);
      state = state.copyWith(status: AuthStatus.unauthenticated, error: msg);
      return false;
    }
  }

  Future<void> logout() async {
    await clearToken();
    await _ref.read(brandingProvider.notifier).clearBranding();
    state = const AuthState(status: AuthStatus.unauthenticated);
  }

  Future<bool> changePassword(String currentPassword, String newPassword) async {
    try {
      await _repo.changePassword(currentPassword, newPassword);
      // Re-fetch user to clear the forcePasswordChange flag locally
      final user = await _repo.getMe();
      state = state.copyWith(user: user);
      return true;
    } catch (e) {
      final msg = _parseError(e);
      state = state.copyWith(error: msg);
      return false;
    }
  }

  String _parseError(dynamic e) {
    if (e is Exception) {
      final msg = e.toString();
      if (msg.contains('401')) return 'Incorrect email or password.';
      if (msg.contains('400')) return 'This email is already registered.';
      if (msg.contains('SocketException') || msg.contains('connection')) {
        return 'Cannot reach server. Check your network.';
      }
    }
    return 'Something went wrong. Please try again.';
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(ref.read(authRepositoryProvider), ref);
});
