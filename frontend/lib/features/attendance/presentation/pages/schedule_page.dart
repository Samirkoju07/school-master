import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../engines/tenant/tenant_repository.dart';
import '../../../../engines/timetable/timetable_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class SchedulePage extends ConsumerWidget {
  const SchedulePage({super.key});

  static const _subjectColors = [
    Color(0xFF6366F1), Color(0xFF10B981), Color(0xFF8B5CF6),
    Color(0xFFF59E0B), Color(0xFFEC4899), Color(0xFF06B6D4),
  ];

  static const _allDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final todayDayIndex = DateTime.now().weekday - 1; // Mon=0
    final periodsAsync = ref.watch(periodsProvider);
    final tenantAsync = ref.watch(tenantConfigProvider);

    // Derive active day indices from tenant config, fallback to Mon-Sat
    final List<int> activeDayIndices = tenantAsync.maybeWhen(
      data: (t) => t.activeDayIndices.isNotEmpty ? t.activeDayIndices : [0, 1, 2, 3, 4, 5],
      orElse: () => [0, 1, 2, 3, 4, 5],
    );
    final List<String> activeDayLabels = activeDayIndices
        .map((i) => _allDayLabels[i.clamp(0, 6)])
        .toList();

    // Find the initial selected tab: today's index within activeDayIndices
    int initialTab = activeDayIndices.indexOf(todayDayIndex);
    if (initialTab < 0) initialTab = 0;

    return AppScaffold(
      title: 'My Schedule',
      child: Column(
        children: [
          // Day selector
          Container(
            margin: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            decoration: BoxDecoration(
              color: isDark ? const Color(0xFF111827) : const Color(0xFFF1F5F9),
              borderRadius: BorderRadius.circular(16),
            ),
            child: _DaySelector(
              initialTab: initialTab,
              dayLabels: activeDayLabels,
              dayIndices: activeDayIndices,
              todayDayIndex: todayDayIndex,
            ),
          ),
          const SizedBox(height: 8),

          Expanded(
            child: periodsAsync.when(
              data: (periods) {
                if (periods.isEmpty) {
                  return _EmptyState(
                    icon: Icons.calendar_today_rounded,
                    message: 'No periods configured.\nContact your administrator.',
                    isDark: isDark,
                  );
                }
                return _ScheduleList(periods: periods, isDark: isDark, subjectColors: _subjectColors);
              },
              loading: () => const Center(child: CircularProgressIndicator(color: Color(0xFF6366F1))),
              error: (e, _) => Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    const Icon(Icons.wifi_off_rounded, color: Color(0xFF6B7280), size: 48),
                    const SizedBox(height: 12),
                    Text('Could not load schedule', style: TextStyle(color: isDark ? Colors.white70 : Colors.black54)),
                    const SizedBox(height: 6),
                    Text(e.toString(), style: const TextStyle(color: Color(0xFF6B7280), fontSize: 12), textAlign: TextAlign.center),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DaySelector extends StatefulWidget {
  final int initialTab;
  final List<String> dayLabels;
  final List<int> dayIndices;
  final int todayDayIndex;

  const _DaySelector({
    required this.initialTab,
    required this.dayLabels,
    required this.dayIndices,
    required this.todayDayIndex,
  });

  @override
  State<_DaySelector> createState() => _DaySelectorState();
}

class _DaySelectorState extends State<_DaySelector> {
  late int _selectedTab;

  @override
  void initState() {
    super.initState();
    _selectedTab = widget.initialTab;
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
      children: List.generate(widget.dayLabels.length, (i) {
        final isSelected = _selectedTab == i;
        final isToday = widget.dayIndices[i] == widget.todayDayIndex;
        return GestureDetector(
          onTap: () => setState(() => _selectedTab = i),
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 200),
            width: 48,
            padding: const EdgeInsets.symmetric(vertical: 12),
            decoration: BoxDecoration(
              color: isSelected ? const Color(0xFF6366F1) : Colors.transparent,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Column(
              children: [
                Text(
                  widget.dayLabels[i],
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: isSelected ? Colors.white : (isToday ? const Color(0xFF6366F1) : const Color(0xFF6B7280)),
                  ),
                ),
                if (isToday && !isSelected) ...[
                  const SizedBox(height: 4),
                  const CircleAvatar(radius: 2.5, backgroundColor: Color(0xFF6366F1)),
                ],
              ],
            ),
          ),
        );
      }),
    );
  }
}

class _ScheduleList extends StatelessWidget {
  final List<TimetablePeriod> periods;
  final bool isDark;
  final List<Color> subjectColors;

  const _ScheduleList({required this.periods, required this.isDark, required this.subjectColors});

  @override
  Widget build(BuildContext context) {
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: periods.length,
      itemBuilder: (ctx, i) {
        final period = periods[i];
        final color = subjectColors[i % subjectColors.length];

        if (period.isBreak) {
          return Padding(
            padding: const EdgeInsets.symmetric(vertical: 6),
            child: Row(
              children: [
                SizedBox(
                  width: 52,
                  child: Column(
                    children: [
                      Text(period.startTime.substring(0, 5), style: TextStyle(fontSize: 11, color: isDark ? const Color(0xFF6B7280) : const Color(0xFF9CA3AF), fontWeight: FontWeight.w500)),
                      const SizedBox(height: 4),
                      Container(width: 1.5, height: 32, color: isDark ? const Color(0xFF374151) : const Color(0xFFE2E8F0)),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 16),
                    decoration: BoxDecoration(
                      color: (isDark ? const Color(0xFF1F2937) : const Color(0xFFF9FAFB)),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: isDark ? const Color(0xFF374151) : const Color(0xFFE2E8F0)),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.coffee_rounded, color: isDark ? const Color(0xFF4B5563) : const Color(0xFF9CA3AF), size: 16),
                        const SizedBox(width: 8),
                        Text(period.name, style: TextStyle(color: isDark ? const Color(0xFF6B7280) : const Color(0xFF9CA3AF), fontSize: 13, fontStyle: FontStyle.italic)),
                        const Spacer(),
                        Text('${period.startTime.substring(0, 5)} – ${period.endTime.substring(0, 5)}',
                            style: TextStyle(color: isDark ? const Color(0xFF4B5563) : const Color(0xFFBCC3CF), fontSize: 11)),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          );
        }

        return Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Timeline
              SizedBox(
                width: 52,
                child: Column(
                  children: [
                    Text(period.startTime.substring(0, 5), style: TextStyle(fontSize: 11, color: isDark ? const Color(0xFF9CA3AF) : const Color(0xFF6B7280), fontWeight: FontWeight.w600)),
                    const SizedBox(height: 4),
                    Container(
                      width: 2,
                      height: 80,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [color.withValues(alpha: 0.7), color.withValues(alpha: 0.1)],
                        ),
                      ),
                    ),
                    Text(period.endTime.substring(0, 5), style: TextStyle(fontSize: 10, color: isDark ? const Color(0xFF4B5563) : const Color(0xFFD1D5DB))),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              // Card
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: isDark ? const Color(0xFF111827) : Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: color.withValues(alpha: 0.3)),
                    boxShadow: [
                      BoxShadow(color: color.withValues(alpha: 0.08), blurRadius: 12, offset: const Offset(0, 4)),
                    ],
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 4,
                        height: 48,
                        decoration: BoxDecoration(
                          color: color,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(period.name, style: TextStyle(color: isDark ? Colors.white : AppColors.textPrimaryLight, fontSize: 15, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 4),
                            Text('Tap to take attendance', style: TextStyle(color: isDark ? const Color(0xFF6B7280) : const Color(0xFF94A3B8), fontSize: 12)),
                          ],
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(color: color.withValues(alpha: 0.12), shape: BoxShape.circle),
                        child: Icon(Icons.chevron_right_rounded, color: color, size: 18),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _EmptyState extends StatelessWidget {
  final IconData icon;
  final String message;
  final bool isDark;

  const _EmptyState({required this.icon, required this.message, required this.isDark});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, color: isDark ? const Color(0xFF374151) : const Color(0xFFCBD5E1), size: 64),
          const SizedBox(height: 16),
          Text(
            message,
            style: TextStyle(color: isDark ? const Color(0xFF6B7280) : const Color(0xFF94A3B8), fontSize: 14),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}
