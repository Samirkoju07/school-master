import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../../core/network/api_client.dart';
import '../../../../engines/auth/auth_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';

final examsListProvider = FutureProvider.autoDispose<List<dynamic>>((ref) async {
  final dio = ref.watch(dioProvider);
  final response = await dio.get('/exams/');
  return response.data as List<dynamic>;
});

final examResultsProvider = FutureProvider.autoDispose.family<List<dynamic>, String>((ref, examId) async {
  final dio = ref.watch(dioProvider);
  final response = await dio.get('/exams/$examId/results');
  return response.data as List<dynamic>;
});

class ExamResultsPage extends ConsumerStatefulWidget {
  const ExamResultsPage({super.key});

  @override
  ConsumerState<ExamResultsPage> createState() => _ExamResultsPageState();
}

class _ExamResultsPageState extends ConsumerState<ExamResultsPage> {
  String? selectedExamId;

  Future<void> _downloadReportCard(String studentId, String examId) async {
    final baseUrl = ref.read(dioProvider).options.baseUrl;
    final url = Uri.parse('$baseUrl/exams/report-card/$studentId?exam_id=$examId');
    if (await canLaunchUrl(url)) {
      await launchUrl(url);
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not open report card link')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final examsAsync = ref.watch(examsListProvider);
    final user = ref.watch(authProvider).user;

    return AppScaffold(
      title: 'Exam Results',
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            examsAsync.when(
              data: (exams) {
                if (exams.isEmpty) {
                  return const Text('No exams available.');
                }
                
                // Auto-select first exam if none selected
                if (selectedExamId == null && exams.isNotEmpty) {
                  WidgetsBinding.instance.addPostFrameCallback((_) {
                    setState(() {
                      selectedExamId = exams.first['id'].toString();
                    });
                  });
                }

                return DropdownButtonFormField<String>(
                  initialValue: selectedExamId,
                  decoration: const InputDecoration(
                    labelText: 'Select Exam',
                    border: OutlineInputBorder(),
                  ),
                  items: exams.map((exam) {
                    return DropdownMenuItem<String>(
                      value: exam['id'].toString(),
                      child: Text(exam['name'] ?? 'Unknown Exam'),
                    );
                  }).toList(),
                  onChanged: (val) {
                    setState(() {
                      selectedExamId = val;
                    });
                  },
                );
              },
              loading: () => const CircularProgressIndicator(),
              error: (err, stack) => Text('Error loading exams: $err'),
            ),
            const SizedBox(height: 20),
            
            if (selectedExamId != null) ...[
              Expanded(
                child: ref.watch(examResultsProvider(selectedExamId!)).when(
                  data: (results) {
                    if (results.isEmpty) {
                      return const Center(child: Text('No results found for this exam.'));
                    }
                    return Column(
                      children: [
                        Expanded(
                          child: ListView.builder(
                            itemCount: results.length,
                            itemBuilder: (context, index) {
                              final res = results[index];
                              return Card(
                                margin: const EdgeInsets.only(bottom: 12.0),
                                child: ListTile(
                                  title: Text(res['subject_name'] ?? 'Subject'),
                                  trailing: Text(
                                    '${res['marks_obtained']} / ${res['max_marks']}',
                                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                                  ),
                                  subtitle: Text(res['grade'] ?? ''),
                                ),
                              );
                            },
                          ),
                        ),
                        const SizedBox(height: 16),
                        if (user != null)
                          SizedBox(
                            width: double.infinity,
                            height: 50,
                            child: ElevatedButton.icon(
                              onPressed: () => _downloadReportCard(user.id, selectedExamId!),
                              icon: const Icon(Icons.download),
                              label: const Text('Download Report Card'),
                            ),
                          ),
                      ],
                    );
                  },
                  loading: () => const Center(child: CircularProgressIndicator()),
                  error: (err, stack) => Center(child: Text('Error loading results: $err')),
                ),
              ),
            ]
          ],
        ),
      ),
    );
  }
}
