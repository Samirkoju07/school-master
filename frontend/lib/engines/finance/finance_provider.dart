import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/network/api_client.dart';

// ─── Models ───────────────────────────────────────────────────────────────────

class FeeCategory {
  final String id;
  final String name;
  final String? description;
  final double defaultAmount;
  final bool isMandatory;

  FeeCategory({
    required this.id,
    required this.name,
    this.description,
    required this.defaultAmount,
    required this.isMandatory,
  });

  factory FeeCategory.fromJson(Map<String, dynamic> j) => FeeCategory(
        id: j['id'],
        name: j['name'],
        description: j['description'],
        defaultAmount: double.tryParse(j['default_amount'].toString()) ?? 0.0,
        isMandatory: j['is_mandatory'] ?? true,
      );
}

class InvoiceItem {
  final String id;
  final String? categoryId;
  final double amount;
  final String? description;

  InvoiceItem({required this.id, this.categoryId, required this.amount, this.description});

  factory InvoiceItem.fromJson(Map<String, dynamic> j) => InvoiceItem(
        id: j['id'],
        categoryId: j['category_id'],
        amount: double.tryParse(j['amount'].toString()) ?? 0.0,
        description: j['description'],
      );
}

class Invoice {
  final String id;
  final String studentId;
  final String title;
  final double totalAmount;
  final double paidAmount;
  final String status;
  final String dueDate;
  final String academicYear;
  final DateTime createdAt;
  final List<InvoiceItem> items;

  Invoice({
    required this.id,
    required this.studentId,
    required this.title,
    required this.totalAmount,
    required this.paidAmount,
    required this.status,
    required this.dueDate,
    required this.academicYear,
    required this.createdAt,
    required this.items,
  });

  double get balanceDue => totalAmount - paidAmount;
  bool get isPaid => status == 'paid';
  bool get isOverdue => status == 'overdue';

  factory Invoice.fromJson(Map<String, dynamic> j) => Invoice(
        id: j['id'],
        studentId: j['student_id'],
        title: j['title'],
        totalAmount: double.tryParse(j['total_amount'].toString()) ?? 0.0,
        paidAmount: double.tryParse(j['paid_amount'].toString()) ?? 0.0,
        status: j['status'] ?? 'pending',
        dueDate: j['due_date'] ?? '',
        academicYear: j['academic_year'] ?? '',
        createdAt: DateTime.tryParse(j['created_at'] ?? '') ?? DateTime.now(),
        items: (j['items'] as List? ?? []).map((e) => InvoiceItem.fromJson(e)).toList(),
      );
}

class PaymentRecord {
  final String id;
  final String invoiceId;
  final double amount;
  final String paymentMethod;
  final String? referenceNumber;
  final String paymentDate;
  final String status;

  PaymentRecord({
    required this.id,
    required this.invoiceId,
    required this.amount,
    required this.paymentMethod,
    this.referenceNumber,
    required this.paymentDate,
    required this.status,
  });

  factory PaymentRecord.fromJson(Map<String, dynamic> j) => PaymentRecord(
        id: j['id'],
        invoiceId: j['invoice_id'],
        amount: double.tryParse(j['amount'].toString()) ?? 0.0,
        paymentMethod: j['payment_method'] ?? 'cash',
        referenceNumber: j['reference_number'],
        paymentDate: j['payment_date'] ?? '',
        status: j['status'] ?? 'completed',
      );
}

// ─── Repository ───────────────────────────────────────────────────────────────

class FinanceRepository {
  final Dio _dio;
  FinanceRepository(this._dio);

  Future<List<FeeCategory>> getCategories() async {
    final res = await _dio.get('/finance/categories');
    return (res.data as List).map((e) => FeeCategory.fromJson(e)).toList();
  }

  Future<FeeCategory> createCategory(Map<String, dynamic> data) async {
    final res = await _dio.post('/finance/categories', data: data);
    return FeeCategory.fromJson(res.data);
  }

  Future<List<Invoice>> getInvoices({String? studentId, String? status}) async {
    final params = <String, dynamic>{};
    if (studentId != null) params['student_id'] = studentId;
    if (status != null) params['status'] = status;
    final res = await _dio.get('/finance/invoices', queryParameters: params);
    return (res.data as List).map((e) => Invoice.fromJson(e)).toList();
  }

  Future<Invoice> getInvoice(String id) async {
    final res = await _dio.get('/finance/invoices/$id');
    return Invoice.fromJson(res.data);
  }

  Future<Invoice> createInvoice(Map<String, dynamic> data) async {
    final res = await _dio.post('/finance/invoices', data: data);
    return Invoice.fromJson(res.data);
  }

  Future<PaymentRecord> recordPayment(String invoiceId, Map<String, dynamic> data) async {
    final res = await _dio.post('/finance/invoices/$invoiceId/pay', data: data);
    return PaymentRecord.fromJson(res.data);
  }

  Future<List<PaymentRecord>> getPayments(String invoiceId) async {
    final res = await _dio.get('/finance/invoices/$invoiceId/payments');
    return (res.data as List).map((e) => PaymentRecord.fromJson(e)).toList();
  }

  Future<Map<String, dynamic>> getRevenueReport({String? academicYear}) async {
    final params = <String, dynamic>{};
    if (academicYear != null) params['academic_year'] = academicYear;
    final res = await _dio.get('/finance/reports/revenue', queryParameters: params);
    return res.data as Map<String, dynamic>;
  }
}

// ─── Providers ────────────────────────────────────────────────────────────────

final financeRepositoryProvider = Provider<FinanceRepository>(
  (ref) => FinanceRepository(ref.read(dioProvider)),
);

final feeCategoriesProvider = FutureProvider.autoDispose<List<FeeCategory>>((ref) async {
  return ref.read(financeRepositoryProvider).getCategories();
});

final invoicesProvider = FutureProvider.autoDispose.family<List<Invoice>, Map<String, String?>>((ref, filters) async {
  return ref.read(financeRepositoryProvider).getInvoices(
        studentId: filters['student_id'],
        status: filters['status'],
      );
});

final invoiceDetailProvider = FutureProvider.autoDispose.family<Invoice, String>((ref, invoiceId) async {
  return ref.read(financeRepositoryProvider).getInvoice(invoiceId);
});

final invoicePaymentsProvider = FutureProvider.autoDispose.family<List<PaymentRecord>, String>((ref, invoiceId) async {
  return ref.read(financeRepositoryProvider).getPayments(invoiceId);
});

final revenueReportProvider = FutureProvider.autoDispose.family<Map<String, dynamic>, String?>((ref, academicYear) async {
  return ref.read(financeRepositoryProvider).getRevenueReport(academicYear: academicYear);
});
