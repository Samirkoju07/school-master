'use client';

import { useState, useEffect, use } from 'react';
import { api } from '@/lib/api';
import { Loader2, Plus, ArrowLeft, Save, Edit2, Trash2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import Link from 'next/link';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const subjectSchema = z.object({
  subject_id: z.string().min(1, 'Subject is required'),
  max_marks: z.number().min(1),
  pass_marks: z.number().min(0),
  credit_hours: z.number().min(0),
});
type SubjectFormValues = z.infer<typeof subjectSchema>;

export default function ExamDetailsPage({ params }: { params: Promise<{ examId: string }> }) {
  const resolvedParams = use(params);
  const examId = resolvedParams.examId;
  const [exam, setExam] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [masterSubjects, setMasterSubjects] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectSchema),
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [examRes, subjectsRes, masterSubRes] = await Promise.all([
        api.get(`/exams/${examId}`),
        api.get(`/exams/${examId}/subjects`),
        api.get(`/org/subjects`),
      ]);
      setExam(examRes.data);
      setSubjects(subjectsRes.data);
      setMasterSubjects(masterSubRes.data);
      
      if (examRes.data.class_id) {
        const studentsRes = await api.get(`/org/students?class_id=${examRes.data.class_id}`);
        setStudents(studentsRes.data);
      }
    } catch (error) {
      console.error('Error fetching exam details:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [examId]);

  const onAddSubject = async (data: SubjectFormValues) => {
    try {
      await api.post(`/exams/${examId}/subjects`, data);
      setIsAddSubjectOpen(false);
      reset();
      fetchData();
    } catch (error) {
      console.error('Error adding subject:', error);
      alert('Failed to add subject');
    }
  };

  const handleDeleteSubject = async (subjectId: string, subjectName: string) => {
    if (!window.confirm(`Are you sure you want to remove ${subjectName} from this exam?`)) return;
    try {
      await api.delete(`/exams/${examId}/subjects/${subjectId}`);
      setSubjects(subjects.filter(s => s.id !== subjectId));
      if (selectedSubject === subjectId) {
        setSelectedSubject(null);
      }
    } catch (error) {
      console.error('Error deleting subject:', error);
      alert('Failed to delete subject');
    }
  };


  if (isLoading) {
    return <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin h-8 w-8 text-indigo-600" /></div>;
  }

  if (!exam) return <div>Exam not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/exams" className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
          <ArrowLeft className="h-5 w-5 text-gray-500" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{exam.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Manage subjects and build question papers.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Subjects List */}
        <div className="lg:col-span-1 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-900 dark:text-white">Subjects</h2>
            <button onClick={() => setIsAddSubjectOpen(true)} className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-indigo-600 dark:text-indigo-400">
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <div className="space-y-2">
            {subjects.length === 0 ? (
              <p className="text-sm text-gray-500 italic">No subjects added.</p>
            ) : (
              subjects.map(sub => (
                <div 
                  key={sub.id}
                  className={`group flex items-center justify-between w-full px-3 py-2 rounded-xl text-sm transition-colors ${
                    selectedSubject === sub.id
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300 font-medium'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  <button
                    onClick={() => setSelectedSubject(sub.id)}
                    className="flex-1 text-left"
                  >
                    {sub.subject?.name || sub.subject_name || 'Unnamed Subject'}
                  </button>
                  <button
                    onClick={() => handleDeleteSubject(sub.id, sub.subject?.name || sub.subject_name || 'Unnamed Subject')}
                    className={`p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/30 dark:hover:text-red-400 ${selectedSubject === sub.id ? 'opacity-100 text-indigo-400 hover:text-red-600' : 'text-gray-400'}`}
                    title="Remove subject"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Question Paper Banner */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl shadow-sm p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl font-bold mb-2">Results & Grading</h2>
              <p className="text-indigo-100 max-w-lg">
                Looking to enter marks, view the master ledger, or publish student transcripts?
                We've moved all grading workflows to the dedicated Results Dashboard.
              </p>
            </div>
            <Link
              href="/results"
              className="whitespace-nowrap px-6 py-3 bg-white text-indigo-600 font-bold rounded-xl shadow-sm hover:bg-indigo-50 transition-colors"
            >
              Go to Results
            </Link>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 flex flex-col items-center justify-center h-64 text-center">
            {!selectedSubject ? (
              <>
                <Edit2 className="h-12 w-12 text-gray-300 dark:text-gray-600 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">Select a Subject</h3>
                <p className="text-gray-500 mt-1 max-w-sm">Select a subject from the list to build or view its Question Paper.</p>
              </>
            ) : (
              <>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
                  {subjects.find(s => s.id === selectedSubject)?.subject?.name || subjects.find(s => s.id === selectedSubject)?.subject_name}
                </h3>
                <Link
                  href={`/exams/${examId}/subjects/${selectedSubject}/paper`}
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-500 transition-colors"
                >
                  Open Question Paper Builder
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <Modal isOpen={isAddSubjectOpen} onClose={() => setIsAddSubjectOpen(false)} title="Add Subject">
        <form onSubmit={handleSubmit(onAddSubject)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Subject</label>
            <select {...register('subject_id')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900">
              <option value="">Select a subject...</option>
              {masterSubjects.map(ms => (
                <option key={ms.id} value={ms.id}>{ms.name} {ms.code ? `(${ms.code})` : ''}</option>
              ))}
            </select>
            {errors.subject_id && <p className="mt-1 text-xs text-red-500">{errors.subject_id.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Max Marks</label>
              <input type="number" {...register('max_marks', { valueAsNumber: true })} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" />
              {errors.max_marks && <p className="mt-1 text-xs text-red-500">{errors.max_marks.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Pass Marks</label>
              <input type="number" {...register('pass_marks', { valueAsNumber: true })} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" />
              {errors.pass_marks && <p className="mt-1 text-xs text-red-500">{errors.pass_marks.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Credit / Study Hours</label>
            <input type="number" step="0.5" {...register('credit_hours', { valueAsNumber: true })} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" placeholder="e.g. 4.0" />
            <p className="mt-1 text-xs text-gray-500">Will be shown on the report card.</p>
            {errors.credit_hours && <p className="mt-1 text-xs text-red-500">{errors.credit_hours.message}</p>}
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsAddSubjectOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 rounded-xl">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm">
              {isSubmitting ? 'Adding...' : 'Add Subject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
