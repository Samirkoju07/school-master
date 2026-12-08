'use client';

import { useState, useEffect, useRef } from 'react';
import { api } from '@/lib/api';
import { Loader2, BookOpen, Search, Plus, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import Modal from '@/components/Modal';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import Link from 'next/link';
import DateCalendarInput from '@/components/DateCalendarInput';

const assignmentSchema = z.object({
  class_id: z.string().min(1, 'Class is required'),
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  max_score: z.number().min(1),
  due_date: z.string().min(1, 'Due date is required'),
});

type AssignmentFormValues = z.infer<typeof assignmentSchema>;

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AssignmentFormValues>({
    resolver: zodResolver(assignmentSchema),
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [assignRes, classesRes] = await Promise.all([
        api.get('/assignments').catch(() => ({ data: [] })),
        api.get('/org/classes'),
      ]);
      setAssignments(assignRes.data);
      setClasses(classesRes.data);
    } catch (e) {
      console.error('Failed to load assignments', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selected = Array.from(e.target.files);
      if (files.length + selected.length > 5) {
        alert('Maximum 5 files allowed.');
        return;
      }
      setFiles(prev => [...prev, ...selected]);
    }
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
  };

  const onCreateSubmit = async (data: AssignmentFormValues) => {
    try {
      const res = await api.post('/assignments', {
        ...data,
        due_date: new Date(data.due_date).toISOString(),
      });
      const assignmentId = res.data.id;
      
      if (files.length > 0) {
        const formData = new FormData();
        files.forEach(f => formData.append('files', f));
        await api.post(`/assignments/${assignmentId}/attachments`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }
      
      setIsCreateOpen(false);
      reset();
      setFiles([]);
      fetchData();
    } catch (error) {
      console.error('Error creating assignment', error);
      alert('Failed to create assignment');
    }
  };

  const filtered = assignments.filter(a => {
    const matchesClass = !selectedClass || a.class_id === selectedClass;
    const matchesSearch = !search || a.title.toLowerCase().includes(search.toLowerCase());
    return matchesClass && matchesSearch;
  });

  const getStatusInfo = (assignment: any) => {
    const now = new Date();
    const due = new Date(assignment.due_date);
    const diff = due.getTime() - now.getTime();
    const hoursLeft = diff / (1000 * 60 * 60);
    
    if (hoursLeft < 0) return { label: 'Overdue', color: 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20', icon: AlertCircle };
    if (hoursLeft < 24) return { label: 'Due Soon', color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20', icon: Clock };
    return { label: 'Active', color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20', icon: CheckCircle2 };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <BookOpen className="mr-3 h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Assignments Overview
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Monitor and manage assignments across the school.
          </p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Create Assignment
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search assignments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 text-sm"
            />
          </div>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2.5 text-sm focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Classes</option>
            {classes.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Assignments', value: assignments.length, color: 'indigo' },
          { label: 'Active', value: assignments.filter(a => new Date(a.due_date) > new Date()).length, color: 'emerald' },
          { label: 'Overdue', value: assignments.filter(a => new Date(a.due_date) < new Date()).length, color: 'red' },
        ].map(stat => (
          <div key={stat.label} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-5">
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center items-center py-16">
            <Loader2 className="animate-spin h-7 w-7 text-indigo-600" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-gray-500 dark:text-gray-400">
            <BookOpen className="mx-auto h-10 w-10 opacity-30 mb-3" />
            <p className="text-sm font-medium">No assignments found</p>
            <p className="text-xs mt-1">Create an assignment to get started.</p>
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="py-3.5 pl-6 pr-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Title</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Class</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Max Score</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Due Date</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {filtered.map(assignment => {
                const status = getStatusInfo(assignment);
                const StatusIcon = status.icon;
                const cls = classes.find(c => c.id === assignment.class_id);
                return (
                  <tr key={assignment.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                    <td className="py-4 pl-6 pr-3 text-sm font-semibold text-gray-900 dark:text-white">
                      <Link href={`/assignments/${assignment.id}`} className="hover:underline">
                        {assignment.title}
                      </Link>
                      {assignment.description && (
                        <p className="text-xs font-normal text-gray-500 mt-0.5 truncate max-w-xs">{assignment.description}</p>
                      )}
                    </td>
                    <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-300">{cls?.name || '—'}</td>
                    <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-300">{assignment.max_score}</td>
                    <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-300">
                      {new Date(assignment.due_date).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="px-3 py-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${status.color}`}>
                        <StatusIcon className="h-3 w-3" />
                        {status.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Create Assignment">
        <form onSubmit={handleSubmit(onCreateSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Title</label>
            <input {...register('title')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border" />
            {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Class</label>
            <select {...register('class_id')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border">
              <option value="">Select Class</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {errors.class_id && <p className="mt-1 text-xs text-red-500">{errors.class_id.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
            <textarea {...register('description')} rows={3} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Max Score</label>
              <input type="number" {...register('max_score', { valueAsNumber: true })} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border" />
              {errors.max_score && <p className="mt-1 text-xs text-red-500">{errors.max_score.message}</p>}
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Due Date</label>
              <Controller
                name="due_date"
                control={control}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    dateTime
                    className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border"
                    aria-invalid={Boolean(errors.due_date)}
                  />
                )}
              />
              {errors.due_date && <p className="mt-1 text-xs text-red-500">{errors.due_date.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Attachments (Max 5 files, 10MB each)</label>
            <div className="mt-2">
              <input type="file" multiple onChange={handleFileChange} ref={fileInputRef} className="hidden" />
              <button type="button" onClick={() => fileInputRef.current?.click()} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700">
                Browse Files
              </button>
            </div>
            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((file, idx) => (
                  <li key={idx} className="flex items-center justify-between text-sm bg-gray-50 dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-700">
                    <span className="truncate max-w-[80%]">{file.name}</span>
                    <button type="button" onClick={() => removeFile(idx)} className="text-red-500 hover:text-red-700 text-xs font-semibold">Remove</button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsCreateOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm flex items-center">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create Assignment
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
