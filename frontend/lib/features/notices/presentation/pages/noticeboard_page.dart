import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_client.dart';
import '../../../../shared/widgets/app_scaffold.dart';

final noticesListProvider = FutureProvider.autoDispose<List<dynamic>>((ref) async {
  final dio = ref.watch(dioProvider);
  final response = await dio.get('/notifications/notices');
  return response.data as List<dynamic>;
});

class NoticeboardPage extends ConsumerWidget {
  const NoticeboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final noticesAsync = ref.watch(noticesListProvider);

    return AppScaffold(
      title: 'Noticeboard',
      child: noticesAsync.when(
        data: (notices) {
          if (notices.isEmpty) {
            return const Center(child: Text('No notices available.'));
          }
          return RefreshIndicator(
            onRefresh: () => ref.refresh(noticesListProvider.future),
            child: ListView.builder(
              padding: const EdgeInsets.all(16.0),
              itemCount: notices.length,
              itemBuilder: (context, index) {
                final notice = notices[index];
                final title = notice['title'] ?? 'No Title';
                final message = notice['message'] ?? '';
                final createdAt = notice['created_at'] != null
                    ? DateTime.parse(notice['created_at']).toLocal()
                    : null;

                return Card(
                  margin: const EdgeInsets.only(bottom: 12.0),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12.0),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                              ),
                        ),
                        const SizedBox(height: 8.0),
                        Text(message),
                        if (createdAt != null) ...[
                          const SizedBox(height: 12.0),
                          Text(
                            createdAt.toString().split('.')[0],
                            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                                  color: Colors.grey,
                                ),
                          ),
                        ]
                      ],
                    ),
                  ),
                );
              },
            ),
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, stack) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline, color: Colors.red, size: 48),
              const SizedBox(height: 16),
              Text('Error: $err'),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => ref.refresh(noticesListProvider.future),
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
