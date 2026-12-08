import 'package:flutter/material.dart';
import '../../../../engines/dashboard/dashboard_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_staggered_animations/flutter_staggered_animations.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../engines/auth/auth_provider.dart';
import '../../../../shared/widgets/animated_hover_card.dart';
import '../../../../shared/widgets/app_scaffold.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/app_router.dart';

class DashboardPage extends ConsumerWidget {
  const DashboardPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final authState = ref.watch(authProvider);
    final user = authState.user;
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final primaryColor = Theme.of(context).colorScheme.primary;

    return AppScaffold(
      title: 'Dashboard',
      child: AnimationLimiter(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: AnimationConfiguration.toStaggeredList(
              duration: const Duration(milliseconds: 420),
              childAnimationBuilder: (widget) => SlideAnimation(
                verticalOffset: 24,
                child: FadeInAnimation(child: widget),
              ),
              children: [
                // ── Welcome Header ──────────────────────────────────────────
                _WelcomeHeader(firstName: user?.firstName, isDark: isDark),
                const SizedBox(height: 28),

                // ── Stat Cards ──────────────────────────────────────────────
                if (user?.role == 'teacher' || user?.role == 'admin') ...[
                  _SectionLabel(label: 'Overview', isDark: isDark),
                  const SizedBox(height: 14),
                  ref.watch(dashboardStatsProvider).when(
                    data: (stats) => GridView.count(
                      crossAxisCount: 2,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                      childAspectRatio: 1.15,
                      children: [
                        _StatCard(
                          icon: Icons.people_alt_rounded,
                          label: 'Total Students',
                          value: stats.totalStudents.toString(),
                          trend: 'Active',
                          trendUp: true,
                          color: primaryColor,
                        ),
                        _StatCard(
                          icon: Icons.person_rounded,
                          label: 'Teachers',
                          value: stats.totalTeachers.toString(),
                          trend: 'Active',
                          trendUp: true,
                          color: const Color(0xFF10B981),
                        ),
                        _StatCard(
                          icon: Icons.class_rounded,
                          label: 'Active Classes',
                          value: stats.totalClasses.toString(),
                          trend: 'Configured',
                          trendUp: null,
                          color: const Color(0xFF8B5CF6),
                        ),
                        _StatCard(
                          icon: Icons.bar_chart_rounded,
                          label: 'Avg. Attendance',
                          value: '${stats.avgAttendance}%',
                          trend: 'Current',
                          trendUp: null,
                          color: const Color(0xFFF59E0B),
                        ),
                      ],
                    ),
                    loading: () => Center(child: Padding(padding: const EdgeInsets.all(20), child: CircularProgressIndicator(color: primaryColor))),
                    error: (err, stack) => Center(child: Padding(padding: const EdgeInsets.all(20), child: Text('Failed to load stats: $err', style: const TextStyle(color: Colors.red)))),
                  ),
                  const SizedBox(height: 28),
                ],

                // ── Quick Actions ───────────────────────────────────────────
                _SectionLabel(label: 'Quick Actions', isDark: isDark),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 12,
                  runSpacing: 12,
                  children: [
                    _QuickAction(
                      icon: Icons.announcement_rounded,
                      label: 'Noticeboard',
                      color: const Color(0xFFEF4444),
                      onTap: () => context.push(AppRoutes.noticeboard),
                    ),
                    if (user?.role == 'teacher' || user?.role == 'admin') ...[
                      _QuickAction(icon: Icons.class_rounded, label: 'My Classes', color: primaryColor, onTap: () => context.push(AppRoutes.teacherClasses)),
                      _QuickAction(icon: Icons.how_to_reg_rounded, label: 'Take Attendance', color: const Color(0xFF10B981), onTap: () => context.push(AppRoutes.teacherTakeAttendance)),
                      _QuickAction(icon: Icons.assignment_rounded, label: 'Assignments', color: const Color(0xFF8B5CF6), onTap: () => context.push(AppRoutes.assignments)),
                      _QuickAction(icon: Icons.grade_rounded, label: 'Exam Results', color: const Color(0xFFF59E0B), onTap: () => context.push(AppRoutes.teacherExamResults)),
                      _QuickAction(icon: Icons.badge_rounded, label: 'ID Card', color: const Color(0xFF3B82F6), onTap: () => context.push(AppRoutes.idCard)),
                    ] else ...[
                      _QuickAction(icon: Icons.bar_chart_rounded, label: 'My Results', color: primaryColor, onTap: () => context.push(AppRoutes.studentResults)),
                      _QuickAction(icon: Icons.assignment_ind_rounded, label: 'My Assignments', color: const Color(0xFF8B5CF6), onTap: () => context.push(AppRoutes.studentAssignments)),
                      _QuickAction(icon: Icons.fact_check_rounded, label: 'My Attendance', color: const Color(0xFF10B981), onTap: () => context.push(AppRoutes.studentAttendance)),
                      _QuickAction(icon: Icons.payment_rounded, label: 'My Fees', color: const Color(0xFFF59E0B), onTap: () => context.push(AppRoutes.studentFees)),
                      _QuickAction(icon: Icons.badge_rounded, label: 'ID Card', color: const Color(0xFF3B82F6), onTap: () => context.push(AppRoutes.idCard)),
                    ],
                  ],
                ),
                const SizedBox(height: 28),

                // ── Recent Activity ─────────────────────────────────────────
                _SectionLabel(label: 'Recent Activity', isDark: isDark),
                const SizedBox(height: 14),
                _ActivityFeed(isDark: isDark),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _WelcomeHeader extends StatelessWidget {
  final String? firstName;
  final bool isDark;
  const _WelcomeHeader({this.firstName, required this.isDark});

  @override
  Widget build(BuildContext context) {
    final primaryColor = Theme.of(context).colorScheme.primary;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Welcome back, ${firstName ?? 'User'} 👋',
                style: TextStyle(
                  color: isDark ? Colors.white : AppColors.textPrimaryLight,
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.5,
                ),
                overflow: TextOverflow.ellipsis,
                maxLines: 2,
              ),
              const SizedBox(height: 6),
              Text(
                "Here's what's happening today.",
                style: TextStyle(
                  color: isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight,
                  fontSize: 13,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: 8),
        // Today badge
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: [
                primaryColor.withValues(alpha: 0.15),
                primaryColor.withValues(alpha: 0.05),
              ],
            ),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: primaryColor.withValues(alpha: 0.3)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.calendar_today_rounded, size: 12, color: primaryColor),
              const SizedBox(width: 5),
              Text(
                _formattedDate(),
                style: TextStyle(
                  color: primaryColor,
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  String _formattedDate() {
    final now = DateTime.now();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${months[now.month - 1]} ${now.day}, ${now.year}';
  }
}

class _SectionLabel extends StatelessWidget {
  final String label;
  final bool isDark;
  const _SectionLabel({required this.label, required this.isDark});

  @override
  Widget build(BuildContext context) {
    return Text(
      label,
      style: TextStyle(
        color: isDark ? Colors.white : AppColors.textPrimaryLight,
        fontSize: 16,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.2,
      ),
    );
  }
}

// ── Stat Card ──────────────────────────────────────────────────────────────────

class _StatCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final String value;
  final String trend;
  final bool? trendUp;   // null = neutral
  final Color color;

  const _StatCard({
    required this.icon,
    required this.label,
    required this.value,
    required this.trend,
    required this.trendUp,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF111827) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    final trendColor = trendUp == null
        ? textMuted
        : (trendUp! ? AppColors.success : AppColors.error);
    final trendIcon = trendUp == null
        ? null
        : (trendUp! ? Icons.trending_up_rounded : Icons.trending_down_rounded);

    return AnimatedHoverCard(
      backgroundColor: cardBg,
      borderColor: borderColor,
      hoverBorderColor: color,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(9),
                ),
                child: Icon(icon, color: color, size: 15),
              ),
              const Spacer(),
              if (trendIcon != null)
                Icon(trendIcon, color: trendColor, size: 14),
            ],
          ),
          const Spacer(),
          Text(
            value,
            style: TextStyle(
              color: textPrimary,
              fontSize: 20,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.5,
            ),
          ),
          const SizedBox(height: 2),
          Text(label, style: TextStyle(color: textMuted, fontSize: 10), overflow: TextOverflow.ellipsis),
          const SizedBox(height: 2),
          Text(
            trend,
            style: TextStyle(color: trendColor, fontSize: 9, fontWeight: FontWeight.w500),
            overflow: TextOverflow.ellipsis,
          ),
        ],
      ),
    );
  }
}

// ── Quick Action ───────────────────────────────────────────────────────────────

class _QuickAction extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  const _QuickAction({required this.icon, required this.label, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardBg = isDark ? const Color(0xFF111827) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;

    return AnimatedHoverCard(
      backgroundColor: cardBg,
      borderColor: borderColor,
      hoverBorderColor: color,
      borderRadius: BorderRadius.circular(12),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      onTap: onTap,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(icon, color: color, size: 14),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              label,
              style: TextStyle(
                color: isDark ? Colors.white : AppColors.textPrimaryLight,
                fontSize: 12,
                fontWeight: FontWeight.w500,
              ),
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Activity Feed ──────────────────────────────────────────────────────────────

class _ActivityFeed extends StatelessWidget {
  final bool isDark;
  
  const _ActivityFeed({required this.isDark});

  @override
  Widget build(BuildContext context) {
    final primaryColor = Theme.of(context).colorScheme.primary;

    final activities = [
      (Icons.person_add_rounded, 'New student enrolled', 'Rahul Sharma — Grade 10A', '2m ago', primaryColor),
      (Icons.event_note_rounded, 'Attendance marked', 'Grade 9B — 28/30 present', '15m ago', const Color(0xFF10B981)),
      (Icons.assignment_turned_in_rounded, 'Assignment submitted', 'Math HW by 42 students', '1h ago', const Color(0xFFF59E0B)),
      (Icons.announcement_rounded, 'Notice published', 'Sports Day — July 20th', '3h ago', const Color(0xFF8B5CF6)),
    ];

    final cardBg = isDark ? const Color(0xFF111827) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final lineColor = isDark ? const Color(0xFF1F2937) : const Color(0xFFE2E8F0);

    return Container(
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor),
      ),
      child: ListView.builder(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: activities.length,
        itemBuilder: (context, i) {
          final act = activities[i];
          final isLast = i == activities.length - 1;
          return IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Timeline column
                SizedBox(
                  width: 52,
                  child: Column(
                    children: [
                      const SizedBox(height: 20),
                      Container(
                        width: 36,
                        height: 36,
                        margin: const EdgeInsets.symmetric(horizontal: 8),
                        decoration: BoxDecoration(
                          color: act.$5.withValues(alpha: 0.12),
                          shape: BoxShape.circle,
                        ),
                        child: Icon(act.$1, color: act.$5, size: 16),
                      ),
                      if (!isLast)
                        Expanded(
                          child: Container(
                            width: 1.5,
                            margin: const EdgeInsets.symmetric(vertical: 4),
                            color: lineColor,
                          ),
                        ),
                    ],
                  ),
                ),
                // Content
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(4, 16, 16, 16),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                act.$2,
                                style: TextStyle(
                                  color: textPrimary,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                act.$3,
                                style: TextStyle(color: textMuted, fontSize: 12),
                              ),
                            ],
                          ),
                        ),
                        Text(
                          act.$4,
                          style: TextStyle(
                            color: isDark ? const Color(0xFF4B5563) : const Color(0xFF94A3B8),
                            fontSize: 11,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}
