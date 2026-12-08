import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_theme.dart';
import '../../../../engines/finance/finance_provider.dart';
import '../../../../shared/widgets/app_scaffold.dart';
import '../widgets/record_payment_dialog.dart';

class InvoiceDetailPage extends ConsumerWidget {
  final String invoiceId;
  const InvoiceDetailPage({super.key, required this.invoiceId});

  static const _statusColors = {
    'pending': Color(0xFFF59E0B),
    'partial': Color(0xFF3B82F6),
    'paid': Color(0xFF10B981),
    'overdue': Color(0xFFEF4444),
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bg = isDark ? const Color(0xFF111827) : const Color(0xFFF8FAFC);
    final cardBg = isDark ? const Color(0xFF1F2937) : Colors.white;
    final border = isDark ? AppColors.borderDark : AppColors.borderLight;
    final textPrimary = isDark ? Colors.white : AppColors.textPrimaryLight;
    final textMuted = isDark ? AppColors.textSecondaryDark : AppColors.textSecondaryLight;
    final currencyFmt = NumberFormat.currency(symbol: 'NPR ', decimalDigits: 2);

    final invoiceAsync = ref.watch(invoiceDetailProvider(invoiceId));
    final paymentsAsync = ref.watch(invoicePaymentsProvider(invoiceId));

    return AppScaffold(
      title: 'Invoice Details',
      child: invoiceAsync.when(
        data: (invoice) {
          final statusColor = _statusColors[invoice.status] ?? textMuted;
          return Stack(
            children: [
              Container(
                color: bg,
                child: SingleChildScrollView(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 100),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Header Card
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            colors: [
                              statusColor.withValues(alpha: 0.9),
                              statusColor.withValues(alpha: 0.7),
                            ],
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                          ),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Icon(Icons.receipt_long_rounded, color: Colors.white, size: 22),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(invoice.title,
                                      style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 18,
                                          fontWeight: FontWeight.w800)),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: Colors.white24,
                                    borderRadius: BorderRadius.circular(20),
                                  ),
                                  child: Text(
                                    invoice.status.toUpperCase(),
                                    style: const TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w700,
                                        fontSize: 10,
                                        letterSpacing: 0.8),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 20),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                _InvoiceStat(
                                    label: 'Total', value: currencyFmt.format(invoice.totalAmount)),
                                _InvoiceStat(
                                    label: 'Paid', value: currencyFmt.format(invoice.paidAmount)),
                                _InvoiceStat(
                                    label: 'Balance', value: currencyFmt.format(invoice.balanceDue)),
                              ],
                            ),
                            const SizedBox(height: 14),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(6),
                              child: LinearProgressIndicator(
                                value: invoice.totalAmount > 0
                                    ? invoice.paidAmount / invoice.totalAmount
                                    : 0,
                                backgroundColor: Colors.white24,
                                valueColor: const AlwaysStoppedAnimation(Colors.white),
                                minHeight: 8,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text('Due: ${invoice.dueDate}',
                                    style: const TextStyle(color: Colors.white70, fontSize: 12)),
                                Text('Year: ${invoice.academicYear}',
                                    style: const TextStyle(color: Colors.white70, fontSize: 12)),
                              ],
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 24),

                      // Fee Items Section
                      Text('Fee Breakdown',
                          style: TextStyle(
                              color: textPrimary, fontSize: 16, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 12),
                      Container(
                        decoration: BoxDecoration(
                          color: cardBg,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: border),
                        ),
                        child: invoice.items.isEmpty
                            ? Padding(
                                padding: const EdgeInsets.all(20),
                                child: Center(
                                    child: Text('No fee items', style: TextStyle(color: textMuted))),
                              )
                            : Column(
                                children: [
                                  ...invoice.items.asMap().entries.map((entry) {
                                    final i = entry.key;
                                    final item = entry.value;
                                    final isLast = i == invoice.items.length - 1;
                                    return Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                                      decoration: BoxDecoration(
                                        border: isLast
                                            ? null
                                            : Border(bottom: BorderSide(color: border)),
                                      ),
                                      child: Row(
                                        children: [
                                          Container(
                                            padding: const EdgeInsets.all(8),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFF6366F1).withValues(alpha: 0.1),
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                            child: const Icon(Icons.label_rounded,
                                                color: Color(0xFF6366F1), size: 16),
                                          ),
                                          const SizedBox(width: 12),
                                          Expanded(
                                            child: Text(
                                              item.description ?? 'Fee Item',
                                              style: TextStyle(
                                                  color: textPrimary,
                                                  fontWeight: FontWeight.w500,
                                                  fontSize: 14),
                                            ),
                                          ),
                                          Text(
                                            currencyFmt.format(item.amount),
                                            style: TextStyle(
                                                color: textPrimary,
                                                fontWeight: FontWeight.w700,
                                                fontSize: 14),
                                          ),
                                        ],
                                      ),
                                    );
                                  }),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                                    decoration: BoxDecoration(
                                      color: isDark ? const Color(0xFF111827) : const Color(0xFFF8FAFC),
                                      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(16)),
                                    ),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        Text('TOTAL',
                                            style: TextStyle(
                                                color: textPrimary,
                                                fontWeight: FontWeight.w800,
                                                fontSize: 14,
                                                letterSpacing: 0.5)),
                                        Text(
                                          currencyFmt.format(invoice.totalAmount),
                                          style: TextStyle(
                                              color: textPrimary,
                                              fontWeight: FontWeight.w800,
                                              fontSize: 16),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                      ),

                      const SizedBox(height: 24),

                      // Payment History
                      Text('Payment History',
                          style: TextStyle(
                              color: textPrimary, fontSize: 16, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 12),
                      paymentsAsync.when(
                        data: (payments) => payments.isEmpty
                            ? Container(
                                padding: const EdgeInsets.all(20),
                                decoration: BoxDecoration(
                                  color: cardBg,
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: border),
                                ),
                                child: Center(
                                  child: Text('No payments recorded yet.',
                                      style: TextStyle(color: textMuted)),
                                ),
                              )
                            : Container(
                                decoration: BoxDecoration(
                                  color: cardBg,
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: border),
                                ),
                                child: Column(
                                  children: payments.asMap().entries.map((entry) {
                                    final i = entry.key;
                                    final p = entry.value;
                                    final isLast = i == payments.length - 1;
                                    return Container(
                                      padding: const EdgeInsets.all(16),
                                      decoration: BoxDecoration(
                                        border: isLast
                                            ? null
                                            : Border(bottom: BorderSide(color: border)),
                                      ),
                                      child: Row(
                                        children: [
                                          Container(
                                            padding: const EdgeInsets.all(8),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFF10B981).withValues(alpha: 0.1),
                                              shape: BoxShape.circle,
                                            ),
                                            child: const Icon(Icons.payments_rounded,
                                                color: Color(0xFF10B981), size: 18),
                                          ),
                                          const SizedBox(width: 12),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  p.paymentMethod.replaceAll('_', ' ').toUpperCase(),
                                                  style: TextStyle(
                                                      color: textPrimary,
                                                      fontWeight: FontWeight.w600,
                                                      fontSize: 13),
                                                ),
                                                if (p.referenceNumber != null)
                                                  Text('Ref: ${p.referenceNumber}',
                                                      style: TextStyle(color: textMuted, fontSize: 11)),
                                                Text(p.paymentDate,
                                                    style: TextStyle(color: textMuted, fontSize: 11)),
                                              ],
                                            ),
                                          ),
                                          Text(
                                            currencyFmt.format(p.amount),
                                            style: const TextStyle(
                                                color: Color(0xFF10B981),
                                                fontWeight: FontWeight.w700,
                                                fontSize: 14),
                                          ),
                                        ],
                                      ),
                                    );
                                  }).toList(),
                                ),
                              ),
                        loading: () =>
                            const Center(child: CircularProgressIndicator(color: Color(0xFF6366F1))),
                        error: (e, _) => Text('Error: $e',
                            style: const TextStyle(color: AppColors.error)),
                      ),
                    ],
                  ),
                ),
              ),

              // Record Payment FAB
              if (!invoice.isPaid)
                Positioned(
                  bottom: 24,
                  left: 16,
                  right: 16,
                  child: SizedBox(
                    height: 52,
                    child: ElevatedButton.icon(
                      onPressed: () async {
                        await showDialog(
                          context: context,
                          builder: (_) => RecordPaymentDialog(
                            invoiceId: invoice.id,
                            balanceDue: invoice.balanceDue,
                          ),
                        );
                        ref.invalidate(invoiceDetailProvider(invoiceId));
                        ref.invalidate(invoicePaymentsProvider(invoiceId));
                      },
                      icon: const Icon(Icons.payments_rounded),
                      label: const Text('Record Payment',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF10B981),
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        elevation: 4,
                        shadowColor: const Color(0xFF10B981).withValues(alpha: 0.5),
                      ),
                    ),
                  ),
                ),
            ],
          );
        },
        loading: () => const Center(child: CircularProgressIndicator(color: Color(0xFF6366F1))),
        error: (e, _) =>
            Center(child: Text('Error: $e', style: const TextStyle(color: AppColors.error))),
      ),
    );
  }
}

class _InvoiceStat extends StatelessWidget {
  final String label;
  final String value;
  const _InvoiceStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(color: Colors.white60, fontSize: 11)),
        const SizedBox(height: 2),
        Text(value,
            style: const TextStyle(
                color: Colors.white, fontWeight: FontWeight.w800, fontSize: 13)),
      ],
    );
  }
}
