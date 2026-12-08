import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class TeachersPage extends ConsumerStatefulWidget {
  const TeachersPage({super.key});

  @override
  ConsumerState<TeachersPage> createState() => _TeachersPageState();
}

class _TeachersPageState extends ConsumerState<TeachersPage> {
  String _search = '';

  @override
  Widget build(BuildContext context) {
    final teachersAsync = ref.watch(teachersProvider);

    return AppScaffold(
      title: 'Teachers',
      actions: [
        IconButton(
          icon: const Icon(Icons.person_add_rounded, color: Color(0xFF6366F1)),
          onPressed: () {},
          tooltip: 'Add Teacher',
        ),
      ],
      child: Column(
        children: [
          // ── Filter Bar ────────────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Expanded(
                  child: Container(
                    height: 40,
                    decoration: BoxDecoration(
                      color: const Color(0xFF1F2937),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFF374151)),
                    ),
                    child: TextField(
                      onChanged: (v) => setState(() => _search = v),
                      style: const TextStyle(color: Colors.white, fontSize: 13),
                      decoration: const InputDecoration(
                        hintText: 'Search by name or employee ID...',
                        hintStyle: TextStyle(color: Color(0xFF4B5563), fontSize: 13),
                        prefixIcon: Icon(Icons.search_rounded, color: Color(0xFF4B5563), size: 18),
                        border: InputBorder.none,
                        contentPadding: EdgeInsets.symmetric(vertical: 10),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // ── Teacher List ──────────────────────────────────────────────────
          Expanded(
            child: teachersAsync.when(
              data: (teachers) {
                final filtered = teachers.where((t) {
                  if (_search.isEmpty) return true;
                  return t.fullName.toLowerCase().contains(_search.toLowerCase()) ||
                      t.employeeId.toLowerCase().contains(_search.toLowerCase());
                }).toList();

                if (filtered.isEmpty) {
                  return const Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.person_off_rounded, color: Color(0xFF374151), size: 56),
                        SizedBox(height: 12),
                        Text('No teachers found', style: TextStyle(color: Color(0xFF6B7280), fontSize: 14)),
                      ],
                    ),
                  );
                }

                return ListView.builder(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  itemCount: filtered.length,
                  itemBuilder: (ctx, i) {
                    final t = filtered[i];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      decoration: BoxDecoration(
                        color: const Color(0xFF111827),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFF1F2937)),
                      ),
                      child: ListTile(
                        onTap: () {},
                        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                        leading: CircleAvatar(
                          radius: 22,
                          backgroundColor: const Color(0xFF10B981).withValues(alpha: 0.2),
                          child: Text(
                            t.firstName.substring(0, 1).toUpperCase(),
                            style: const TextStyle(
                              color: Color(0xFF10B981),
                              fontWeight: FontWeight.bold,
                              fontSize: 16,
                            ),
                          ),
                        ),
                        title: Text(
                          t.fullName,
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 14),
                        ),
                        subtitle: Text(
                          'Emp: ${t.employeeId}  •  ${t.subjectSpecialization ?? "General"}',
                          style: const TextStyle(color: Color(0xFF6B7280), fontSize: 12),
                        ),
                        trailing: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: t.isActive ? const Color(0xFF10B981).withValues(alpha: 0.15) : const Color(0xFFEF4444).withValues(alpha: 0.15),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            t.isActive ? 'Active' : 'Inactive',
                            style: TextStyle(
                              color: t.isActive ? const Color(0xFF10B981) : const Color(0xFFEF4444),
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                );
              },
              loading: () => const Center(child: CircularProgressIndicator(color: Color(0xFF10B981))),
              error: (e, _) => Center(child: Text(e.toString(), style: const TextStyle(color: Color(0xFFEF4444)))),
            ),
          ),
        ],
      ),
    );
  }
}
