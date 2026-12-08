'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Loader2, Pencil, Trash2, Book } from 'lucide-react';

const subjectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().optional().or(z.literal('')),
  is_active: z.boolean(),
});

type SubjectFormValues = z.infer<typeof subjectSchema>;

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<any | null>(null);
  
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<SubjectFormValues>({ 
    resolver: zodResolver(subjectSchema),
    defaultValues: { is_active: true }
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/org/subjects');
      setSubjects(res.data);
    } catch (error) {
      console.error('Error fetching subjects:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const openCreate = () => {
    setEditingSubject(null);
    reset({ name: '', code: '', is_active: true });
    setIsModalOpen(true);
  };

  const openEdit = (subject: any) => {
    setEditingSubject(subject);
    reset({
      name: subject.name,
      code: subject.code || '',
      is_active: subject.is_active ?? true,
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: SubjectFormValues) => {
    try {
      const payload = Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v === '' ? undefined : v])
      );
      if (editingSubject) {
        await api.patch(`/org/subjects/${editingSubject.id}`, payload);
      } else {
        await api.post('/org/subjects', payload);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error saving subject', error);
      alert('Failed to save subject.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/org/subjects/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      alert('Failed to delete subject. It might be assigned to a teacher or exam.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <Book className="mr-3 h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Master Subjects
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage the centralized list of subjects for your organization.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Add Subject
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
          <thead className="bg-gray-50 dark:bg-gray-900/50">
            <tr>
              <th className="py-3.5 pl-6 pr-3 text-left text-xs font-semibold text-gray-500 uppercase">Subject Name</th>
              <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase">Code</th>
              <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
              <th className="px-3 py-3.5 text-right text-xs font-semibold text-gray-500 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {isLoading ? (
              <tr>
                <td colSpan={3} className="py-10 text-center">
                  <Loader2 className="animate-spin h-6 w-6 text-indigo-600 mx-auto" />
                </td>
              </tr>
            ) : subjects.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-12 text-center text-gray-500">No subjects found.</td>
              </tr>
            ) : (
              subjects.map(sub => (
                <tr key={sub.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                  <td className="py-4 pl-6 pr-3 text-sm font-semibold text-gray-900 dark:text-white">{sub.name}</td>
                  <td className="px-3 py-4 text-sm text-gray-600 dark:text-gray-400">{sub.code || '—'}</td>
                  <td className="px-3 py-4 text-sm">
                    {sub.is_active ? (
                      <span className="inline-flex items-center rounded-full bg-green-50 dark:bg-green-900/20 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-4 text-sm text-right">
                    <button onClick={() => openEdit(sub)} className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 mr-2"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => setDeleteTarget(sub)} className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"><Trash2 className="h-4 w-4" /></button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingSubject ? 'Edit Subject' : 'Add Subject'}>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Name *</label>
            <input {...register('name')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm" placeholder="e.g. Mathematics" />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Code</label>
            <input {...register('code')} className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm" placeholder="e.g. MAT101" />
          </div>
          <div>
            <label className="flex items-center space-x-2 text-sm font-medium text-gray-700 dark:text-gray-300">
              <input type="checkbox" {...register('is_active')} className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500" />
              <span>Is Active</span>
            </label>
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 rounded-xl">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl flex items-center">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Subject" maxWidth="max-w-sm">
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-600">Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?</p>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm hover:bg-gray-100 rounded-xl">Cancel</button>
            <button onClick={confirmDelete} disabled={isDeleting} className="px-4 py-2 text-sm text-white bg-red-600 hover:bg-red-700 rounded-xl flex items-center">
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
