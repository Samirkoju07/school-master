'use client';

import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { api } from '@/lib/api';
import { Loader2, Wallet, Plus, Search, FileText, TrendingUp, AlertCircle } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import Modal from '@/components/Modal';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import DateCalendarInput from '@/components/DateCalendarInput';

interface RevenueSummary {
  total_billed: number;
  total_collected: number;
  total_outstanding: number;
  total_overdue: number;
  invoice_count: number;
  collection_rate: number;
}

interface FinanceInvoice {
  id: string;
  student_id: string;
  student: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  title: string;
  total_amount: number | string;
  paid_amount: number | string;
  status: string;
  due_date: string;
}

interface FinanceCategory {
  id: string;
  name: string;
  description: string | null;
  default_amount: number | string;
  is_mandatory: boolean;
}

interface FinanceStructure {
  id: string;
  class_id: string;
  category_id: string;
  amount: number | string;
  academic_year: string;
}

interface FinanceClass {
  id: string;
  name: string;
}

function getInvoicePaymentStatus(invoice: FinanceInvoice): string {
  const remaining = Math.max(Number(invoice.total_amount) - Number(invoice.paid_amount), 0);
  if (remaining === 0) return 'paid';

  const dueDate = new Date(`${invoice.due_date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dueDate < today) return 'overdue';
  return Number(invoice.paid_amount) > 0 ? 'partial' : 'pending';
}

const bulkGenerateSchema = z.object({
  class_id: z.string().min(1, 'Class is required'),
  category_id: z.string().min(1, 'Category is required'),
  title: z.string().min(1, 'Title is required'),
  due_date: z.string().min(1, 'Due date is required'),
  academic_year: z.string().min(1, 'Academic year is required'),
});

const feeCategorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  description: z.string().optional(),
  default_amount: z.number().min(0, 'Default amount cannot be negative'),
  is_mandatory: z.boolean(),
});

const feeStructureSchema = z.object({
  class_id: z.string().min(1, 'Class is required'),
  category_id: z.string().min(1, 'Category is required'),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  academic_year: z.string().trim().min(1, 'Academic year is required'),
});

const payInvoiceSchema = z.object({
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  payment_method: z.string().min(1, 'Payment method is required'),
  reference_number: z.string().optional(),
});

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ detail?: unknown }>(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
  }
  return fallback;
}

type BulkGenerateValues = z.infer<typeof bulkGenerateSchema>;
type FeeCategoryValues = z.infer<typeof feeCategorySchema>;
type FeeStructureValues = z.infer<typeof feeStructureSchema>;
type PayInvoiceValues = z.infer<typeof payInvoiceSchema>;

const COLORS = ['#10b981', '#f59e0b', '#ef4444'];
const INVOICE_PAGE_SIZE = 50;

export default function FinanceDashboard() {
  const [activeTab, setActiveTab] = useState<'invoices' | 'structures' | 'categories'>('invoices');
  const [invoices, setInvoices] = useState<FinanceInvoice[]>([]);
  const [invoicePage, setInvoicePage] = useState(0);
  const [hasNextInvoicePage, setHasNextInvoicePage] = useState(false);
  const [structures, setStructures] = useState<FinanceStructure[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [classes, setClasses] = useState<FinanceClass[]>([]);
  const [revenueSummary, setRevenueSummary] = useState<RevenueSummary | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [isBulkGenerateOpen, setIsBulkGenerateOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false);
  const [isCreateStructureOpen, setIsCreateStructureOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<FinanceInvoice | null>(null);

  const {
    register: registerBulk,
    handleSubmit: handleBulkSubmit,
    reset: resetBulk,
    control: bulkControl,
    formState: { errors: bulkErrors, isSubmitting: isSubmittingBulk },
  } = useForm<BulkGenerateValues>({
    resolver: zodResolver(bulkGenerateSchema),
  });

  const { register: registerPay, handleSubmit: handlePaySubmit, reset: resetPay, formState: { errors: payErrors, isSubmitting: isSubmittingPay } } = useForm<PayInvoiceValues>({
    resolver: zodResolver(payInvoiceSchema),
  });

  const {
    register: registerCategory,
    handleSubmit: handleCategorySubmit,
    reset: resetCategory,
    formState: { errors: categoryErrors, isSubmitting: isSubmittingCategory },
  } = useForm<FeeCategoryValues>({
    resolver: zodResolver(feeCategorySchema),
    defaultValues: { name: '', description: '', default_amount: 0, is_mandatory: true },
  });

  const {
    register: registerStructure,
    handleSubmit: handleStructureSubmit,
    reset: resetStructure,
    formState: { errors: structureErrors, isSubmitting: isSubmittingStructure },
  } = useForm<FeeStructureValues>({
    resolver: zodResolver(feeStructureSchema),
  });

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [invRes, strRes, catRes, clsRes, revenueRes] = await Promise.all([
        api.get<FinanceInvoice[]>('/finance/invoices', {
          params: { skip: invoicePage * INVOICE_PAGE_SIZE, limit: INVOICE_PAGE_SIZE + 1 },
        }),
        api.get<FinanceStructure[]>('/finance/structures'),
        api.get<FinanceCategory[]>('/finance/categories'),
        api.get<FinanceClass[]>('/org/classes'),
        api.get<RevenueSummary>('/finance/reports/revenue'),
      ]);
      setInvoices(invRes.data.slice(0, INVOICE_PAGE_SIZE));
      setHasNextInvoicePage(invRes.data.length > INVOICE_PAGE_SIZE);
      setStructures(strRes.data);
      setCategories(catRes.data);
      setClasses(clsRes.data);
      setRevenueSummary(revenueRes.data);
    } catch (err) {
      console.error('Error fetching finance data', err);
      setLoadError('Unable to load finance data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [invoicePage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onBulkGenerate = async (data: BulkGenerateValues) => {
    try {
      const { data: result } = await api.post<{
        invoices_generated: number;
        duplicates_skipped: number;
      }>('/finance/invoices/bulk-generate', data);
      setIsBulkGenerateOpen(false);
      resetBulk();
      if (invoicePage === 0) {
        await fetchData();
      } else {
        setInvoicePage(0);
      }
      alert(
        `Generated ${result.invoices_generated} invoice(s); skipped ${result.duplicates_skipped} duplicate(s).`
      );
    } catch (error) {
      console.error('Error generating invoices', error);
      alert(getApiErrorMessage(error, 'Failed to generate invoices'));
    }
  };

  const onCreateFeeCategory = async (data: FeeCategoryValues) => {
    try {
      await api.post('/finance/categories', data);
      setIsCreateCategoryOpen(false);
      resetCategory({ name: '', description: '', default_amount: 0, is_mandatory: true });
      await fetchData();
      alert('Fee category created successfully');
    } catch (error) {
      console.error('Error creating fee category', error);
      alert(getApiErrorMessage(error, 'Failed to create fee category'));
    }
  };

  const onCreateFeeStructure = async (data: FeeStructureValues) => {
    try {
      await api.post('/finance/structures', data);
      setIsCreateStructureOpen(false);
      resetStructure();
      await fetchData();
      alert('Fee structure created successfully');
    } catch (error) {
      console.error('Error creating fee structure', error);
      alert(getApiErrorMessage(error, 'Failed to create fee structure'));
    }
  };

  const onRecordPayment = async (data: PayInvoiceValues) => {
    if (!selectedInvoice) return;
    try {
      await api.post(`/finance/invoices/${selectedInvoice.id}/pay`, data);
      setIsRecordPaymentOpen(false);
      resetPay();
      fetchData();
      alert('Payment recorded successfully');
    } catch (error) {
      console.error('Error recording payment', error);
      alert(getApiErrorMessage(error, 'Failed to record payment'));
    }
  };

  const summaryData = revenueSummary
    ? [
        { name: 'Collected', value: revenueSummary.total_collected },
        {
          name: 'Outstanding',
          value: Math.max(revenueSummary.total_outstanding - revenueSummary.total_overdue, 0),
        },
        { name: 'Overdue', value: revenueSummary.total_overdue },
      ]
    : [];
  const formatCurrency = (amount: number | undefined) =>
    amount === undefined
      ? '—'
      : `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const visibleInvoices = invoices.filter((invoice) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;
    return [
      invoice.student.first_name,
      invoice.student.last_name,
      invoice.student.admission_number,
      invoice.title,
      invoice.id,
      getInvoicePaymentStatus(invoice),
    ].some((value) => value.toLowerCase().includes(query));
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <Wallet className="mr-3 h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Fee Management
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage fee structures, invoices, and record payments.
          </p>
        </div>
        <button
          onClick={() => setIsBulkGenerateOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Bulk Generate Invoices
        </button>
      </div>

      {loadError && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Collected</p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
              {formatCurrency(revenueSummary?.total_collected)}
            </p>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
            <TrendingUp className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Outstanding Dues</p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {formatCurrency(revenueSummary?.total_outstanding)}
            </p>
          </div>
          <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-xl">
            <Wallet className="h-6 w-6 text-amber-600 dark:text-amber-400" />
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center space-x-4">
          <div className="h-16 w-16">
            {summaryData.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={summaryData} innerRadius={20} outerRadius={30} paddingAngle={2} dataKey="value" stroke="none">
                    {summaryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', padding: '4px 8px', fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-white">Collection Rate</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">
              {revenueSummary ? `${revenueSummary.collection_rate.toFixed(1)}%` : '—'}
            </p>
          </div>
        </div>
      </div>

      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="-mb-px flex space-x-8">
          {['invoices', 'structures', 'categories'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`whitespace-nowrap pb-4 px-1 border-b-2 font-medium text-sm transition-colors capitalize ${
                activeTab === tab
                  ? 'border-indigo-500 text-indigo-600 dark:text-indigo-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </nav>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        {isLoading ? (
          <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin h-8 w-8 text-indigo-600" /></div>
        ) : (
          <div className="p-6">
            {activeTab === 'invoices' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Invoices</h2>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search this page..."
                      className="pl-9 pr-4 py-2 rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm"
                    />
                  </div>
                </div>
                {invoices.length === 0 ? (
                  <div className="text-center py-12 text-gray-500"><FileText className="mx-auto h-12 w-12 opacity-30 mb-3" />No invoices found.</div>
                ) : (
                  <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-900/50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Student</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Invoice #</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Title</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Billed</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Paid</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Remaining</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Due Date</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {visibleInvoices.map(inv => {
                        const remaining = Math.max(Number(inv.total_amount) - Number(inv.paid_amount), 0);
                        const paymentStatus = getInvoicePaymentStatus(inv);
                        return (
                        <tr key={inv.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                          <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                            <div className="font-medium">{inv.student.first_name} {inv.student.last_name}</div>
                            <div className="text-xs text-gray-500">{inv.student.admission_number}</div>
                          </td>
                          <td className="px-4 py-3 text-sm font-medium text-indigo-600 dark:text-indigo-400">{inv.id.split('-')[0].toUpperCase()}</td>
                          <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">{inv.title}</td>
                          <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">{formatCurrency(Number(inv.total_amount))}</td>
                          <td className="px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">{formatCurrency(Number(inv.paid_amount))}</td>
                          <td className={`px-4 py-3 text-sm font-medium ${remaining > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-gray-500'}`}>
                            {formatCurrency(remaining)}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              paymentStatus === 'paid' ? 'bg-green-100 text-green-700' :
                              paymentStatus === 'partial' ? 'bg-amber-100 text-amber-700' :
                              paymentStatus === 'overdue' ? 'bg-red-100 text-red-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {paymentStatus.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-500">{new Date(inv.due_date).toLocaleDateString()}</td>
                          <td className="px-4 py-3 text-sm text-right">
                            {remaining > 0 && (
                              <button
                                onClick={() => {
                                  setSelectedInvoice(inv);
                                  setIsRecordPaymentOpen(true);
                                }}
                                className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-xs"
                              >
                                Record Payment
                              </button>
                            )}
                          </td>
                        </tr>
                      )})}
                    </tbody>
                  </table>
                  </div>
                )}
                {invoices.length > 0 && (
                  <div className="flex items-center justify-between border-t border-gray-200 pt-4 dark:border-gray-700">
                    <button
                      type="button"
                      onClick={() => setInvoicePage((page) => Math.max(page - 1, 0))}
                      disabled={invoicePage === 0 || isLoading}
                      className="rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-gray-500">Page {invoicePage + 1}</span>
                    <button
                      type="button"
                      onClick={() => setInvoicePage((page) => page + 1)}
                      disabled={!hasNextInvoicePage || isLoading}
                      className="rounded-lg border px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                )}
                {invoices.length > 0 && visibleInvoices.length === 0 && (
                  <p className="py-6 text-center text-sm text-gray-500">No invoices match your search on this page.</p>
                )}
              </div>
            )}

            {activeTab === 'structures' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Fee Structures</h2>
                  <button
                    type="button"
                    onClick={() => setIsCreateStructureOpen(true)}
                    disabled={classes.length === 0 || categories.length === 0}
                    className="inline-flex items-center rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add fee structure
                  </button>
                </div>
                {structures.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">
                    No fee structures configured. Create a category and set its amount for a class and academic year.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {structures.map(st => (
                      <div key={st.id} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
                        <h3 className="font-semibold text-gray-900 dark:text-white">
                          {classes.find((classItem) => classItem.id === st.class_id)?.name || 'Unknown class'}
                          {' · '}
                          {categories.find((category) => category.id === st.category_id)?.name || 'Unknown category'}
                        </h3>
                        <p className="text-sm text-gray-500 mt-1">
                          {st.academic_year} · {formatCurrency(Number(st.amount))}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'categories' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Fee Categories</h2>
                  <button
                    type="button"
                    onClick={() => setIsCreateCategoryOpen(true)}
                    className="inline-flex items-center rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Add category
                  </button>
                </div>
                {categories.length === 0 ? (
                  <div className="text-center py-12 text-gray-500">No fee categories found.</div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {categories.map(cat => (
                      <div key={cat.id} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
                        <h3 className="font-semibold text-gray-900 dark:text-white">{cat.name}</h3>
                        <p className="text-xs text-gray-500 mt-1">{cat.description || 'No description'}</p>
                        <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">
                          Default: {formatCurrency(Number(cat.default_amount))}
                          {' · '}
                          {cat.is_mandatory ? 'Mandatory' : 'Optional'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <Modal isOpen={isCreateCategoryOpen} onClose={() => setIsCreateCategoryOpen(false)} title="Add Fee Category">
        <form onSubmit={handleCategorySubmit(onCreateFeeCategory)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Category Name</label>
            <input
              type="text"
              {...registerCategory('name')}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
              placeholder="e.g. Tuition"
            />
            {categoryErrors.name && <p className="mt-1 text-xs text-red-500">{categoryErrors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
            <textarea
              {...registerCategory('description')}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
              rows={2}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Default Amount</label>
            <input
              type="number"
              min="0"
              step="0.01"
              {...registerCategory('default_amount', { valueAsNumber: true })}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
            />
            {categoryErrors.default_amount && <p className="mt-1 text-xs text-red-500">{categoryErrors.default_amount.message}</p>}
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" {...registerCategory('is_mandatory')} className="rounded border-gray-300" />
            Mandatory fee
          </label>
          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            <button type="button" onClick={() => setIsCreateCategoryOpen(false)} className="rounded-xl px-4 py-2 text-sm hover:bg-gray-100">
              Cancel
            </button>
            <button type="submit" disabled={isSubmittingCategory} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-50">
              {isSubmittingCategory ? 'Saving...' : 'Create category'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isCreateStructureOpen} onClose={() => setIsCreateStructureOpen(false)} title="Add Fee Structure">
        <form onSubmit={handleStructureSubmit(onCreateFeeStructure)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Class</label>
            <select
              {...registerStructure('class_id')}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">Select a class...</option>
              {classes.map((classItem) => <option key={classItem.id} value={classItem.id}>{classItem.name}</option>)}
            </select>
            {structureErrors.class_id && <p className="mt-1 text-xs text-red-500">{structureErrors.class_id.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Fee Category</label>
            <select
              {...registerStructure('category_id')}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
            >
              <option value="">Select a category...</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name} (default {formatCurrency(Number(category.default_amount))})
                </option>
              ))}
            </select>
            {structureErrors.category_id && <p className="mt-1 text-xs text-red-500">{structureErrors.category_id.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Amount</label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              {...registerStructure('amount', { valueAsNumber: true })}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
            />
            {structureErrors.amount && <p className="mt-1 text-xs text-red-500">{structureErrors.amount.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Academic Year</label>
            <input
              type="text"
              {...registerStructure('academic_year')}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
              placeholder="e.g. 2026-2027"
            />
            {structureErrors.academic_year && <p className="mt-1 text-xs text-red-500">{structureErrors.academic_year.message}</p>}
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            <button type="button" onClick={() => setIsCreateStructureOpen(false)} className="rounded-xl px-4 py-2 text-sm hover:bg-gray-100">
              Cancel
            </button>
            <button type="submit" disabled={isSubmittingStructure} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-50">
              {isSubmittingStructure ? 'Saving...' : 'Create structure'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isBulkGenerateOpen} onClose={() => setIsBulkGenerateOpen(false)} title="Bulk Generate Invoices">
        <form onSubmit={handleBulkSubmit(onBulkGenerate)} className="mt-4 space-y-4">
          {structures.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              Create a fee category and fee structure before generating invoices.
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Class</label>
              <select {...registerBulk('class_id')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900">
                <option value="">Select a class...</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {bulkErrors.class_id && <p className="mt-1 text-xs text-red-500">{bulkErrors.class_id.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Fee Category</label>
              <select {...registerBulk('category_id')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900">
                <option value="">Select a category...</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {bulkErrors.category_id && <p className="mt-1 text-xs text-red-500">{bulkErrors.category_id.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Invoice Title</label>
            <input type="text" {...registerBulk('title')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" placeholder="e.g. Q1 Tuition Fee" />
            {bulkErrors.title && <p className="mt-1 text-xs text-red-500">{bulkErrors.title.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Academic Year</label>
              <input type="text" {...registerBulk('academic_year')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" placeholder="2023-2024" />
              {bulkErrors.academic_year && <p className="mt-1 text-xs text-red-500">{bulkErrors.academic_year.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Due Date</label>
              <Controller
                name="due_date"
                control={bulkControl}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
                    aria-invalid={Boolean(bulkErrors.due_date)}
                  />
                )}
              />
              {bulkErrors.due_date && <p className="mt-1 text-xs text-red-500">{bulkErrors.due_date.message}</p>}
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsBulkGenerateOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 rounded-xl">Cancel</button>
            <button type="submit" disabled={isSubmittingBulk || structures.length === 0} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:cursor-not-allowed disabled:opacity-50">
              {isSubmittingBulk ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isRecordPaymentOpen} onClose={() => setIsRecordPaymentOpen(false)} title="Record Payment">
        <form onSubmit={handlePaySubmit(onRecordPayment)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Amount Paid</label>
            <input
              type="number"
              step="0.01"
              max={selectedInvoice ? Number(selectedInvoice.total_amount) - Number(selectedInvoice.paid_amount) : undefined}
              {...registerPay('amount', { valueAsNumber: true })}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
              placeholder="0.00"
            />
            {payErrors.amount && <p className="mt-1 text-xs text-red-500">{payErrors.amount.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Payment Method</label>
            <select {...registerPay('payment_method')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900">
              <option value="">Select method...</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cheque">Cheque</option>
              <option value="card">Card</option>
            </select>
            {payErrors.payment_method && <p className="mt-1 text-xs text-red-500">{payErrors.payment_method.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Reference Number (Optional)</label>
            <input type="text" {...registerPay('reference_number')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" placeholder="Transaction ID, Cheque #, etc." />
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsRecordPaymentOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 rounded-xl">Cancel</button>
            <button type="submit" disabled={isSubmittingPay} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm">
              {isSubmittingPay ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
