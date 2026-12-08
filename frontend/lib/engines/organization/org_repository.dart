import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

// ─── Student Model ────────────────────────────────────────────────────────────

class Student {
  final String id;
  final String firstName;
  final String lastName;
  final String rollNumber;
  final String admissionNumber;
  final String classId;
  final String? email;
  final String? phone;
  final String? guardianName;
  final String? guardianPhone;
  final bool isActive;

  Student({
    required this.id,
    required this.firstName,
    required this.lastName,
    required this.rollNumber,
    required this.admissionNumber,
    required this.classId,
    this.email,
    this.phone,
    this.guardianName,
    this.guardianPhone,
    required this.isActive,
  });

  String get fullName => '$firstName $lastName';

  factory Student.fromJson(Map<String, dynamic> j) => Student(
        id: j['id'],
        firstName: j['first_name'],
        lastName: j['last_name'],
        rollNumber: j['roll_number'] ?? '',
        admissionNumber: j['admission_number'] ?? '',
        classId: j['class_id'] ?? '',
        email: j['email'],
        phone: j['phone'],
        guardianName: j['guardian_name'],
        guardianPhone: j['guardian_phone'],
        isActive: j['is_active'] ?? true,
      );
}

// ─── Teacher Model ────────────────────────────────────────────────────────────

class Teacher {
  final String id;
  final String firstName;
  final String lastName;
  final String email;
  final String employeeId;
  final String? phone;
  final String? qualification;
  final String? subjectSpecialization;
  final bool isActive;

  Teacher({
    required this.id,
    required this.firstName,
    required this.lastName,
    required this.email,
    required this.employeeId,
    this.phone,
    this.qualification,
    this.subjectSpecialization,
    required this.isActive,
  });

  String get fullName => '$firstName $lastName';

  factory Teacher.fromJson(Map<String, dynamic> j) => Teacher(
        id: j['id'],
        firstName: j['first_name'],
        lastName: j['last_name'],
        email: j['email'] ?? '',
        employeeId: j['employee_id'] ?? '',
        phone: j['phone'],
        qualification: j['qualification'],
        subjectSpecialization: j['subject_specialization'],
        isActive: j['is_active'] ?? true,
      );
}

// ─── Class Model ─────────────────────────────────────────────────────────────

class SchoolClass {
  final String id;
  final String name;
  final String grade;
  final String section;
  final String academicYear;

  SchoolClass({
    required this.id,
    required this.name,
    required this.grade,
    required this.section,
    required this.academicYear,
  });

  factory SchoolClass.fromJson(Map<String, dynamic> j) => SchoolClass(
        id: j['id'],
        name: j['name'] ?? '${j['grade']}${j['section']}',
        grade: j['grade'] ?? '',
        section: j['section'] ?? '',
        academicYear: j['academic_year'] ?? '',
      );
}

// ─── Providers ────────────────────────────────────────────────────────────────

final studentsProvider = FutureProvider.autoDispose.family<List<Student>, String?>((ref, classId) async {
  final dio = ref.read(dioProvider);
  final params = classId != null ? {'class_id': classId} : null;
  final res = await dio.get('/org/students', queryParameters: params);
  return (res.data as List).map((e) => Student.fromJson(e)).toList();
});

final teachersProvider = FutureProvider.autoDispose<List<Teacher>>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/org/teachers');
  return (res.data as List).map((e) => Teacher.fromJson(e)).toList();
});

final classesProvider = FutureProvider.autoDispose<List<SchoolClass>>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/org/classes');
  return (res.data as List).map((e) => SchoolClass.fromJson(e)).toList();
});
