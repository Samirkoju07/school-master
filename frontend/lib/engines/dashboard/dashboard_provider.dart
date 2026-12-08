import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

class DashboardSummary {
  final int totalStudents;
  final int totalTeachers;
  final int totalClasses;
  final double avgAttendance;

  DashboardSummary({
    required this.totalStudents,
    required this.totalTeachers,
    required this.totalClasses,
    required this.avgAttendance,
  });

  factory DashboardSummary.fromJson(Map<String, dynamic> json) => DashboardSummary(
        totalStudents: json['total_students'] ?? 0,
        totalTeachers: json['total_teachers'] ?? 0,
        totalClasses: json['total_classes'] ?? 0,
        avgAttendance: (json['avg_attendance'] ?? 0).toDouble(),
      );
}

final dashboardStatsProvider = FutureProvider.autoDispose<DashboardSummary>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/dashboard/summary');
  return DashboardSummary.fromJson(res.data);
});
