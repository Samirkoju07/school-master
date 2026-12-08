import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

// ─── Models ────────────────────────────────────────────────────────────────────

class Subject {
  final String id;
  final String name;
  final String? code;

  Subject({required this.id, required this.name, this.code});

  factory Subject.fromJson(Map<String, dynamic> j) =>
      Subject(id: j['id'], name: j['name'], code: j['code']);
}

class TimetablePeriod {
  final String id;
  final String name;
  final String startTime;
  final String endTime;
  final bool isBreak;

  TimetablePeriod({
    required this.id,
    required this.name,
    required this.startTime,
    required this.endTime,
    required this.isBreak,
  });

  factory TimetablePeriod.fromJson(Map<String, dynamic> j) => TimetablePeriod(
        id: j['id'],
        name: j['name'],
        startTime: j['start_time'],
        endTime: j['end_time'],
        isBreak: j['is_break'] ?? false,
      );
}

class TimetableEntry {
  final String id;
  final String classId;
  final String periodId;
  final String? subjectId;
  final String? teacherId;
  final String? room;
  final int dayOfWeek;
  final TimetablePeriod? period;
  final Subject? subject;

  TimetableEntry({
    required this.id,
    required this.classId,
    required this.periodId,
    this.subjectId,
    this.teacherId,
    this.room,
    required this.dayOfWeek,
    this.period,
    this.subject,
  });

  factory TimetableEntry.fromJson(Map<String, dynamic> j) => TimetableEntry(
        id: j['id'],
        classId: j['class_id'],
        periodId: j['period_id'],
        subjectId: j['subject_id'],
        teacherId: j['teacher_id'],
        room: j['room'],
        dayOfWeek: j['day_of_week'],
        period: j['period'] != null ? TimetablePeriod.fromJson(j['period']) : null,
        subject: j['subject_'] != null 
            ? Subject.fromJson(j['subject_']) 
            : (j['subject'] != null ? Subject.fromJson(j['subject']) : null),
      );
}

// ─── Providers ─────────────────────────────────────────────────────────────────

final subjectsProvider = FutureProvider.autoDispose<List<Subject>>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/org/subjects');
  return (res.data as List).map((e) => Subject.fromJson(e)).toList();
});

final periodsProvider = FutureProvider.autoDispose<List<TimetablePeriod>>((ref) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/timetable/periods');
  return (res.data as List).map((e) => TimetablePeriod.fromJson(e)).toList();
});

/// Fetch entries for a specific class (for students / schedule view)
final classTimetableProvider =
    FutureProvider.autoDispose.family<List<TimetableEntry>, String>((ref, classId) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/timetable/entries', queryParameters: {'class_id': classId});
  return (res.data as List).map((e) => TimetableEntry.fromJson(e)).toList();
});

/// Fetch entries for a specific teacher
final teacherTimetableProvider =
    FutureProvider.autoDispose.family<List<TimetableEntry>, String>((ref, teacherId) async {
  final dio = ref.read(dioProvider);
  final res = await dio.get('/timetable/entries', queryParameters: {'teacher_id': teacherId});
  return (res.data as List).map((e) => TimetableEntry.fromJson(e)).toList();
});

/// Today's entries for a class (filtered by day_of_week)
final todayEntriesProvider =
    FutureProvider.autoDispose.family<List<TimetableEntry>, String>((ref, classId) async {
  final dio = ref.read(dioProvider);
  // Monday=0 … Sunday=6 (Dart weekday: Mon=1, Sun=7; convert: weekday - 1)
  final dayOfWeek = DateTime.now().weekday - 1;
  final res = await dio.get('/timetable/entries', queryParameters: {
    'class_id': classId,
    'day_of_week': dayOfWeek,
  });
  return (res.data as List).map((e) => TimetableEntry.fromJson(e)).toList();
});
