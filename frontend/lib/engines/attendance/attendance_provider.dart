import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../core/network/api_client.dart';

// ─── Attendance Models ────────────────────────────────────────────────────────

class AttendanceSession {
  final String id;
  final String classId;
  final String date;
  final bool isFinalized;
  final String? subject;

  AttendanceSession({
    required this.id,
    required this.classId,
    required this.date,
    required this.isFinalized,
    this.subject,
  });

  factory AttendanceSession.fromJson(Map<String, dynamic> j) {
    String? subjectName;
    if (j['subject_'] != null && j['subject_'] is Map) {
      subjectName = j['subject_']['name'];
    } else {
      subjectName = j['subject'];
    }
    return AttendanceSession(
      id: j['id'],
      classId: j['class_id'],
      date: j['date'],
      isFinalized: j['is_finalized'] ?? false,
      subject: subjectName,
    );
  }
}

class AttendanceRecord {
  final String id;
  final String studentId;
  final String status; // 'present' | 'absent' | 'late' | 'excused'
  final String? note;

  AttendanceRecord({
    required this.id,
    required this.studentId,
    required this.status,
    this.note,
  });

  factory AttendanceRecord.fromJson(Map<String, dynamic> j) => AttendanceRecord(
        id: j['id'],
        studentId: j['student_id'],
        status: j['status'],
        note: j['note'],
      );
}

class AttendanceSummary {
  final String classId;
  final String date;
  final int totalStudents;
  final int present;
  final int absent;
  final int late;
  final double percentage;

  AttendanceSummary({
    required this.classId,
    required this.date,
    required this.totalStudents,
    required this.present,
    required this.absent,
    required this.late,
    required this.percentage,
  });

  factory AttendanceSummary.fromJson(Map<String, dynamic> j) => AttendanceSummary(
        classId: j['class_id'] ?? '',
        date: j['date'] ?? '',
        totalStudents: j['total_students'] ?? 0,
        present: j['present'] ?? 0,
        absent: j['absent'] ?? 0,
        late: j['late'] ?? 0,
        percentage: (j['percentage'] ?? 0.0).toDouble(),
      );
}

// ─── Monthly Register Data ────────────────────────────────────────────────────

/// Holds the full register matrix for one month.
/// [matrix]: studentId → { dayNumber → status }
/// [daysWithData]: sorted list of day numbers that have at least one session
class MonthlyRegister {
  final Map<String, Map<int, String>> matrix;
  final List<int> daysWithData;

  MonthlyRegister({required this.matrix, required this.daysWithData});
}

// ─── Attendance State ─────────────────────────────────────────────────────────

class AttendanceState {
  final Map<String, String> studentStatuses; // studentId -> status
  final bool isSubmitting;
  final String? error;
  final bool submitted;

  const AttendanceState({
    this.studentStatuses = const {},
    this.isSubmitting = false,
    this.error,
    this.submitted = false,
  });

  AttendanceState copyWith({
    Map<String, String>? studentStatuses,
    bool? isSubmitting,
    String? error,
    bool? submitted,
  }) => AttendanceState(
    studentStatuses: studentStatuses ?? this.studentStatuses,
    isSubmitting: isSubmitting ?? this.isSubmitting,
    error: error,
    submitted: submitted ?? this.submitted,
  );
}

class AttendanceNotifier extends StateNotifier<AttendanceState> {
  final Ref _ref;
  AttendanceNotifier(this._ref) : super(const AttendanceState());

  void setStatus(String studentId, String status) {
    final updated = Map<String, String>.from(state.studentStatuses);
    updated[studentId] = status;
    state = state.copyWith(studentStatuses: updated);
  }

  void markAll(String status, List<String> studentIds) {
    final updated = <String, String>{for (var id in studentIds) id: status};
    state = state.copyWith(studentStatuses: updated);
  }

  Future<bool> submitAttendance(String classId, DateTime date, {String? subject}) async {
    state = state.copyWith(isSubmitting: true, error: null);
    try {
      final dio = _ref.read(dioProvider);
      final dateStr = DateFormat('yyyy-MM-dd').format(date);
      
      // 1. Check if session exists
      final queryParams = {
        'class_id': classId,
        'date': dateStr,
      };
      if (subject != null && subject.trim().isNotEmpty) {
        queryParams['subject'] = subject.trim();
      }
      
      final checkRes = await dio.get('/attendance/sessions', queryParameters: queryParams);
      final existingSessions = checkRes.data as List;
      
      String sessionId;
      if (existingSessions.isNotEmpty) {
        sessionId = existingSessions.first['id'];
      } else {
        // 2. Create new session
        final data = {
          'class_id': classId,
          'date': dateStr,
        };
        if (subject != null && subject.trim().isNotEmpty) {
          data['subject'] = subject.trim();
        }
        final createRes = await dio.post('/attendance/sessions', data: data);
        sessionId = createRes.data['id'];
      }

      // 3. Submit records
      final records = state.studentStatuses.entries
          .map((e) => {'student_id': e.key, 'status': e.value})
          .toList();
      await dio.post(
        '/attendance/sessions/$sessionId/submit',
        data: {'session_id': sessionId, 'records': records},
      );
      state = state.copyWith(isSubmitting: false, submitted: true);
      return true;
    } catch (e) {
      state = state.copyWith(isSubmitting: false, error: 'Failed to submit attendance.');
      return false;
    }
  }

  void reset() => state = const AttendanceState();
}

final attendanceNotifierProvider =
    StateNotifierProvider.autoDispose<AttendanceNotifier, AttendanceState>(
  (ref) => AttendanceNotifier(ref),
);

final attendanceSessionsProvider =
    FutureProvider.autoDispose.family<List<AttendanceSession>, Map<String, String>>((ref, params) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/attendance/sessions', queryParameters: params);
  return (res.data as List).map((e) => AttendanceSession.fromJson(e)).toList();
});

// ─── Monthly Register Provider ────────────────────────────────────────────────
// Key: { 'class_id': ..., 'month': '2026-07' }

final monthlyRegisterProvider = FutureProvider.autoDispose
    .family<MonthlyRegister, Map<String, String>>((ref, params) async {
  final dio = ref.read(dioProvider);

  // 1. Fetch all sessions for this class in the given month
  final parts = params['month']!.split('-');
  final year = int.parse(parts[0]);
  final month = int.parse(parts[1]);
  final startDate = DateTime(year, month, 1);
  final endDate = DateTime(year, month + 1, 0);

  final queryParams = {
    'class_id': params['class_id']!,
    'start_date': DateFormat('yyyy-MM-dd').format(startDate),
    'end_date': DateFormat('yyyy-MM-dd').format(endDate),
    'limit': '100',
  };
  if (params.containsKey('subject') && params['subject']!.trim().isNotEmpty) {
    queryParams['subject'] = params['subject']!.trim();
  }

  final sessionsRes = await dio.get('/attendance/sessions', queryParameters: queryParams);
  final allSessions = (sessionsRes.data as List)
      .map((e) => AttendanceSession.fromJson(e))
      .toList();

  if (allSessions.isEmpty) {
    return MonthlyRegister(matrix: {}, daysWithData: []);
  }

  // 2. For each session, fetch its records
  final matrix = <String, Map<int, String>>{};
  final daysWithData = <int>{};

  for (final session in allSessions) {
    final day = int.tryParse(session.date.split('-')[2]) ?? 0;
    if (day == 0) continue;
    daysWithData.add(day);

    final recordsRes =
        await dio.get('/attendance/sessions/${session.id}/records');
    final records = (recordsRes.data as List)
        .map((e) => AttendanceRecord.fromJson(e))
        .toList();

    for (final record in records) {
      matrix.putIfAbsent(record.studentId, () => {});
      matrix[record.studentId]![day] = record.status;
    }
  }

  return MonthlyRegister(
    matrix: matrix,
    daysWithData: daysWithData.toList()..sort(),
  );
});
