import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../../../../core/router/app_router.dart';
import '../../../../engines/assignment/assignment_repository.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class AssignmentsPage extends ConsumerStatefulWidget {
  const AssignmentsPage({super.key});

  @override
  ConsumerState<AssignmentsPage> createState() => _AssignmentsPageState();
}

class _AssignmentsPageState extends ConsumerState<AssignmentsPage> {
  String? _selectedClassId;

  @override
  Widget build(BuildContext context) {
    final classesAsync = ref.watch(classesProvider);
    final assignmentsAsync = ref.watch(assignmentsProvider(_selectedClassId));

    return AppScaffold(
      title: 'Assignments',
      actions: [
        IconButton(
          icon: const Icon(Icons.add_task_rounded, color: Color(0xFF6366F1)),
          onPressed: () => context.push(AppRoutes.createAssignment),
          tooltip: 'New Assignment',
        ),
      ],
      child: Column(
        children: [
          // ── Filter Bar ────────────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                classesAsync.when(
                  data: (classes) => Expanded(
                    child: Container(
                      height: 44,
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1F2937),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFF374151)),
                      ),
                      child: DropdownButtonHideUnderline(
                        child: DropdownButton<String?>(
                          value: _selectedClassId,
                          dropdownColor: const Color(0xFF1F2937),
                          style: const TextStyle(color: Colors.white, fontSize: 14),
                          hint: const Text('Select Class', style: TextStyle(color: Color(0xFF6B7280), fontSize: 14)),
                          isExpanded: true,
                          items: classes.map((c) => DropdownMenuItem(
                            value: c.id,
                            child: Text(c.name),
                          )).toList(),
                          onChanged: (v) {
                            setState(() => _selectedClassId = v);
                          },
                        ),
                      ),
                    ),
                  ),
                  loading: () => const Expanded(child: SizedBox(height: 44, child: Center(child: LinearProgressIndicator()))),
                  error: (_, __) => const Expanded(child: SizedBox(height: 44, child: Text('Error loading classes'))),
                ),
              ],
            ),
          ),

          // ── Assignments List ──────────────────────────────────────────────────
          Expanded(
            child: _selectedClassId == null
                ? const Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.assignment_rounded, color: Color(0xFF374151), size: 56),
                        SizedBox(height: 12),
                        Text('Select a class to view assignments', style: TextStyle(color: Color(0xFF6B7280), fontSize: 14)),
                      ],
                    ),
                  )
                : assignmentsAsync.when(
                    data: (assignments) {
                      if (assignments.isEmpty) {
                        return const Center(
                          child: Text('No assignments posted for this class.', style: TextStyle(color: Color(0xFF6B7280)))
                        );
                      }

                      return ListView.builder(
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        itemCount: assignments.length,
                        itemBuilder: (ctx, i) {
                          final a = assignments[i];
                          final isOverdue = DateTime.now().isAfter(a.dueDate);
                          
                          return GestureDetector(
                            onTap: () => context.push(AppRoutes.assignmentDetail, extra: a),
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 12),
                              decoration: BoxDecoration(
                              color: const Color(0xFF111827),
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                color: isOverdue ? const Color(0xFFEF4444).withValues(alpha: 0.3) : const Color(0xFF1F2937),
                              ),
                            ),
                            child: Padding(
                              padding: const EdgeInsets.all(16),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.all(10),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF6366F1).withValues(alpha: 0.15),
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: const Icon(Icons.assignment_turned_in_rounded, color: Color(0xFF6366F1), size: 20),
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(a.title, style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w700)),
                                            const SizedBox(height: 4),
                                            Text(
                                              a.description ?? 'No description provided.',
                                              style: const TextStyle(color: Color(0xFF9CA3AF), fontSize: 13),
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 16),
                                  const Divider(color: Color(0xFF1F2937), height: 1),
                                  const SizedBox(height: 12),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Row(
                                        children: [
                                          Icon(Icons.calendar_today_rounded, size: 14, color: isOverdue ? const Color(0xFFEF4444) : const Color(0xFF6B7280)),
                                          const SizedBox(width: 6),
                                          Text(
                                            'Due: ${DateFormat('MMM d, yyyy').format(a.dueDate)}',
                                            style: TextStyle(
                                              color: isOverdue ? const Color(0xFFEF4444) : const Color(0xFF9CA3AF),
                                              fontSize: 12,
                                              fontWeight: isOverdue ? FontWeight.w600 : FontWeight.normal,
                                            ),
                                          ),
                                        ],
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF10B981).withValues(alpha: 0.15),
                                          borderRadius: BorderRadius.circular(6),
                                        ),
                                        child: Text(
                                          '${a.maxScore.toInt()} Points',
                                          style: const TextStyle(color: Color(0xFF10B981), fontSize: 12, fontWeight: FontWeight.w600),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ),
                        );
                      },
                      );
                    },
                    loading: () => const Center(child: CircularProgressIndicator(color: Color(0xFF6366F1))),
                    error: (e, _) => Center(child: Text(e.toString(), style: const TextStyle(color: Color(0xFFEF4444)))),
                  ),
          ),
        ],
      ),
    );
  }
}
