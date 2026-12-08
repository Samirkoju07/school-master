import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../engines/finance/finance_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';

class InvoicesPage extends ConsumerStatefulWidget {
  const InvoicesPage({super.key});

  @override
  ConsumerState<InvoicesPage> createState() => _InvoicesPageState();
}

class _InvoicesPageState extends ConsumerState<InvoicesPage> {
  String? _statusFilter;
  final _currencyFmt = NumberFormat.currency(symbol: 'NPR ', decimalDigits: 2);

  static const _statusOptions = [null, 'pending', 'partial', 'paid', 'overdue'];
  static const _statusLabels = ['All', 'Pending', 'Partial', 'Paid', 'Overdue'];

  static const _statusColors = {
    'pending': Color(0xFFF59E0B),
    'partial': Color(0xFF3B82F6),
    'paid': Color(0xFF10B981),
    'overdue': Color(0xFFEF4444),
  };

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? const Color(0xFF111827) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF1F2937) : Colors.white;
    final border = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;

    final invoicesAsync = ref.watch(invoicesProvider({'status': _statusFilter}));

    // Revenue summary
    final revenueAsync = ref.watch(revenueReportProvider(null));

    return AppScaffold(
      title: 'Finance & Fees',
      child: Container(
        color: bg,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Revenue Summary
            revenueAsync.when(
              data: (rev) => Container(
                margin: const EdgeInsets.all(16),
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF6366F1), Color(0xFF8B5CF6)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF6366F1).withValues(alpha: 0.35),
                      blurRadius: 20,
                      offset: const Offset(0, 8),
                    )
                  ],
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: _RevStat(
                        label: 'Total Billed',
                        value: _currencyFmt.format(rev['total_billed'] ?? 0),
                        icon: Icons.receipt_long_rounded,
                      ),
                    ),
                    Container(width: 1, height: 50, color: Colors.white24),
                    Expanded(
                      child: _RevStat(
                        label: 'Collected',
                        value: _currencyFmt.format(rev['total_collected'] ?? 0),
                        icon: Icons.check_circle_rounded,
                      ),
                    ),
                    Container(width: 1, height: 50, color: Colors.white24),
                    Expanded(
                      child: _RevStat(
                        label: 'Outstanding',
                        value: _currencyFmt.format(rev['total_outstanding'] ?? 0),
                        icon: Icons.pending_rounded,
                      ),
                    ),
                  ],
                ),
              ),
              loading: () => const Padding(
                padding: EdgeInsets.all(16),
                child: LinearProgressIndicator(color: Color(0xFF6366F1)),
              ),
              error: (e, _) => const SizedBox.shrink(),
            ),

            // Status Filter Chips
            SizedBox(
              height: 44,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: _statusOptions.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (ctx, i) {
                  final selected = _statusFilter == _statusOptions[i];
                  return FilterChip(
                    label: Text(_statusLabels[i],
                        style: TextStyle(
                          color: selected ? Colors.white : textMuted,
                          fontWeight: FontWeight.w500,
                          fontSize: 12,
                        )),
                    selected: selected,
                    onSelected: (_) => setState(() => _statusFilter = _statusOptions[i]),
                    selectedColor: const Color(0xFF6366F1),
                    backgroundColor: cardBg,
                    side: BorderSide(color: selected ? const Color(0xFF6366F1) : border),
                    showCheckmark: false,
                  );
                },
              ),
            ),

            const SizedBox(height: 12),

            // Invoice List
            Expanded(
              child: invoicesAsync.when(
                data: (invoices) => invoices.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(Icons.receipt_long_outlined,
                                size: 64, color: isDark ? const Color(0xFF374151) : const Color(0xFFCBD5E1)),
                            const SizedBox(height: 16),
                            Text('No invoices found',
                                style: TextStyle(color: textPrimary, fontSize: 18, fontWeight: FontWeight.w600)),
                            const SizedBox(height: 8),
                            Text('Tap + to create a new invoice', style: TextStyle(color: textMuted, fontSize: 14)),
                          ],
                        ),
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                        itemCount: invoices.length,
                        itemBuilder: (ctx, i) {
                          final inv = invoices[i];
                          final statusColor = _statusColors[inv.status] ?? textMuted;
                          return GestureDetector(
                            onTap: () => context.push('/finance/invoices/${inv.id}'),
                            child: Container(
                              margin: const EdgeInsets.only(bottom: 12),
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: cardBg,
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: border),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          inv.title,
                                          style: TextStyle(
                                              color: textPrimary,
                                              fontWeight: FontWeight.w700,
                                              fontSize: 15),
                                        ),
                                      ),
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                        decoration: BoxDecoration(
                                          color: statusColor.withValues(alpha: 0.15),
                                          borderRadius: BorderRadius.circular(20),
                                        ),
                                        child: Text(
                                          inv.status.toUpperCase(),
                                          style: TextStyle(
                                              color: statusColor,
                                              fontWeight: FontWeight.w700,
                                              fontSize: 10,
                                              letterSpacing: 0.5),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    children: [
                                      Icon(Icons.calendar_today_rounded, size: 12, color: textMuted),
                                      const SizedBox(width: 4),
                                      Text('Due: ${inv.dueDate}',
                                          style: TextStyle(color: textMuted, fontSize: 12)),
                                      const Spacer(),
                                      Text(inv.academicYear,
                                          style: TextStyle(
                                              color: textMuted, fontSize: 11, fontWeight: FontWeight.w500)),
                                    ],
                                  ),
                                  const SizedBox(height: 12),
                                  // Progress bar
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(4),
                                    child: LinearProgressIndicator(
                                      value: inv.totalAmount > 0 ? inv.paidAmount / inv.totalAmount : 0,
                                      backgroundColor:
                                          isDark ? const Color(0xFF374151) : const Color(0xFFE2E8F0),
                                      valueColor: AlwaysStoppedAnimation(statusColor),
                                      minHeight: 6,
                                    ),
                                  ),
                                  const SizedBox(height: 8),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('Paid: ${_currencyFmt.format(inv.paidAmount)}',
                                          style: TextStyle(
                                              color: const Color(0xFF10B981),
                                              fontWeight: FontWeight.w600,
                                              fontSize: 12)),
                                      Text('Total: ${_currencyFmt.format(inv.totalAmount)}',
                                          style: TextStyle(
                                              color: textPrimary,
                                              fontWeight: FontWeight.w700,
                                              fontSize: 13)),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                loading: () => const Center(child: CircularProgressIndicator(color: Color(0xFF6366F1))),
                error: (e, _) => Center(
                    child: Text('Error: $e', style: const TextStyle(color: AppColors.error))),
              ),
            ),
          ],
        ),
      ),
      // FAB to create invoice
    );
  }
}

class _RevStat extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  const _RevStat({required this.label, required this.value, required this.icon});

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(icon, color: Colors.white70, size: 18),
        const SizedBox(height: 6),
        Text(value,
            textAlign: TextAlign.center,
            style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w800,
                fontSize: 12,
                letterSpacing: -0.3)),
        const SizedBox(height: 2),
        Text(label,
            style: const TextStyle(color: Colors.white60, fontSize: 10, fontWeight: FontWeight.w500)),
      ],
    );
  }
}
