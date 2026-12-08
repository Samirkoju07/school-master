import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../engines/attendance/attendance_provider.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../engines/timetable/timetable_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class MonthlyAttendanceReportPage extends ConsumerStatefulWidget {
  const MonthlyAttendanceReportPage({super.key});

  @override
  ConsumerState<MonthlyAttendanceReportPage> createState() =>
      _MonthlyAttendanceReportPageState();
}

class _MonthlyAttendanceReportPageState
    extends ConsumerState<MonthlyAttendanceReportPage> {
  String? _registerClassId;
  DateTime _registerMonth = DateTime(DateTime.now().year, DateTime.now().month);
  String? _selectedSubject;

  @override
  void dispose() {
    super.dispose();
  }

  String get _monthKey =>
      '${_registerMonth.year}-${_registerMonth.month.toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgControl = isDark ? const Color(0xFF1F2937) : const Color(0xFFF1F5F9);
    final borderControl = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    final classesAsync = ref.watch(classesProvider);
    final subjectsAsync = ref.watch(subjectsProvider);
    final canLoad = _registerClassId != null;
    final studentsAsync = ref.watch(studentsProvider(_registerClassId));
    final registerAsync = canLoad
        ? ref.watch(monthlyRegisterProvider(
            {'class_id': _registerClassId!, 'month': _monthKey, 'subject': _selectedSubject ?? ''}))
        : null;

    return AppScaffold(
      title: 'Monthly Attendance Report',
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
            child: Column(
              children: [
                Row(
                  children: [
                    classesAsync.when(
                      data: (classes) => Expanded(
                        child: _DropdownBox(
                          value: _registerClassId,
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
                          onChanged: (v) => setState(() => _registerClassId = v),
                        ),
                      ),
                      loading: () => const Expanded(
                          child: LinearProgressIndicator(color: Color(0xFF6366F1))),
                      error: (_, __) => const Expanded(child: SizedBox()),
                    ),
                    const SizedBox(width: 10),
                    _MonthNavigator(
                      month: _registerMonth,
                      isDark: isDark,
                      bgControl: bgControl,
                      borderControl: borderControl,
                      textPrimary: textPrimary,
                      onChanged: (m) => setState(() => _registerMonth = m),
                    ),
                  ],
                ),
                if (canLoad) ...[
                  const SizedBox(height: 10),
                  subjectsAsync.when(
                    data: (subjects) => _DropdownBox(
                      value: _selectedSubject,
                      hint: 'All Subjects (Optional filter)',
                      isDark: isDark,
                      bgControl: bgControl,
                      borderControl: borderControl,
                      textPrimary: textPrimary,
                      textMuted: textMuted,
                      items: [
                        DropdownMenuItem(
                          value: null,
                          child: Text('All Subjects', style: TextStyle(color: textPrimary)),
                        ),
                        ...subjects.map((s) => DropdownMenuItem(
                              value: s.name,
                              child: Text(s.name, style: TextStyle(color: textPrimary)),
                            ))
                      ],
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
              ],
            ),
          ),

          // ── Summary Chips ────────────────────────────────────────────────────
          if (canLoad && registerAsync != null)
            registerAsync.when(
              data: (reg) =>
                  _SummaryChips(register: reg, isDark: isDark, textMuted: textMuted),
              loading: () => const SizedBox(),
              error: (_, __) => const SizedBox(),
            ),

          // ── Register Table ───────────────────────────────────────────────────
          Expanded(
            child: !canLoad
                ? _SelectClassPrompt(isDark: isDark)
                : studentsAsync.when(
                    data: (students) => registerAsync!.when(
                      data: (register) => _RegisterTable(
                        students: students,
                        register: register,
                        month: _registerMonth,
                        isDark: isDark,
                      ),
                      loading: () => const Center(
                          child: CircularProgressIndicator(
                              color: Color(0xFF6366F1))),
                      error: (e, _) => Center(
                          child: Text('Error: $e',
                              style:
                                  const TextStyle(color: Color(0xFFEF4444)))),
                    ),
                    loading: () => const Center(
                        child: CircularProgressIndicator(
                            color: Color(0xFF6366F1))),
                    error: (e, _) => Center(
                        child: Text(e.toString(),
                            style: const TextStyle(color: Color(0xFFEF4444)))),
                  ),
          ),
        ],
      ),
    );
  }
}

// ── Shared Widgets (Copied for isolation) ────────────────────────────────────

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

class _MonthNavigator extends StatelessWidget {
  final DateTime month;
  final bool isDark;
  final Color bgControl;
  final Color borderControl;
  final Color textPrimary;
  final void Function(DateTime) onChanged;

  const _MonthNavigator({
    required this.month,
    required this.isDark,
    required this.bgControl,
    required this.borderControl,
    required this.textPrimary,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 44,
      decoration: BoxDecoration(
        color: bgControl,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderControl),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton(
            icon: const Icon(Icons.chevron_left_rounded, size: 20),
            color: textPrimary,
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 32),
            onPressed: () => onChanged(DateTime(month.year, month.month - 1)),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Text(
              DateFormat('MMM yyyy').format(month),
              style: TextStyle(
                  color: textPrimary,
                  fontWeight: FontWeight.w600,
                  fontSize: 13),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.chevron_right_rounded, size: 20),
            color: textPrimary,
            padding: EdgeInsets.zero,
            constraints: const BoxConstraints(minWidth: 32),
            onPressed: () => onChanged(DateTime(month.year, month.month + 1)),
          ),
        ],
      ),
    );
  }
}

class _SummaryChips extends StatelessWidget {
  final MonthlyRegister register;
  final bool isDark;
  final Color textMuted;

  const _SummaryChips(
      {required this.register, required this.isDark, required this.textMuted});

  @override
  Widget build(BuildContext context) {
    int totalPresent = 0, totalAbsent = 0, totalLate = 0, totalRecords = 0;
    for (final dayMap in register.matrix.values) {
      for (final status in dayMap.values) {
        totalRecords++;
        if (status == 'present') totalPresent++;
        if (status == 'absent') totalAbsent++;
        if (status == 'late') totalLate++;
      }
    }
    if (totalRecords == 0) return const SizedBox();
    final pct =
        ((totalPresent + totalLate) / totalRecords * 100).toStringAsFixed(1);

    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
      child: Wrap(
        spacing: 8,
        children: [
          _Chip('${register.daysWithData.length} Days', const Color(0xFF6366F1)),
          _Chip('$totalPresent Present', const Color(0xFF10B981)),
          _Chip('$totalAbsent Absent', const Color(0xFFEF4444)),
          _Chip('$totalLate Late', const Color(0xFFF59E0B)),
          _Chip('$pct% Avg', const Color(0xFF8B5CF6)),
        ],
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  final String label;
  final Color color;
  const _Chip(this.label, this.color);

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: color.withValues(alpha: 0.3)),
        ),
        child: Text(label,
            style: TextStyle(
                color: color, fontSize: 11, fontWeight: FontWeight.w600)),
      );
}

class _LegendChip extends StatelessWidget {
  final String label;
  final Color color;
  final String tooltip;
  const _LegendChip(this.label, this.color, this.tooltip);

  @override
  Widget build(BuildContext context) => Tooltip(
        message: tooltip,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 20,
              height: 20,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(4),
                border: Border.all(color: color.withValues(alpha: 0.4)),
              ),
              child: Text(label,
                  style: TextStyle(
                      color: color, fontSize: 10, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 3),
            Text(tooltip,
                style: const TextStyle(fontSize: 10, color: Color(0xFF6B7280))),
          ],
        ),
      );
}

// ── Register Table (Horizontal Scroll) ────────────────────────────────────────

class _RegisterTable extends StatelessWidget {
  final List<Student> students;
  final MonthlyRegister register;
  final DateTime month;
  final bool isDark;

  const _RegisterTable({
    required this.students,
    required this.register,
    required this.month,
    required this.isDark,
  });

  static const double _nameW = 160.0;
  static const double _cellW = 36.0;
  static const double _cellH = 36.0;
  static const double _rowH = 44.0;
  static const double _headerH = 48.0;

  Color _statusColor(String? status) {
    switch (status) {
      case 'present':
        return const Color(0xFF10B981);
      case 'absent':
        return const Color(0xFFEF4444);
      case 'late':
        return const Color(0xFFF59E0B);
      case 'excused':
        return const Color(0xFF6366F1);
      default:
        return Colors.transparent;
    }
  }

  String _statusLabel(String? status) {
    switch (status) {
      case 'present':
        return 'P';
      case 'absent':
        return 'A';
      case 'late':
        return 'L';
      case 'excused':
        return 'E';
      default:
        return '–';
    }
  }

  int _daysInMonth() => DateTime(month.year, month.month + 1, 0).day;

  @override
  Widget build(BuildContext context) {
    final cardBg = isDark ? const Color(0xFF0D1117) : const Color(0xFFF8FAFC);
    final headerBg = isDark ? const Color(0xFF1E293B) : Colors.white;
    final borderColor =
        isDark ? const Color(0xFF334155) : const Color(0xFFE2E8F0);
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted =
        isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    final totalDays = _daysInMonth();
    final days = List.generate(totalDays, (i) => i + 1);

    if (students.isEmpty) {
      return Center(
        child: Text('No students in this class.',
            style: TextStyle(color: textMuted)),
      );
    }

    return Container(
      color: cardBg,
      child: Column(
        children: [
          // ── Legend ─────────────────────────────────────────────────────────
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
            child: Row(
              children: [
                const _LegendChip('P', Color(0xFF10B981), 'Present'),
                const SizedBox(width: 10),
                const _LegendChip('A', Color(0xFFEF4444), 'Absent'),
                const SizedBox(width: 10),
                const _LegendChip('L', Color(0xFFF59E0B), 'Late'),
                const SizedBox(width: 10),
                const _LegendChip('E', Color(0xFF6366F1), 'Excused'),
                const SizedBox(width: 10),
                _LegendChip('–', borderColor, 'No session'),
              ],
            ),
          ),
          const SizedBox(height: 6),

          // ── Scrollable Table ────────────────────────────────────────────────
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.vertical,
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Header row
                    Container(
                      height: _headerH,
                      color: headerBg,
                      child: Row(
                        children: [
                          Container(
                            width: _nameW,
                            height: _headerH,
                            alignment: Alignment.centerLeft,
                            padding: const EdgeInsets.only(left: 16),
                            decoration: BoxDecoration(
                              border: Border(
                                right: BorderSide(color: borderColor),
                                bottom: BorderSide(color: borderColor),
                              ),
                            ),
                            child: Text('Student',
                                style: TextStyle(
                                    color: textPrimary,
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13)),
                          ),
                          ...days.map((day) {
                            final hasSession =
                                register.daysWithData.contains(day);
                            return Container(
                              width: _cellW,
                              height: _headerH,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: hasSession
                                    ? const Color(0xFF6366F1)
                                        .withValues(alpha: 0.08)
                                    : null,
                                border: Border(
                                  right: BorderSide(
                                      color: borderColor, width: 0.5),
                                  bottom: BorderSide(color: borderColor),
                                ),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    '$day',
                                    style: TextStyle(
                                      color: hasSession
                                          ? const Color(0xFF6366F1)
                                          : textMuted,
                                      fontWeight: hasSession
                                          ? FontWeight.w700
                                          : FontWeight.w400,
                                      fontSize: 12,
                                    ),
                                  ),
                                  Text(
                                    _dayName(day),
                                    style: TextStyle(
                                        color: textMuted, fontSize: 8),
                                  ),
                                ],
                              ),
                            );
                          }),
                          ..._summaryHeaders(textPrimary, borderColor),
                        ],
                      ),
                    ),

                    // Data rows
                    ...students.asMap().entries.map((entry) {
                      final idx = entry.key;
                      final s = entry.value;
                      final rowData = register.matrix[s.id] ?? {};
                      final isEven = idx.isEven;

                      int presentCount = 0, absentCount = 0, lateCount = 0;
                      for (final day in register.daysWithData) {
                        final st = rowData[day];
                        if (st == 'present') presentCount++;
                        if (st == 'absent') absentCount++;
                        if (st == 'late') lateCount++;
                      }
                      final total = register.daysWithData.length;
                      final pct = total > 0
                          ? ((presentCount + lateCount) / total * 100)
                              .toStringAsFixed(0)
                          : '–';

                      return Container(
                        height: _rowH,
                        color: isEven
                            ? (isDark
                                ? const Color(0xFF111827)
                                : Colors.white)
                            : (isDark
                                ? const Color(0xFF0D1117)
                                : const Color(0xFFF8FAFC)),
                        child: Row(
                          children: [
                            Container(
                              width: _nameW,
                              height: _rowH,
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 12),
                              decoration: BoxDecoration(
                                border: Border(
                                  right: BorderSide(color: borderColor),
                                  bottom: BorderSide(
                                      color: borderColor, width: 0.5),
                                ),
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    s.fullName,
                                    style: TextStyle(
                                        color: textPrimary,
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  Text(
                                    'Roll: ${s.rollNumber}',
                                    style: TextStyle(
                                        color: textMuted, fontSize: 10),
                                  ),
                                ],
                              ),
                            ),
                            ...days.map((day) {
                              final status = rowData[day];
                              final hasSession =
                                  register.daysWithData.contains(day);
                              final color = _statusColor(status);
                              return Container(
                                width: _cellW,
                                height: _rowH,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  border: Border(
                                    right: BorderSide(
                                        color: borderColor, width: 0.5),
                                    bottom: BorderSide(
                                        color: borderColor, width: 0.5),
                                  ),
                                ),
                                child: hasSession
                                    ? Container(
                                        width: _cellH - 6,
                                        height: _cellH - 6,
                                        alignment: Alignment.center,
                                        decoration: BoxDecoration(
                                          color: status != null
                                              ? color.withValues(alpha: 0.15)
                                              : Colors.transparent,
                                          borderRadius: BorderRadius.circular(6),
                                          border: Border.all(
                                            color: status != null
                                                ? color.withValues(alpha: 0.5)
                                                : borderColor,
                                            width: 1,
                                          ),
                                        ),
                                        child: Text(
                                          _statusLabel(status),
                                          style: TextStyle(
                                            color: status != null
                                                ? color
                                                : textMuted,
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      )
                                    : Text('',
                                        style: TextStyle(color: textMuted)),
                              );
                            }),
                            _summaryCell('$presentCount', const Color(0xFF10B981),
                                borderColor, textPrimary),
                            _summaryCell('$absentCount', const Color(0xFFEF4444),
                                borderColor, textPrimary),
                            _summaryCell('$lateCount', const Color(0xFFF59E0B),
                                borderColor, textPrimary),
                            _summaryCell('$pct%', const Color(0xFF6366F1),
                                borderColor, textPrimary),
                          ],
                        ),
                      );
                    }),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _dayName(int day) {
    final date = DateTime(month.year, month.month, day);
    return ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'][date.weekday - 1];
  }

  List<Widget> _summaryHeaders(Color textPrimary, Color borderColor) {
    return ['P', 'A', 'L', '%'].map((label) {
      return Container(
        width: 44,
        height: _headerH,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          border: Border(
            left: BorderSide(color: borderColor),
            bottom: BorderSide(color: borderColor),
          ),
        ),
        child: Text(label,
            style: TextStyle(
                color: textPrimary, fontWeight: FontWeight.w700, fontSize: 12)),
      );
    }).toList();
  }
}

Widget _summaryCell(
    String text, Color color, Color borderColor, Color textColor) {
  return Container(
    width: 44,
    alignment: Alignment.center,
    decoration: BoxDecoration(
      border: Border(
        left: BorderSide(color: borderColor),
        bottom: BorderSide(color: borderColor, width: 0.5),
      ),
    ),
    child: Text(
      text,
      style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
    ),
  );
}
