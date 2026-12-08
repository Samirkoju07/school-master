import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:file_picker/file_picker.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class MyAssignmentsPage extends ConsumerWidget {
  final bool isReadOnly;
  final bool embedded;
  const MyAssignmentsPage({super.key, this.isReadOnly = false, this.embedded = false});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final list = ListView(
      padding: const EdgeInsets.all(16),
      children: [
          Card(
            child: ListTile(
              title: const Text('Math Homework 4'),
              subtitle: const Text('Due: Tomorrow'),
              trailing: isReadOnly ? null : ElevatedButton(
                onPressed: () async {
                  FilePickerResult? result = await FilePicker.platform.pickFiles(
                    allowMultiple: true,
                    type: FileType.custom,
                    allowedExtensions: ['jpg', 'pdf', 'png'],
                  );

                  if (result != null) {
                    final files = result.paths.map((path) => path).toList();
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text('Selected ${files.length} file(s) for upload')),
                      );
                    }
                  } else {
                    // User canceled the picker
                  }
                },
                child: const Text('Upload'),
              ),
            ),
          ),
          Card(
            child: ListTile(
              title: const Text('Science Project'),
              subtitle: const Text('Due: Next Week'),
              trailing: isReadOnly ? null : ElevatedButton(
                onPressed: () {},
                child: const Text('Upload'),
              ),
            ),
          ),
        ],
    );

    if (embedded) return list;
    return AppScaffold(title: 'My Assignments', child: list);
  }
}
