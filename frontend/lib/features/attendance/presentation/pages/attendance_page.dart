import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_staggered_animations/flutter_staggered_animations.dart';
import 'package:intl/intl.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../engines/attendance/attendance_provider.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../engines/timetable/timetable_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class AttendancePage extends ConsumerStatefulWidget {
  const AttendancePage({super.key});

  @override
  ConsumerState<AttendancePage> createState() => _AttendancePageState();
}

class _AttendancePageState extends ConsumerState<AttendancePage> {
  String? _selectedClassId;
  DateTime _selectedDate = DateTime.now();
  String? _selectedSubject;

  @override
  void dispose() {
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final bgControl = isDark ? const Color(0xFF1F2937) : const Color(0xFFF1F5F9);
    final borderControl = isDark ? AppColors.borderDark : AppColors.borderLight;
    
    final classesAsync = ref.watch(classesProvider);
    final studentsAsync = ref.watch(studentsProvider(_selectedClassId));
    final subjectsAsync = ref.watch(subjectsProvider);
    final attendanceState = ref.watch(attendanceNotifierProvider);
    final textMuted =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return AppScaffold(
      title: 'Take Attendance',
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
            child: Column(
              children: [
                Row(
                  children: [
                    classesAsync.when(
                      data: (classes) => Expanded(
                        child: _DropdownBox(
                          value: _selectedClassId,
                          hint: 'Select Class',
                          isDark: isDark,
                          bgControl: bgControl,
                          borderControl: borderControl,
                          textPrimary: textPrimary,
                          textMuted: textMuted,
                          items: classes
                              .map((c) => DropdownMenuItem(
                                    value: c.id,
                                    child: Text(c.name,
                                        style: TextStyle(color: textPrimary)),
                                  ))
                              .toList(),
                          onChanged: (v) {
                            setState(() => _selectedClassId = v);
                            ref.read(attendanceNotifierProvider.notifier).reset();
                          },
                        ),
                      ),
                      loading: () => const Expanded(
                          child: LinearProgressIndicator(color: Color(0xFF6366F1))),
                      error: (_, __) => const Expanded(child: SizedBox()),
                    ),
                    const SizedBox(width: 10),
                    _DateBox(
                      date: _selectedDate,
                      isDark: isDark,
                      bgControl: bgControl,
                      borderControl: borderControl,
                      textPrimary: textPrimary,
                      textMuted: textMuted,
                      onPick: (d) => setState(() => _selectedDate = d),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                subjectsAsync.when(
                  data: (subjects) => _DropdownBox(
                    value: _selectedSubject,
                    hint: 'Select Subject',
                    isDark: isDark,
                    bgControl: bgControl,
                    borderControl: borderControl,
                    textPrimary: textPrimary,
                    textMuted: textMuted,
                    items: subjects
                        .map((s) => DropdownMenuItem(
                              value: s.name,
                              child: Text(s.name, style: TextStyle(color: textPrimary)),
                            ))
                        .toList(),
                    onChanged: (v) => setState(() => _selectedSubject = v),
                  ),
                  loading: () => Container(
                    height: 44,
                    decoration: BoxDecoration(
                      color: bgControl,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: borderControl),
                    ),
                    child: const Center(
                      child: SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      ),
                    ),
                  ),
                  error: (_, __) => const SizedBox(),
                ),
              ],
            ),
          ),

          // ── Bulk Actions ────────────────────────────────────────────────────
          if (_selectedClassId != null && !attendanceState.submitted)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
              child: Row(
                children: [
                  Text('Mark all:',
                      style: TextStyle(color: textMuted, fontSize: 12)),
                  const SizedBox(width: 10),
                  _BulkChip(
                    label: 'Present',
                    color: AppColors.success,
                    onTap: () {
                      final students = studentsAsync.valueOrNull ?? [];
                      ref
                          .read(attendanceNotifierProvider.notifier)
                          .markAll('present', students.map((s) => s.id).toList());
                    },
                  ),
                  const SizedBox(width: 8),
                  _BulkChip(
                    label: 'Absent',
                    color: AppColors.error,
                    onTap: () {
                      final students = studentsAsync.valueOrNull ?? [];
                      ref
                          .read(attendanceNotifierProvider.notifier)
                          .markAll('absent', students.map((s) => s.id).toList());
                    },
                  ),
                  const Spacer(),
                  if (!attendanceState.submitted)
                    ElevatedButton.icon(
                      onPressed: attendanceState.isSubmitting
                          ? null
                          : () async {
                              final ok = await ref
                                  .read(attendanceNotifierProvider.notifier)
                                  .submitAttendance(_selectedClassId!, _selectedDate, subject: _selectedSubject);
                              if (ok && context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Attendance submitted!'),
                                    backgroundColor: AppColors.success,
                                  ),
                                );
                              }
                            },
                      icon: attendanceState.isSubmitting
                          ? const SizedBox(
                              width: 14,
                              height: 14,
                              child: CircularProgressIndicator(
                                  color: Colors.white, strokeWidth: 2))
                          : const Icon(Icons.check_rounded, size: 16),
                      label: const Text('Submit'),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF6366F1),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 8),
                        textStyle: const TextStyle(
                            fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                    ),
                ],
              ),
            ),

          // ── Student List ────────────────────────────────────────────────────
          Expanded(
            child: _selectedClassId == null
                ? _SelectClassPrompt(isDark: isDark)
                : studentsAsync.when(
                    data: (students) {
                      if (students.isEmpty) {
                        return Center(
                          child: Text('No students in this class.',
                              style: TextStyle(color: textMuted)),
                        );
                      }
                      if (attendanceState.submitted) {
                        return _SubmittedSuccess(isDark: isDark);
                      }
                      return AnimationLimiter(
                        child: ListView.builder(
                          padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
                          itemCount: students.length,
                          itemBuilder: (ctx, i) {
                            final s = students[i];
                            final status =
                                attendanceState.studentStatuses[s.id] ?? 'present';
                            return AnimationConfiguration.staggeredList(
                              position: i,
                              duration: const Duration(milliseconds: 320),
                              child: SlideAnimation(
                                verticalOffset: 14,
                                child: FadeInAnimation(
                                  child: _AttendanceRow(
                                    student: s,
                                    status: status,
                                    isDark: isDark,
                                    onSetStatus: (st) => ref
                                        .read(attendanceNotifierProvider.notifier)
                                        .setStatus(s.id, st),
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      );
                    },
                    loading: () => const Center(
                        child: CircularProgressIndicator(
                            color: Color(0xFF6366F1))),
                    error: (e, _) => Center(
                        child: Text(e.toString(),
                            style: const TextStyle(
                                color: Color(0xFFEF4444)))),
                  ),
          ),
        ],
      ),
    );
  }
}

// ── Shared Widgets ─────────────────────────────────────────────────────────────

class _DropdownBox extends StatelessWidget {
  final String? value;
  final String hint;
  final bool isDark;
  final Color bgControl;
  final Color borderControl;
  final Color textPrimary;
  final Color textMuted;
  final List<DropdownMenuItem<String>> items;
  final void Function(String?) onChanged;

  const _DropdownBox({
    required this.value,
    required this.hint,
    required this.isDark,
    required this.bgControl,
    required this.borderControl,
    required this.textPrimary,
    required this.textMuted,
    required this.items,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 44,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: bgControl,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderControl),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String?>(
          value: value,
          dropdownColor: isDark ? const Color(0xFF1F2937) : Colors.white,
          style: TextStyle(color: textPrimary, fontSize: 14),
          hint: Text(hint, style: TextStyle(color: textMuted, fontSize: 14)),
          isExpanded: true,
          icon: Icon(Icons.keyboard_arrow_down_rounded,
              color: textMuted, size: 18),
          items: items,
          onChanged: onChanged,
        ),
      ),
    );
  }
}

class _DateBox extends StatelessWidget {
  final DateTime date;
  final bool isDark;
  final Color bgControl;
  final Color borderControl;
  final Color textPrimary;
  final Color textMuted;
  final void Function(DateTime) onPick;

  const _DateBox({
    required this.date,
    required this.isDark,
    required this.bgControl,
    required this.borderControl,
    required this.textPrimary,
    required this.textMuted,
    required this.onPick,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () async {
        final picked = await showDatePicker(
          context: context,
          initialDate: date,
          firstDate: DateTime(2000),
          lastDate: DateTime(2100),
          builder: (ctx, child) => Theme(
            data: Theme.of(ctx).copyWith(
              colorScheme: ColorScheme.dark(
                primary: const Color(0xFF6366F1),
                onPrimary: Colors.white,
                surface: isDark ? const Color(0xFF1F2937) : Colors.white,
                onSurface: textPrimary,
              ),
            ),
            child: child!,
          ),
        );
        if (picked != null) onPick(picked);
      },
      child: Container(
        height: 44,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          color: bgControl,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: borderControl),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.calendar_today_rounded, color: textMuted, size: 16),
            const SizedBox(width: 8),
            Text(DateFormat('MMM d, yyyy').format(date),
                style: TextStyle(color: textPrimary, fontSize: 13)),
          ],
        ),
      ),
    );
  }
}

class _AttendanceRow extends StatelessWidget {
  final Student student;
  final String status;
  final bool isDark;
  final void Function(String) onSetStatus;

  const _AttendanceRow({
    required this.student,
    required this.status,
    required this.isDark,
    required this.onSetStatus,
  });

  @override
  Widget build(BuildContext context) {
    final cardBg = isDark ? const Color(0xFF111827) : Colors.white;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    final borderColor = status == 'present'
        ? AppColors.success.withValues(alpha: 0.35)
        : status == 'absent'
            ? AppColors.error.withValues(alpha: 0.35)
            : AppColors.warning.withValues(alpha: 0.35);

    return AnimatedContainer(
      duration: const Duration(milliseconds: 220),
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor, width: 1.5),
      ),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: const Color(0xFF6366F1).withValues(alpha: 0.14),
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: Text(
              student.firstName.substring(0, 1).toUpperCase(),
              style: const TextStyle(
                  color: Color(0xFF6366F1),
                  fontWeight: FontWeight.w700,
                  fontSize: 15),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(student.fullName,
                    style: TextStyle(
                        color: textPrimary,
                        fontWeight: FontWeight.w600,
                        fontSize: 13)),
                Text('Roll: ${student.rollNumber}',
                    style: TextStyle(color: textMuted, fontSize: 11)),
              ],
            ),
          ),
          _StatusBtn('P', AppColors.success, status == 'present',
              () => onSetStatus('present')),
          const SizedBox(width: 5),
          _StatusBtn('A', AppColors.error, status == 'absent',
              () => onSetStatus('absent')),
          const SizedBox(width: 5),
          _StatusBtn('L', AppColors.warning, status == 'late',
              () => onSetStatus('late')),
        ],
      ),
    );
  }
}

class _StatusBtn extends StatelessWidget {
  final String label;
  final Color color;
  final bool isSelected;
  final VoidCallback onTap;
  const _StatusBtn(this.label, this.color, this.isSelected, this.onTap);

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        width: 36,
        height: 36,
        decoration: BoxDecoration(
          color: isSelected ? color : color.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(9),
          border: Border.all(
              color: isSelected ? color : color.withValues(alpha: 0.25)),
          boxShadow: isSelected
              ? [
                  BoxShadow(
                      color: color.withValues(alpha: 0.3),
                      blurRadius: 6,
                      offset: const Offset(0, 3))
                ]
              : [],
        ),
        alignment: Alignment.center,
        child: Text(label,
            style: TextStyle(
                color: isSelected ? Colors.white : color,
                fontWeight: FontWeight.w800,
                fontSize: 12)),
      ),
    );
  }
}

class _BulkChip extends StatelessWidget {
  final String label;
  final Color color;
  final VoidCallback onTap;
  const _BulkChip(
      {required this.label, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: color.withValues(alpha: 0.35)),
        ),
        child: Text(label,
            style: TextStyle(
                color: color, fontSize: 12, fontWeight: FontWeight.w600)),
      ),
    );
  }
}

class _SelectClassPrompt extends StatelessWidget {
  final bool isDark;
  const _SelectClassPrompt({required this.isDark});

  @override
  Widget build(BuildContext context) {
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF1F2937) : const Color(0xFFF1F5F9),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.class_outlined,
                color: isDark
                    ? const Color(0xFF374151)
                    : const Color(0xFFCBD5E1),
                size: 48),
          ),
          const SizedBox(height: 16),
          Text('Select a class to begin',
              style: TextStyle(
                  color: textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w600)),
          const SizedBox(height: 6),
          Text('Choose a class from the dropdown above.',
              style: TextStyle(color: textMuted, fontSize: 13)),
        ],
      ),
    );
  }
}

class _SubmittedSuccess extends StatelessWidget {
  final bool isDark;
  const _SubmittedSuccess({required this.isDark});

  @override
  Widget build(BuildContext context) {
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(24),
            decoration: BoxDecoration(
              color: AppColors.success.withValues(alpha: 0.12),
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.check_circle_rounded,
                color: AppColors.success, size: 56),
          ),
          const SizedBox(height: 20),
          Text('Attendance Submitted!',
              style: TextStyle(
                  color: textPrimary,
                  fontSize: 20,
                  fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Text("Today's attendance has been recorded.",
              style: TextStyle(color: textMuted, fontSize: 14)),
        ],
      ),
    );
  }
}
