import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../engines/assignment/assignment_repository.dart';
import '../../../../engines/organization/org_repository.dart';
import '../../../../engines/auth/auth_provider.dart';
class CreateAssignmentPage extends ConsumerStatefulWidget {
  const CreateAssignmentPage({super.key});

  @override
  ConsumerState<CreateAssignmentPage> createState() => _CreateAssignmentPageState();
}

class _CreateAssignmentPageState extends ConsumerState<CreateAssignmentPage> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _maxScoreCtrl = TextEditingController(text: '100');
  String? _selectedClassId;
  DateTime _dueDate = DateTime.now().add(const Duration(days: 7));
  bool _isSubmitting = false;
  String? _error;

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    _maxScoreCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickDueDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _dueDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) {
      if (!mounted) return;
      final time = await showTimePicker(
        context: context,
        initialTime: TimeOfDay.fromDateTime(_dueDate),
      );
      if (time != null) {
        setState(() {
          _dueDate = DateTime(picked.year, picked.month, picked.day, time.hour, time.minute);
        });
      }
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedClassId == null) {
      setState(() => _error = 'Please select a class.');
      return;
    }

    setState(() { _isSubmitting = true; _error = null; });

    try {
      final user = ref.read(authProvider).user;
      final teacherId = user?.id ?? 'teacher-placeholder-id';
      await ref.read(assignmentRepositoryProvider).createAssignment(
        classId: _selectedClassId!,
        teacherId: teacherId,
        title: _titleCtrl.text.trim(),
        description: _descCtrl.text.trim().isEmpty ? null : _descCtrl.text.trim(),
        dueDate: _dueDate,
        maxScore: double.tryParse(_maxScoreCtrl.text) ?? 100.0,
      );

      if (mounted) {
        ref.invalidate(assignmentsProvider);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Assignment created successfully!'),
            backgroundColor: AppColors.success,
          ),
        );
        Navigator.of(context).pop();
      }
    } catch (e) {
      setState(() => _error = 'Failed to create assignment. Try again.');
    } finally {
      setState(() => _isSubmitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? const Color(0xFF0F172A) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF111827) : Colors.white;
    final borderColor = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final classesAsync = ref.watch(classesProvider);

    return Scaffold(
      backgroundColor: bg,
      appBar: AppBar(
        backgroundColor: cardBg,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        title: Text('Create Assignment', style: TextStyle(color: textPrimary, fontWeight: FontWeight.w700, fontSize: 18)),
        leading: IconButton(
          icon: Icon(Icons.arrow_back_rounded, color: textPrimary),
          onPressed: () => Navigator.of(context).pop(),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: TextButton(
              onPressed: _isSubmitting ? null : _submit,
              style: TextButton.styleFrom(
                backgroundColor: const Color(0xFF6366F1),
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              ),
              child: _isSubmitting
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                  : const Text('Publish', style: TextStyle(fontWeight: FontWeight.w600)),
            ),
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            if (_error != null)
              Container(
                margin: const EdgeInsets.only(bottom: 16),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.error.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline_rounded, color: AppColors.error, size: 18),
                    const SizedBox(width: 8),
                    Expanded(child: Text(_error!, style: const TextStyle(color: AppColors.error, fontSize: 13))),
                  ],
                ),
              ),

            // Title
            _Section(label: 'Assignment Title', isDark: isDark, child: TextFormField(
              controller: _titleCtrl,
              style: TextStyle(color: textPrimary, fontSize: 15),
              decoration: _inputDec('e.g. Chapter 5 - Algebra Practice', textMuted, cardBg, borderColor),
              validator: (v) => (v == null || v.isEmpty) ? 'Title is required' : null,
            )),
            const SizedBox(height: 16),

            // Description
            _Section(label: 'Instructions (Optional)', isDark: isDark, child: TextFormField(
              controller: _descCtrl,
              style: TextStyle(color: textPrimary, fontSize: 14),
              maxLines: 4,
              decoration: _inputDec('Describe what students need to do...', textMuted, cardBg, borderColor),
            )),
            const SizedBox(height: 16),

            // Class picker
            _Section(label: 'Assign to Class', isDark: isDark, child: classesAsync.when(
              data: (classes) => Container(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                decoration: BoxDecoration(
                  color: cardBg,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: borderColor),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String?>(
                    value: _selectedClassId,
                    isExpanded: true,
                    dropdownColor: cardBg,
                    style: TextStyle(color: textPrimary, fontSize: 14),
                    hint: Text('Select a class', style: TextStyle(color: textMuted)),
                    icon: Icon(Icons.keyboard_arrow_down_rounded, color: textMuted),
                    items: classes.map((c) => DropdownMenuItem(value: c.id, child: Text(c.name))).toList(),
                    onChanged: (v) => setState(() => _selectedClassId = v),
                  ),
                ),
              ),
              loading: () => const LinearProgressIndicator(),
              error: (_, __) => Text('Error loading classes', style: TextStyle(color: textMuted)),
            )),
            const SizedBox(height: 16),

            Row(
              children: [
                // Due date
                Expanded(
                  child: _Section(label: 'Due Date & Time', isDark: isDark, child: GestureDetector(
                    onTap: _pickDueDate,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                      decoration: BoxDecoration(
                        color: cardBg,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: borderColor),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.event_rounded, color: Color(0xFF6366F1), size: 18),
                          const SizedBox(width: 10),
                          Text(
                            DateFormat('MMM d, yyyy\nh:mm a').format(_dueDate),
                            style: TextStyle(color: textPrimary, fontSize: 13, height: 1.5),
                          ),
                        ],
                      ),
                    ),
                  )),
                ),
                const SizedBox(width: 12),
                // Max score
                SizedBox(
                  width: 120,
                  child: _Section(label: 'Max Points', isDark: isDark, child: TextFormField(
                    controller: _maxScoreCtrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    style: TextStyle(color: textPrimary, fontSize: 15),
                    decoration: _inputDec('100', textMuted, cardBg, borderColor),
                    validator: (v) {
                      if (v == null || v.isEmpty) return 'Required';
                      if (double.tryParse(v) == null) return 'Invalid';
                      return null;
                    },
                  )),
                ),
              ],
            ),
            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

  InputDecoration _inputDec(String hint, Color hintColor, Color fill, Color border) {
    return InputDecoration(
      hintText: hint,
      hintStyle: TextStyle(color: hintColor, fontSize: 14),
      filled: true,
      fillColor: fill,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: border)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: Color(0xFF6366F1), width: 2)),
      errorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: AppColors.error)),
      focusedErrorBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: const BorderSide(color: AppColors.error, width: 2)),
    );
  }
}

class _Section extends StatelessWidget {
  final String label;
  final Widget child;
  final bool isDark;
  const _Section({required this.label, required this.child, required this.isDark});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: TextStyle(
          color: isDark ? const Color(0xFF9CA3AF) : const Color(0xFF475569),
          fontSize: 13,
          fontWeight: FontWeight.w600,
          letterSpacing: 0.2,
        )),
        const SizedBox(height: 8),
        child,
      ],
    );
  }
}
