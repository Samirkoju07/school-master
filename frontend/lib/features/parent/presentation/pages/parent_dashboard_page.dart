import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../engines/parent/parent_repository.dart';
import '../../../../shared/widgets/app_scaffold.dart';
import '../../../../core/router/app_router.dart';

class ParentDashboardPage extends ConsumerWidget {
  const ParentDashboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final childrenAsync = ref.watch(myChildrenProvider);

    return AppScaffold(
      title: 'Parent Dashboard',
      child: childrenAsync.when(
        data: (children) {
          if (children.isEmpty) {
            return const Center(child: Text('No children linked to your account.'));
          }
          return ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: children.length,
            itemBuilder: (context, index) {
              final child = children[index];
              return Card(
                margin: const EdgeInsets.only(bottom: 16),
                child: ListTile(
                  leading: const CircleAvatar(
                    child: Icon(Icons.person),
                  ),
                  title: Text('${child.firstName} ${child.lastName}'),
                  subtitle: const Text('View academic progress'),
                  trailing: const Icon(Icons.arrow_forward_ios),
                  onTap: () {
                    // Navigate to ChildDetailsPage and pass the child object
                    context.push(AppRoutes.childDetails, extra: child);
                  },
                ),
              );
            },
          );
        },
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (err, _) => Center(child: Text('Error: $err')),
      ),
    );
  }
}
