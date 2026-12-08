import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

class ClassModel {
  final String id;
  final String name;
  final String grade;
  final String section;
  final String academicYear;

  ClassModel({
    required this.id,
    required this.name,
    required this.grade,
    required this.section,
    required this.academicYear,
  });

  factory ClassModel.fromJson(Map<String, dynamic> json) => ClassModel(
        id: json['id'],
        name: json['name'],
        grade: json['grade'],
        section: json['section'],
        academicYear: json['academic_year'],
      );
}

final classesProvider = FutureProvider.autoDispose<List<ClassModel>>((ref) async {
  final dio = ref.read(dioProvider);
  final response = await dio.get('/org/classes');
  final List<dynamic> data = response.data;
  return data.map((e) => ClassModel.fromJson(e)).toList();
});
