import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/network/api_client.dart';
import '../../../../shared/widgets/app_scaffold.dart';

final invoicesListProvider = FutureProvider.autoDispose<List<dynamic>>((ref) async {
  final dio = ref.watch(dioProvider);
  final response = await dio.get('/finance/invoices');
  return response.data as List<dynamic>;
});

class MyFeesPage extends ConsumerWidget {
  final bool isReadOnly;
  final bool embedded;
  const MyFeesPage({super.key, this.isReadOnly = false, this.embedded = false});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final invoicesAsync = ref.watch(invoicesListProvider);

    final list = invoicesAsync.when(
      data: (invoices) {
        if (invoices.isEmpty) {
          return const Center(child: Text('No invoices found.'));
        }
        return RefreshIndicator(
          onRefresh: () => ref.refresh(invoicesListProvider.future),
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: invoices.length,
            itemBuilder: (context, index) {
              final invoice = invoices[index];
              final title = invoice['title'] ?? 'Invoice';
              final amount = invoice['amount']?.toString() ?? '0.00';
              final status = (invoice['status'] ?? 'pending').toString().toLowerCase();
              final dueDate = invoice['due_date'] != null
                  ? DateTime.parse(invoice['due_date']).toLocal().toString().split(' ')[0]
                  : 'N/A';

              final isPaid = status == 'paid';
              final statusColor = isPaid ? Colors.green : Colors.red;

              return Card(
                margin: const EdgeInsets.only(bottom: 12.0),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                child: ListTile(
                  contentPadding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                  title: Text(title, style: const TextStyle(fontWeight: FontWeight.bold)),
                  subtitle: Padding(
                    padding: const EdgeInsets.only(top: 4.0),
                    child: Text('Due: $dueDate\nStatus: ${status.toUpperCase()}'),
                  ),
                  isThreeLine: true,
                  trailing: Text(
                    '\$$amount',
                    style: TextStyle(
                      color: statusColor,
                      fontWeight: FontWeight.bold,
                      fontSize: 16,
                    ),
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
              onPressed: () => ref.refresh(invoicesListProvider.future),
              child: const Text('Retry'),
            ),
          ],
        ),
      ),
    );

    if (embedded) return list;
    return AppScaffold(title: 'My Fees', child: list);
  }
}
