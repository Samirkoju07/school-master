import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

class ChildProfile {
  final String id;
  final String firstName;
  final String lastName;
  final String classId;

  ChildProfile({
    required this.id,
    required this.firstName,
    required this.lastName,
    required this.classId,
  });

  factory ChildProfile.fromJson(Map<String, dynamic> json) {
    return ChildProfile(
      id: json['id'],
      firstName: json['first_name'],
      lastName: json['last_name'],
      classId: json['class_id'] ?? '',
    );
  }
}

class ParentRepository {
  final Dio _dio;

  ParentRepository(this._dio);

  Future<List<ChildProfile>> getMyChildren() async {
    final res = await _dio.get('/parents/my-children');
    return (res.data as List).map((e) => ChildProfile.fromJson(e)).toList();
  }
}

final parentRepositoryProvider = Provider<ParentRepository>((ref) {
  return ParentRepository(ref.read(dioProvider));
});

final myChildrenProvider = FutureProvider<List<ChildProfile>>((ref) async {
  return ref.read(parentRepositoryProvider).getMyChildren();
});
