import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../engines/notification/notification_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';
import '../../../../core/router/app_router.dart';

class NotificationPage extends ConsumerWidget {
  const NotificationPage({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notifications = ref.watch(notificationProvider);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? const Color(0xFF111827) : const Color(0xFFF8FAFC);
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    return AppScaffold(
      title: 'Notifications & Notices',
      child: Scaffold(
        backgroundColor: bg,
        floatingActionButton: FloatingActionButton.extended(
          onPressed: () => context.push(AppRoutes.createNotice),
          backgroundColor: const Color(0xFF6366F1),
          foregroundColor: Colors.white,
          icon: const Icon(Icons.add_rounded),
          label: const Text('Post Notice', style: TextStyle(fontWeight: FontWeight.w600)),
        ),
        body: notifications.isEmpty
            ? Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.notifications_off_outlined,
                        size: 64,
                        color: isDark ? const Color(0xFF374151) : const Color(0xFFCBD5E1)),
                    const SizedBox(height: 16),
                    Text('No notifications yet',
                        style: TextStyle(
                            color: textPrimary,
                            fontSize: 18,
                            fontWeight: FontWeight.w600)),
                    const SizedBox(height: 8),
                    Text("You're all caught up!",
                        style: TextStyle(color: textMuted, fontSize: 14)),
                  ],
                ),
              )
            : ListView.builder(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
                itemCount: notifications.length,
                itemBuilder: (context, index) {
                  final notif = notifications[index];
                  final isNotice = notif.type == 'notice';
                  final iconColor =
                      isNotice ? const Color(0xFF8B5CF6) : const Color(0xFF3B82F6);

                  return GestureDetector(
                    onTap: () {
                      if (!notif.isRead) {
                        ref.read(notificationProvider.notifier).markAsRead(notif.id);
                      }
                      showDialog(
                        context: context,
                        builder: (ctx) => AlertDialog(
                          backgroundColor:
                              isDark ? const Color(0xFF1F2937) : Colors.white,
                          title: Text(notif.title,
                              style: TextStyle(color: textPrimary)),
                          content: Text(notif.message,
                              style: TextStyle(color: textMuted)),
                          actions: [
                            TextButton(
                              onPressed: () => Navigator.pop(ctx),
                              child: const Text('Close'),
                            ),
                          ],
                        ),
                      );
                    },
                    child: Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: isDark ? const Color(0xFF1F2937) : Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: notif.isRead
                              ? (isDark
                                  ? const Color(0xFF374151)
                                  : const Color(0xFFE2E8F0))
                              : iconColor.withValues(alpha: 0.5),
                          width: notif.isRead ? 1 : 1.5,
                        ),
                        boxShadow: [
                          if (!notif.isRead)
                            BoxShadow(
                              color: iconColor.withValues(alpha: 0.1),
                              blurRadius: 10,
                              offset: const Offset(0, 4),
                            )
                        ],
                      ),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: iconColor.withValues(alpha: 0.15),
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              isNotice
                                  ? Icons.campaign_rounded
                                  : Icons.notifications_rounded,
                              color: iconColor,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        notif.title,
                                        style: TextStyle(
                                          color: textPrimary,
                                          fontWeight: notif.isRead
                                              ? FontWeight.w600
                                              : FontWeight.w700,
                                          fontSize: 15,
                                        ),
                                      ),
                                    ),
                                    if (!notif.isRead)
                                      Container(
                                        width: 8,
                                        height: 8,
                                        decoration: const BoxDecoration(
                                          color: Color(0xFFEF4444),
                                          shape: BoxShape.circle,
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  notif.message,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style:
                                      TextStyle(color: textMuted, fontSize: 13),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  DateFormat('MMM d, yyyy • h:mm a')
                                      .format(notif.createdAt),
                                  style: TextStyle(
                                    color: textMuted.withValues(alpha: 0.7),
                                    fontSize: 11,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
      ),
    );
  }
}
