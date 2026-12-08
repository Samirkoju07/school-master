'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Search, Loader2, Calendar as CalendarIcon, Download } from 'lucide-react';
import * as z from 'zod';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import DateCalendarInput from '@/components/DateCalendarInput';

const formSchema = z.object({
  class_id: z.string().min(1, 'Class is required'),
  date: z.string().min(1, 'Date is required'),
});

export default function ReportsPage() {
  const [classes, setClasses] = useState<any[]>([]);
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  
  const [reportData, setReportData] = useState<any>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      class_id: '',
      date: new Date().toISOString().split('T')[0],
    },
  });

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const res = await api.get('/org/classes');
        setClasses(res.data);
      } catch (err) {
        console.error('Failed to load classes', err);
      } finally {
        setIsLoadingClasses(false);
      }
    };
    fetchClasses();
  }, []);

  const onSubmit = async (data: any) => {
    const date = data.date;
    setIsLoadingReport(true);
    setReportData(null);
    try {
      // First, get the summary to check if a session exists
      const summaryRes = await api.get(`/attendance/summary?class_id=${data.class_id}&date=${date}`);
      
      // Get the session records
      const sessionsRes = await api.get(`/attendance/sessions?class_id=${data.class_id}&date=${date}`);
      
      if (sessionsRes.data.length > 0) {
        const sessionId = sessionsRes.data[0].id;
        const recordsRes = await api.get(`/attendance/sessions/${sessionId}/records`);
        
        // Also fetch students to map names
        const studentsRes = await api.get(`/org/students?class_id=${data.class_id}`);
        
        setReportData({
          summary: summaryRes.data,
          records: recordsRes.data,
          students: studentsRes.data,
        });
      } else {
         setReportData({ empty: true });
      }
    } catch (err: any) {
      if (err.response?.status === 404) {
        setReportData({ empty: true });
      } else {
        console.error('Failed to load report', err);
        alert('Failed to generate report.');
      }
    } finally {
      setIsLoadingReport(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Daily Attendance Report</h1>
      </div>

      <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Select Class</label>
            <select
              {...register('class_id')}
              disabled={isLoadingClasses}
              className="block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
            >
              <option value="">Select a class...</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.grade}/{c.section})
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Date</label>
            <Controller
              name="date"
              control={control}
              render={({ field }) => (
                <DateCalendarInput
                  {...field}
                  value={field.value || ''}
                  className="block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 border"
                  aria-invalid={Boolean(errors.date)}
                />
              )}
            />
            {errors.date && <p className="mt-1 text-xs text-red-500">{errors.date.message}</p>}
          </div>
          <button
            type="submit"
            disabled={isLoadingReport}
            className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors disabled:opacity-50"
          >
            {isLoadingReport ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
            Generate
          </button>
        </form>
      </div>

      {reportData && (
        <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          {reportData.empty ? (
            <div className="p-12 text-center text-gray-500 dark:text-gray-400">
              <CalendarIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p className="text-lg font-medium text-gray-900 dark:text-white">No Attendance Found</p>
              <p className="text-sm mt-1">There is no finalized attendance session for this class on this date.</p>
            </div>
          ) : (
            <>
              {/* Summary Header */}
              <div className="p-6 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex gap-6">
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Total</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{reportData.summary.total_students}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Present</p>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400">{reportData.summary.present}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Absent</p>
                    <p className="text-2xl font-bold text-red-600 dark:text-red-400">{reportData.summary.absent}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">Rate</p>
                    <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{reportData.summary.percentage}%</p>
                  </div>
                </div>
                <button className="inline-flex items-center text-sm font-medium text-gray-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 bg-white dark:bg-gray-800 shadow-sm">
                  <Download className="mr-2 h-4 w-4" /> Export CSV
                </button>
              </div>

              {/* Records Table */}
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-white dark:bg-gray-800">
                    <tr>
                      <th className="py-3.5 pl-6 pr-3 text-left text-xs font-semibold text-gray-900 dark:text-gray-300">Student Name</th>
                      <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-900 dark:text-gray-300">Roll No.</th>
                      <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-900 dark:text-gray-300">Status</th>
                      <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-900 dark:text-gray-300">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                    {reportData.records.map((record: any) => {
                      const student = reportData.students.find((s: any) => s.id === record.student_id);
                      return (
                        <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                          <td className="whitespace-nowrap py-4 pl-6 pr-3 text-sm font-medium text-gray-900 dark:text-white">
                            {student ? `${student.first_name} ${student.last_name}` : 'Unknown'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                            {student?.roll_number}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                              ${record.status === 'present' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' : ''}
                              ${record.status === 'absent' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' : ''}
                              ${record.status === 'late' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' : ''}
                              ${record.status === 'excused' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' : ''}
                            `}>
                              {record.status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                            {record.note || '-'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
