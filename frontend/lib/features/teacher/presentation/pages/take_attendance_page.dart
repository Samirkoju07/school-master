import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class TakeAttendancePage extends ConsumerStatefulWidget {
  const TakeAttendancePage({super.key});

  @override
  ConsumerState<TakeAttendancePage> createState() => _TakeAttendancePageState();
}

class _TakeAttendancePageState extends ConsumerState<TakeAttendancePage> {
  final List<String> students = ['Rahul Sharma', 'Sneha Patel', 'Amit Kumar', 'Priya Singh'];
  final Map<String, bool> attendance = {};

  @override
  void initState() {
    super.initState();
    for (var student in students) {
      attendance[student] = true; // default present
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppScaffold(
      title: 'Take Attendance',
      child: Column(
        children: [
          Expanded(
            child: ListView.builder(
              itemCount: students.length,
              itemBuilder: (context, index) {
                final student = students[index];
                final isPresent = attendance[student] ?? true;
                return SwitchListTile(
                  title: Text(student),
                  subtitle: Text(isPresent ? 'Present' : 'Absent'),
                  value: isPresent,
                  onChanged: (val) {
                    setState(() {
                      attendance[student] = val;
                    });
                  },
                );
              },
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16.0),
            child: ElevatedButton(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Attendance Saved')),
                );
              },
              child: const Text('Save Attendance'),
            ),
          ),
        ],
      ),
    );
  }
}
