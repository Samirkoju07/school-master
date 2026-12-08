'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Loader2, Plus, FileText, CheckCircle, ChevronRight, X } from 'lucide-react';
import Modal from '@/components/Modal';
import { Controller, useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import DateCalendarInput from '@/components/DateCalendarInput';

const examSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    exam_type: z.string().min(1, 'Type is required'),
    academic_session_id: z.string().min(1, 'Academic Session is required'),
    class_id: z.string().min(1, 'Class is required'),
    start_date: z.string().min(1, 'Start Date is required'),
    end_date: z.string().min(1, 'End Date is required'),
  })
  .superRefine((data, context) => {
    if (data.start_date && data.end_date && data.end_date < data.start_date) {
      context.addIssue({
        code: 'custom',
        path: ['end_date'],
        message: 'End Date must be on or after Start Date.',
      });
    }
  });

const subjectSchema = z.object({
  subject_name: z.string().min(1, 'Subject name is required'),
  max_marks: z.number().min(1),
  pass_marks: z.number().min(0),
});

type ExamFormValues = z.infer<typeof examSchema>;
type SubjectFormValues = z.infer<typeof subjectSchema>;

export default function ExamsPage() {
  const [exams, setExams] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modals
  const [isCreateExamOpen, setIsCreateExamOpen] = useState(false);
  const [selectedExam, setSelectedExam] = useState<any>(null);

  const {
    register: registerExam,
    handleSubmit: handleExamSubmit,
    reset: resetExamForm,
    control: examControl,
    watch: watchExam,
    formState: { errors: examErrors, isSubmitting: isSubmittingExam },
  } = useForm<ExamFormValues>({ resolver: zodResolver(examSchema) });
  const startDate = watchExam('start_date');

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [examsRes, classesRes, sessionsRes] = await Promise.all([
        api.get('/exams'),
        api.get('/org/classes'),
        api.get('/org/academic-sessions'),
      ]);
      setExams(examsRes.data);
      setClasses(classesRes.data);
      setSessions(sessionsRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const onExamSubmit = async (data: ExamFormValues) => {
    try {
      await api.post('/exams', data);
      setIsCreateExamOpen(false);
      resetExamForm();
      fetchData();
    } catch (error) {
      console.error('Error creating exam:', error);
      alert('Failed to create exam');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Exams & Results</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Manage exams, subjects, and enter student marks.</p>
        </div>
        <button
          onClick={() => setIsCreateExamOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Create Exam
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center items-center py-16">
            <Loader2 className="animate-spin h-7 w-7 text-indigo-600" />
          </div>
        ) : exams.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500 dark:text-gray-400">
            <FileText className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm font-medium">No exams found</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="py-3.5 pl-6 pr-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Title</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Type</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Class</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Dates</th>
                <th className="px-3 py-3.5 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {exams.map(exam => {
                const cls = classes.find(c => c.id === exam.class_id);
                return (
                  <tr key={exam.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                    <td className="py-4 pl-6 pr-3 text-sm font-semibold text-gray-900 dark:text-white">{exam.title}</td>
                    <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-300">{exam.exam_type}</td>
                    <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-300">{cls?.name || '—'}</td>
                    <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-300">
                      {new Date(exam.start_date).toLocaleDateString()} - {new Date(exam.end_date).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-4 text-sm text-right">
                      <a href={`/exams/${exam.id}`} className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm">
                        Manage Subjects & Marks
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Modal isOpen={isCreateExamOpen} onClose={() => setIsCreateExamOpen(false)} title="Create Exam">
        <form onSubmit={handleExamSubmit(onExamSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Title</label>
            <input {...registerExam('title')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border" placeholder="e.g. Mid Term Examination" />
            {examErrors.title && <p className="mt-1 text-xs text-red-500">{examErrors.title.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Exam Type</label>
              <select {...registerExam('exam_type')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border">
                <option value="">Select Type</option>
                <option value="Term">Term</option>
                <option value="Final">Final</option>
                <option value="Unit Test">Unit Test</option>
                <option value="Mock">Mock</option>
              </select>
              {examErrors.exam_type && <p className="mt-1 text-xs text-red-500">{examErrors.exam_type.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Academic Session</label>
              <select {...registerExam('academic_session_id')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border">
                <option value="">Select Session...</option>
                {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              {examErrors.academic_session_id && <p className="mt-1 text-xs text-red-500">{examErrors.academic_session_id.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Class</label>
            <select {...registerExam('class_id')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border">
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {examErrors.class_id && <p className="mt-1 text-xs text-red-500">{examErrors.class_id.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Start Date</label>
              <Controller
                name="start_date"
                control={examControl}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border"
                    aria-invalid={Boolean(examErrors.start_date)}
                  />
                )}
              />
              {examErrors.start_date && <p className="mt-1 text-xs text-red-500">{examErrors.start_date.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">End Date</label>
              <Controller
                name="end_date"
                control={examControl}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    minDate={startDate || undefined}
                    className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border"
                    aria-invalid={Boolean(examErrors.end_date)}
                  />
                )}
              />
              {examErrors.end_date && <p className="mt-1 text-xs text-red-500">{examErrors.end_date.message}</p>}
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsCreateExamOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors">Cancel</button>
            <button type="submit" disabled={isSubmittingExam} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center transition-colors">
              {isSubmittingExam && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create Exam
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
