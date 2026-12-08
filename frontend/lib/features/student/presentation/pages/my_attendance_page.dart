import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class MyAttendancePage extends ConsumerWidget {
  final bool embedded;
  const MyAttendancePage({super.key, this.embedded = false});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final body = Center(
      child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.check_circle_outline, size: 80, color: Colors.green),
            const SizedBox(height: 16),
            Text(
              '85%',
              style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                    fontWeight: FontWeight.bold,
                    color: Colors.green,
                  ),
            ),
            const Text('Overall Attendance'),
            const SizedBox(height: 32),
            const ListTile(
              leading: Icon(Icons.date_range),
              title: Text('Present: 45 Days'),
            ),
            const ListTile(
              leading: Icon(Icons.date_range, color: Colors.red),
              title: Text('Absent: 8 Days'),
            ),
          ],
      ),
    );

    if (embedded) return body;
    return AppScaffold(title: 'My Attendance', child: body);
  }
}
