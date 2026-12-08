import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

// ── Models ────────────────────────────────────────────────────────────────────

class LoginResponse {
  final String accessToken;
  final String tokenType;
  LoginResponse({required this.accessToken, required this.tokenType});
  factory LoginResponse.fromJson(Map<String, dynamic> json) =>
      LoginResponse(accessToken: json['access_token'], tokenType: json['token_type']);
}

class UserProfile {
  final String id;
  final String email;
  final String firstName;
  final String lastName;
  final bool isActive;
  final bool isVerified;
  final String? tenantId;
  final String role; // 'admin', 'teacher', 'student', etc.
  final bool forcePasswordChange;

  UserProfile({
    required this.id,
    required this.email,
    required this.firstName,
    required this.lastName,
    required this.isActive,
    required this.isVerified,
    required this.role,
    required this.forcePasswordChange,
    this.tenantId,
  });

  String get fullName => '$firstName $lastName';

  factory UserProfile.fromJson(Map<String, dynamic> json) => UserProfile(
        id: json['id'],
        email: json['email'],
        firstName: json['first_name'],
        lastName: json['last_name'],
        isActive: json['is_active'] ?? true,
        isVerified: json['is_verified'] ?? true,
        role: json['role'] ?? 'student', // default to student if missing
        forcePasswordChange: json['force_password_change'] ?? false,
        tenantId: json['tenant_id'],
      );
}

class OrgProfile {
  final String id;
  final String firstName;
  final String lastName;
  final String? idCardUrl;
  final String? photoUrl;
  final String? admissionNumber;   // for students
  final String? employeeId;        // for staff
  final String? bloodGroup;
  final String? emergencyContact;
  final String? address;
  final String? phone;
  final String? dateOfBirth;
  final String? guardianName;
  final String? guardianPhone;
  final String? staffType;         // Teacher, Admin, etc.
  final String? designation;
  final String? className;         // resolved from enrollments
  final String role;

  OrgProfile({
    required this.id,
    required this.firstName,
    required this.lastName,
    required this.role,
    this.idCardUrl,
    this.photoUrl,
    this.admissionNumber,
    this.employeeId,
    this.bloodGroup,
    this.emergencyContact,
    this.address,
    this.phone,
    this.dateOfBirth,
    this.guardianName,
    this.guardianPhone,
    this.staffType,
    this.designation,
    this.className,
  });

  String get fullName => '$firstName $lastName';
  String get idNumber => admissionNumber ?? employeeId ?? id.substring(0, 8).toUpperCase();

  factory OrgProfile.fromJson(Map<String, dynamic> json) {
    // Resolve class name from first enrollment if present
    String? resolvedClassName;
    final enrollments = json['enrollments'] as List?;
    if (enrollments != null && enrollments.isNotEmpty) {
      resolvedClassName = enrollments[0]['class_name'] as String?;
    }

    return OrgProfile(
      id: json['id'],
      firstName: json['first_name'],
      lastName: json['last_name'],
      role: json['staff_type'] != null ? 'staff' : 'student',
      idCardUrl: json['id_card_url'],
      photoUrl: json['photo_url'],
      admissionNumber: json['admission_number'],
      employeeId: json['employee_id'],
      bloodGroup: json['blood_group'],
      emergencyContact: json['emergency_contact'],
      address: json['address'],
      phone: json['phone'],
      dateOfBirth: json['date_of_birth'],
      guardianName: json['guardian_name'],
      guardianPhone: json['guardian_phone'],
      staffType: json['staff_type'],
      designation: json['designation'],
      className: resolvedClassName,
    );
  }
}

// ── Repository ────────────────────────────────────────────────────────────────

class AuthRepository {
  final Dio _dio;
  AuthRepository(this._dio);

  Future<LoginResponse> login(String email, String password) async {
    final response = await _dio.post('/auth/login', data: {
      'username': email,
      'password': password,
      'grant_type': 'password',
    }, options: Options(contentType: 'application/x-www-form-urlencoded'));
    return LoginResponse.fromJson(response.data);
  }

  Future<UserProfile> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
  }) async {
    final response = await _dio.post('/auth/register', data: {
      'first_name': firstName,
      'last_name': lastName,
      'email': email,
      'password': password,
    });
    return UserProfile.fromJson(response.data);
  }

  Future<UserProfile> getMe() async {
    final response = await _dio.get('/auth/me');
    return UserProfile.fromJson(response.data);
  }

  Future<OrgProfile> getMyOrgProfile() async {
    final response = await _dio.get('/org/profile/me');
    return OrgProfile.fromJson(response.data);
  }

  Future<void> changePassword(String currentPassword, String newPassword) async {
    await _dio.post('/auth/change-password', data: {
      'current_password': currentPassword,
      'new_password': newPassword,
    });
  }
}

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  return AuthRepository(ref.read(dioProvider));
});

final myOrgProfileProvider = FutureProvider.autoDispose<OrgProfile>((ref) async {
  final repo = ref.read(authRepositoryProvider);
  return repo.getMyOrgProfile();
});
