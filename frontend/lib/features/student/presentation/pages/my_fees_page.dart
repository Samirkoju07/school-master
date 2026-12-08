import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class MyFeesPage extends ConsumerWidget {
  final bool isReadOnly;
  final bool embedded;
  const MyFeesPage({super.key, this.isReadOnly = false, this.embedded = false});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ListView(
      padding: const EdgeInsets.all(16),
      children: [
          const Card(
            child: ListTile(
              title: Text('Tuition Fee - Term 1'),
              subtitle: Text('Due: Sept 1, 2026'),
              trailing: Text('\$500.00', style: TextStyle(color: Colors.red, fontWeight: FontWeight.bold)),
            ),
          ),
          Card(
            child: ListTile(
              title: const Text('Library Fee'),
              subtitle: const Text('Paid'),
              trailing: const Text('\$50.00', style: TextStyle(color: Colors.green, fontWeight: FontWeight.bold)),
            ),
          ),
          const SizedBox(height: 16),
          if (!isReadOnly)
            ElevatedButton(
              onPressed: () {
                showDialog(
                  context: context,
                  builder: (context) => AlertDialog(
                    title: const Text('Processing Payment'),
                    content: const Text('Connecting to payment gateway... (Mocked for now)'),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.of(context).pop(),
                        child: const Text('Cancel'),
                      ),
                      ElevatedButton(
                        onPressed: () {
                          Navigator.of(context).pop();
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Payment Successful!')),
                          );
                        },
                        child: const Text('Simulate Success'),
                      ),
                    ],
                  ),
                );
              },
              child: const Text('Pay Dues'),
            ),
        ],
    );

    if (embedded) return list;
    return AppScaffold(title: 'My Fees', child: list);
  }
}
