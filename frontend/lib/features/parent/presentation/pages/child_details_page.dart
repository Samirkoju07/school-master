import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../engines/parent/parent_repository.dart';
import '../../../student/presentation/pages/my_attendance_page.dart';
import '../../../student/presentation/pages/my_results_page.dart';
import '../../../student/presentation/pages/my_assignments_page.dart';
import '../../../student/presentation/pages/my_fees_page.dart';

class ChildDetailsPage extends ConsumerWidget {
  final ChildProfile childProfile;

  const ChildDetailsPage({super.key, required this.childProfile});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return DefaultTabController(
      length: 4,
      child: Scaffold(
        appBar: AppBar(
          title: Text('${childProfile.firstName}\'s Progress'),
          bottom: const TabBar(
            isScrollable: true,
            tabs: [
              Tab(text: 'Attendance'),
              Tab(text: 'Results'),
              Tab(text: 'Assignments'),
              Tab(text: 'Fees'),
            ],
          ),
        ),
        body: const TabBarView(
          children: [
            MyAttendancePage(embedded: true),
            MyResultsPage(embedded: true),
            MyAssignmentsPage(isReadOnly: true, embedded: true),
            MyFeesPage(isReadOnly: true, embedded: true),
          ],
        ),
      ),
    );
  }
}
