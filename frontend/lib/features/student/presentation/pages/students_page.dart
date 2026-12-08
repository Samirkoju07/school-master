import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_staggered_animations/flutter_staggered_animations.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../shared/widgets/animated_hover_card.dart';
import '../../../../shared/widgets/app_scaffold.dart';
import 'student_detail_page.dart';
import 'add_student_page.dart';

class StudentsPage extends ConsumerStatefulWidget {
  const StudentsPage({super.key});

  @override
  ConsumerState<StudentsPage> createState() => _StudentsPageState();
}

class _StudentsPageState extends ConsumerState<StudentsPage> {
  String? _selectedClassId;
  String _search = '';

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final classesAsync = ref.watch(classesProvider);
    final studentsAsync = ref.watch(studentsProvider(_selectedClassId));
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final bgControl = isDark ? const Color(0xFF1F2937) : const Color(0xFFF1F5F9);
    final borderControl = isDark ? AppColors.borderDark : AppColors.borderLight;

    return AppScaffold(
      title: 'Students',
      actions: [
        Container(
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFF6366F1), Color(0xFF8B5CF6)],
            ),
            borderRadius: BorderRadius.circular(10),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF6366F1).withValues(alpha: 0.35),
                blurRadius: 10,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: () => Navigator.push(
                context,
                MaterialPageRoute(builder: (_) => const AddStudentPage()),
              ),
              borderRadius: BorderRadius.circular(10),
              child: const Padding(
                padding: EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.person_add_rounded, color: Colors.white, size: 16),
                    SizedBox(width: 6),
                    Text('Add Student', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 13)),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
      child: Column(
        children: [
          // ── Filter Bar ────────────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
            child: Row(
              children: [
                // Search Field
                Expanded(
                  child: Container(
                    height: 42,
                    decoration: BoxDecoration(
                      color: bgControl,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: borderControl),
                    ),
                    child: TextField(
                      onChanged: (v) => setState(() => _search = v),
                      style: TextStyle(color: textPrimary, fontSize: 13),
                      decoration: InputDecoration(
                        hintText: 'Search by name or admission no...',
                        hintStyle: TextStyle(color: textMuted, fontSize: 13),
                        prefixIcon: Icon(Icons.search_rounded, color: textMuted, size: 18),
                        border: InputBorder.none,
                        contentPadding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                // Class Filter
                classesAsync.when(
                  data: (classes) => Container(
                    height: 42,
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    decoration: BoxDecoration(
                      color: bgControl,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: borderControl),
                    ),
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<String?>(
                        value: _selectedClassId,
                        dropdownColor: isDark ? const Color(0xFF1F2937) : Colors.white,
                        style: TextStyle(color: textPrimary, fontSize: 13),
                        hint: Text('All Classes', style: TextStyle(color: textMuted, fontSize: 13)),
                        icon: Icon(Icons.keyboard_arrow_down_rounded, color: textMuted, size: 18),
                        items: [
                          DropdownMenuItem(
                            value: null,
                            child: Text('All Classes', style: TextStyle(color: textPrimary)),
                          ),
                          ...classes.map((c) => DropdownMenuItem(
                                value: c.id,
                                child: Text(c.name, style: TextStyle(color: textPrimary)),
                              )),
                        ],
                        onChanged: (v) => setState(() => _selectedClassId = v),
                      ),
                    ),
                  ),
                  loading: () => const SizedBox(
                    width: 120,
                    child: LinearProgressIndicator(color: Color(0xFF6366F1)),
                  ),
                  error: (_, __) => const SizedBox(),
                ),
              ],
            ),
          ),

          // ── Count Badge ───────────────────────────────────────────────────
          studentsAsync.maybeWhen(
            data: (students) {
              final count = students.where((s) {
                if (_search.isEmpty) return true;
                return s.fullName.toLowerCase().contains(_search.toLowerCase()) ||
                    s.admissionNumber.toLowerCase().contains(_search.toLowerCase());
              }).length;
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 4),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF6366F1).withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: const Color(0xFF6366F1).withValues(alpha: 0.3)),
                      ),
                      child: Text(
                        '$count student${count == 1 ? '' : 's'}',
                        style: const TextStyle(
                          color: Color(0xFF6366F1),
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              );
            },
            orElse: () => const SizedBox(),
          ),

          // ── Student List ──────────────────────────────────────────────────
          Expanded(
            child: studentsAsync.when(
              data: (students) {
                final filtered = students.where((s) {
                  if (_search.isEmpty) return true;
                  return s.fullName.toLowerCase().contains(_search.toLowerCase()) ||
                      s.admissionNumber.toLowerCase().contains(_search.toLowerCase());
                }).toList();

                if (filtered.isEmpty) {
                  return _EmptyState(isDark: isDark);
                }

                return AnimationLimiter(
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
                    itemCount: filtered.length,
                    itemBuilder: (ctx, i) => AnimationConfiguration.staggeredList(
                      position: i,
                      duration: const Duration(milliseconds: 350),
                      child: SlideAnimation(
                        verticalOffset: 18,
                        child: FadeInAnimation(
                          child: _StudentCard(
                            student: filtered[i],
                            isDark: isDark,
                            onTap: () => Navigator.push(
                              ctx,
                              MaterialPageRoute(
                                  builder: (_) => StudentDetailPage(student: filtered[i])),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
              loading: () => const Center(
                  child: CircularProgressIndicator(color: Color(0xFF6366F1))),
              error: (e, _) => Center(
                child: Text(e.toString(),
                    style: const TextStyle(color: Color(0xFFEF4444))),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StudentCard extends StatelessWidget {
  final Student student;
  final VoidCallback onTap;
  final bool isDark;
  const _StudentCard({required this.student, required this.onTap, required this.isDark});

  @override
  Widget build(BuildContext context) {
    final cardBg = isDark ? const Color(0xFF111827) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    // Generate a consistent avatar color from the name
    final colors = [
      const Color(0xFF6366F1), const Color(0xFF10B981),
      const Color(0xFF8B5CF6), const Color(0xFFF59E0B),
      const Color(0xFF0EA5E9), const Color(0xFFEF4444),
    ];
    final avatarColor = colors[student.firstName.codeUnitAt(0) % colors.length];

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: AnimatedHoverCard(
        backgroundColor: cardBg,
        borderColor: borderColor,
        hoverBorderColor: avatarColor,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              // Avatar
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [avatarColor, avatarColor.withValues(alpha: 0.7)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  shape: BoxShape.circle,
                ),
                alignment: Alignment.center,
                child: Text(
                  student.firstName.substring(0, 1).toUpperCase(),
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 18,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              // Info
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      student.fullName,
                      style: TextStyle(
                        color: textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 14,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      'Roll: ${student.rollNumber}  •  Adm: ${student.admissionNumber}',
                      style: TextStyle(color: textMuted, fontSize: 12),
                    ),
                  ],
                ),
              ),
              // Status badge
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: student.isActive
                      ? AppColors.success.withValues(alpha: 0.12)
                      : AppColors.error.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(
                    color: student.isActive
                        ? AppColors.success.withValues(alpha: 0.3)
                        : AppColors.error.withValues(alpha: 0.3),
                  ),
                ),
                child: Text(
                  student.isActive ? 'Active' : 'Inactive',
                  style: TextStyle(
                    color: student.isActive ? AppColors.success : AppColors.error,
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Icon(
                Icons.chevron_right_rounded,
                color: textMuted,
                size: 18,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _EmptyState extends StatelessWidget {
  final bool isDark;
  const _EmptyState({required this.isDark});

  @override
  Widget build(BuildContext context) {
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final iconColor = isDark ? const Color(0xFF374151) : const Color(0xFFCBD5E1);

    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: iconColor.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.people_outline_rounded, color: iconColor, size: 48),
          ),
          const SizedBox(height: 16),
          Text(
            'No students found',
            style: TextStyle(
              color: isDark ? Colors.white : AppColors.textPrimaryLight,
              fontSize: 16,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Try adjusting your search or class filter.',
            style: TextStyle(color: textMuted, fontSize: 13),
          ),
        ],
      ),
    );
  }
}
