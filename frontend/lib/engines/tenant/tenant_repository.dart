import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

// ─── Models ───────────────────────────────────────────────────────────────────

class Tenant {
  final String id;
  final String name;
  final String subdomain;
  final String schemaName;
  final bool isActive;
  final bool isSuspended;
  final String? contactEmail;
  final String planType;
  final String createdAt;
  final String attendanceType;
  final String workingDays;

  Tenant({
    required this.id,
    required this.name,
    required this.subdomain,
    required this.schemaName,
    required this.isActive,
    required this.isSuspended,
    this.contactEmail,
    required this.planType,
    required this.createdAt,
    this.attendanceType = 'daily',
    this.workingDays = '1,2,3,4,5,6',
  });

  /// Parsed list of active weekday indices (0=Mon, 6=Sun) sorted ascending.
  List<int> get activeDayIndices {
    return workingDays
        .split(',')
        .where((s) => s.isNotEmpty)
        .map((s) => int.tryParse(s.trim()))
        .whereType<int>()
        .map((d) => d - 1) // convert 1-based ISO to 0-based
        .toList()
      ..sort();
  }

  factory Tenant.fromJson(Map<String, dynamic> j) => Tenant(
        id: j['id'],
        name: j['name'],
        subdomain: j['subdomain'],
        schemaName: j['schema_name'],
        isActive: j['is_active'],
        isSuspended: j['is_suspended'] ?? false,
        contactEmail: j['contact_email'],
        planType: j['plan_type'] ?? 'basic',
        createdAt: j['created_at'] ?? '',
        attendanceType: j['attendance_type'] ?? 'daily',
        workingDays: j['working_days'] ?? '1,2,3,4,5,6',
      );
}

class TenantRepository {

  Future<List<Tenant>> listTenants(WidgetRef ref) async {
    final res = await ref.read(dioProvider).get('/tenants');
    return (res.data as List).map((e) => Tenant.fromJson(e)).toList();
  }

  Future<Tenant> createTenant(WidgetRef ref, Map<String, dynamic> data) async {
    final res = await ref.read(dioProvider).post('/tenants', data: data);
    return Tenant.fromJson(res.data);
  }

  Future<Tenant> suspendTenant(WidgetRef ref, String id) async {
    final res = await ref.read(dioProvider).post('/tenants/$id/suspend');
    return Tenant.fromJson(res.data);
  }

  Future<Tenant> getMe(WidgetRef ref) async {
    final res = await ref.read(dioProvider).get('/tenants/me');
    return Tenant.fromJson(res.data);
  }
}

final tenantRepositoryProvider = Provider((ref) => TenantRepository());

final tenantsProvider = FutureProvider.autoDispose<List<Tenant>>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/tenants');
  return (res.data as List).map((e) => Tenant.fromJson(e)).toList();
});

/// Fetches the current user's tenant config (working_days, attendance_type etc.)
/// Kept alive so it's shared across the app and not re-fetched on every screen.
final tenantConfigProvider = FutureProvider<Tenant>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/tenants/me');
  return Tenant.fromJson(res.data);
});
