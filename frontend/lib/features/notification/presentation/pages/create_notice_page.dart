import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../engines/notification/notification_provider.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class CreateNoticePage extends ConsumerStatefulWidget {
  const CreateNoticePage({super.key});

  @override
  ConsumerState<CreateNoticePage> createState() => _CreateNoticePageState();
}

class _CreateNoticePageState extends ConsumerState<CreateNoticePage> {
  final _titleController = TextEditingController();
  final _messageController = TextEditingController();
  String? _selectedClassId;
  bool _isSubmitting = false;

  @override
  void dispose() {
    _titleController.dispose();
    _messageController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_titleController.text.trim().isEmpty || _messageController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please fill out the title and message'),
          backgroundColor: AppColors.error,
        ),
      );
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      await ref.read(notificationProvider.notifier).broadcastNotice(
            _titleController.text.trim(),
            _messageController.text.trim(),
            _selectedClassId,
          );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Notice broadcasted successfully!'),
            backgroundColor: AppColors.success,
          ),
        );
        context.pop();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to broadcast notice: $e'),
            backgroundColor: AppColors.error,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgControl = isDark ? const Color(0xFF1F2937) : const Color(0xFFF1F5F9);
    final borderControl = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    
    final classesAsync = ref.watch(classesProvider);

    return AppScaffold(
      title: 'Post New Notice',
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Notice Details',
                style: TextStyle(
                    color: textPrimary,
                    fontSize: 18,
                    fontWeight: FontWeight.w700)),
            const SizedBox(height: 16),
            
            // Title Input
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
              decoration: BoxDecoration(
                color: bgControl,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: borderControl),
              ),
              child: TextField(
                controller: _titleController,
                style: TextStyle(color: textPrimary),
                decoration: InputDecoration(
                  border: InputBorder.none,
                  hintText: 'Title (e.g. School Holiday)',
                  hintStyle: TextStyle(color: textMuted),
                ),
              ),
            ),
            const SizedBox(height: 16),
            
            // Target Audience
            classesAsync.when(
              data: (classes) => Container(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                decoration: BoxDecoration(
                  color: bgControl,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: borderControl),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String?>(
                    value: _selectedClassId,
                    hint: Text('Target Audience (All Classes)',
                        style: TextStyle(color: textMuted)),
                    dropdownColor: isDark ? const Color(0xFF1F2937) : Colors.white,
                    style: TextStyle(color: textPrimary, fontSize: 15),
                    isExpanded: true,
                    icon: Icon(Icons.keyboard_arrow_down_rounded, color: textMuted),
                    items: [
                      DropdownMenuItem(
                        value: null,
                        child: Text('All Classes (Broadcast to everyone)',
                            style: TextStyle(color: textPrimary)),
                      ),
                      ...classes.map((c) => DropdownMenuItem(
                            value: c.id,
                            child: Text('Class: ${c.name}',
                                style: TextStyle(color: textPrimary)),
                          ))
                    ],
                    onChanged: (v) => setState(() => _selectedClassId = v),
                  ),
                ),
              ),
              loading: () => const LinearProgressIndicator(),
              error: (e, _) => Text('Error loading classes: $e',
                  style: const TextStyle(color: AppColors.error)),
            ),
            const SizedBox(height: 16),
            
            // Message Input
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              decoration: BoxDecoration(
                color: bgControl,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: borderControl),
              ),
              child: TextField(
                controller: _messageController,
                style: TextStyle(color: textPrimary),
                maxLines: 8,
                decoration: InputDecoration(
                  border: InputBorder.none,
                  hintText: 'Type your message here...',
                  hintStyle: TextStyle(color: textMuted),
                ),
              ),
            ),
            const SizedBox(height: 24),
            
            // Submit Button
            SizedBox(
              width: double.infinity,
              height: 50,
              child: ElevatedButton(
                onPressed: _isSubmitting ? null : _submit,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF6366F1),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  elevation: 0,
                ),
                child: _isSubmitting
                    ? const SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(
                          color: Colors.white,
                          strokeWidth: 2,
                        ),
                      )
                    : const Text(
                        'Broadcast Notice',
                        style: TextStyle(
                            fontSize: 16, fontWeight: FontWeight.w600),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
