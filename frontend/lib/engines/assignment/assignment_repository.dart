import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

// ─── Models ────────────────────────────────────────────────────────────────────

class Assignment {
  final String id;
  final String classId;
  final String teacherId;
  final String title;
  final String? description;
  final DateTime dueDate;
  final double maxScore;
  final DateTime createdAt;

  Assignment({
    required this.id,
    required this.classId,
    required this.teacherId,
    required this.title,
    this.description,
    required this.dueDate,
    required this.maxScore,
    required this.createdAt,
  });

  factory Assignment.fromJson(Map<String, dynamic> json) {
    return Assignment(
      id: json['id'],
      classId: json['class_id'],
      teacherId: json['teacher_id'],
      title: json['title'],
      description: json['description'],
      dueDate: DateTime.parse(json['due_date']),
      maxScore: (json['max_score'] as num).toDouble(),
      createdAt: DateTime.parse(json['created_at']),
    );
  }
}

class AssignmentSubmission {
  final String id;
  final String assignmentId;
  final String studentId;
  final String? contentText;
  final String? contentUrl;
  final DateTime? submittedAt;
  final bool isLate;
  final double? score;
  final String? feedback;

  AssignmentSubmission({
    required this.id,
    required this.assignmentId,
    required this.studentId,
    this.contentText,
    this.contentUrl,
    this.submittedAt,
    required this.isLate,
    this.score,
    this.feedback,
  });

  factory AssignmentSubmission.fromJson(Map<String, dynamic> j) {
    return AssignmentSubmission(
      id: j['id'],
      assignmentId: j['assignment_id'],
      studentId: j['student_id'],
      contentText: j['content_text'],
      contentUrl: j['content_url'],
      submittedAt: j['submitted_at'] != null ? DateTime.parse(j['submitted_at']) : null,
      isLate: j['is_late'] ?? false,
      score: j['score'] != null ? (j['score'] as num).toDouble() : null,
      feedback: j['feedback'],
    );
  }
}

// ─── Repository ────────────────────────────────────────────────────────────────

class AssignmentRepository {
  final Dio _dio;
  AssignmentRepository(this._dio);

  Future<List<Assignment>> getAssignments({String? classId}) async {
    final params = classId != null ? {'class_id': classId} : null;
    final res = await _dio.get('/assignments/', queryParameters: params);
    return (res.data as List).map((x) => Assignment.fromJson(x)).toList();
  }

  Future<Assignment> createAssignment({
    required String classId,
    required String teacherId,
    required String title,
    String? description,
    required DateTime dueDate,
    required double maxScore,
  }) async {
    final res = await _dio.post('/assignments/', data: {
      'class_id': classId,
      'teacher_id': teacherId,
      'title': title,
      'description': description,
      'due_date': dueDate.toIso8601String(),
      'max_score': maxScore,
    });
    return Assignment.fromJson(res.data);
  }

  Future<List<AssignmentSubmission>> getSubmissions(String assignmentId) async {
    final res = await _dio.get('/assignments/$assignmentId/submissions');
    return (res.data as List).map((x) => AssignmentSubmission.fromJson(x)).toList();
  }

  Future<AssignmentSubmission> submitAssignment({
    required String assignmentId,
    required String studentId,
    String? contentText,
    String? contentUrl,
  }) async {
    final res = await _dio.post('/assignments/$assignmentId/submit', data: {
      'student_id': studentId,
      'content_text': contentText,
      'content_url': contentUrl,
    });
    return AssignmentSubmission.fromJson(res.data);
  }

  Future<AssignmentSubmission> gradeSubmission({
    required String submissionId,
    required double score,
    String? feedback,
  }) async {
    final res = await _dio.patch('/assignments/submissions/$submissionId/grade', data: {
      'score': score,
      'feedback': feedback,
    });
    return AssignmentSubmission.fromJson(res.data);
  }
}

// ─── Providers ─────────────────────────────────────────────────────────────────

final assignmentRepositoryProvider =
    Provider((ref) => AssignmentRepository(ref.watch(dioProvider)));

final assignmentsProvider =
    FutureProvider.autoDispose.family<List<Assignment>, String?>((ref, classId) async {
  if (classId == null) {
    return ref.watch(assignmentRepositoryProvider).getAssignments();
  }
  return ref.watch(assignmentRepositoryProvider).getAssignments(classId: classId);
});

final submissionsProvider =
    FutureProvider.autoDispose.family<List<AssignmentSubmission>, String>((ref, assignmentId) {
  return ref.watch(assignmentRepositoryProvider).getSubmissions(assignmentId);
});
