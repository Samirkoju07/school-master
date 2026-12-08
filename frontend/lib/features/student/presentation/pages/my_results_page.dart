import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class MyResultsPage extends ConsumerWidget {
  final bool embedded;
  const MyResultsPage({super.key, this.embedded = false});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ListView(
      padding: const EdgeInsets.all(16),
      children: const [
          Card(
            child: ListTile(
              title: Text('Midterm Exam'),
              subtitle: Text('Grade: A | Score: 95/100'),
              trailing: Icon(Icons.arrow_forward_ios, size: 16),
            ),
          ),
          Card(
            child: ListTile(
              title: Text('Final Exam'),
              subtitle: Text('Grade: A+ | Score: 98/100'),
              trailing: Icon(Icons.arrow_forward_ios, size: 16),
            ),
          ),
        ],
    );

    if (embedded) return list;
    return AppScaffold(title: 'My Results', child: list);
  }
}
