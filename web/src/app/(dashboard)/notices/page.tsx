'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Loader2, Megaphone, Plus, Bell, Trash2 } from 'lucide-react';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const noticeSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  message: z.string().min(1, 'Message is required'),
  target_role: z.enum(['all', 'teacher', 'student', 'parent']),
  target_class_id: z.string().nullable().optional(),
});
type NoticeFormValues = z.infer<typeof noticeSchema>;

export default function NoticeBoardPage() {
  const [notices, setNotices] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<NoticeFormValues>({
    resolver: zodResolver(noticeSchema),
    defaultValues: { target_role: 'all' },
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/notifications/notices');
      setNotices(res.data);
    } catch (error) {
      console.error('Error fetching notices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const onSubmit = async (data: NoticeFormValues) => {
    try {
      await api.post('/notifications/broadcast', data);
      setIsModalOpen(false);
      reset();
      fetchData();
    } catch (error) {
      console.error('Error broadcasting notice:', error);
      alert('Failed to broadcast notice');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <Megaphone className="mr-3 h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Notice Board
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Broadcast announcements to students, teachers, and parents.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          New Notice
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        {isLoading ? (
          <div className="flex justify-center items-center py-16"><Loader2 className="animate-spin h-7 w-7 text-indigo-600" /></div>
        ) : notices.length === 0 ? (
          <div className="text-center py-16 text-gray-500 dark:text-gray-400">
            <Bell className="mx-auto h-10 w-10 opacity-30 mb-3" />
            <p className="text-sm font-medium">No notices published yet</p>
            <p className="text-xs mt-1">Click 'New Notice' to broadcast an announcement.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {notices.map(notice => (
              <div key={notice.id} className="p-4 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 dark:text-white">{notice.title}</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-300 mt-2 whitespace-pre-wrap">{notice.message}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2 text-xs">
                    <span className="text-gray-400">
                      {new Date(notice.created_at).toLocaleDateString()}
                    </span>
                    <span className="capitalize px-2 py-1 rounded-md bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 font-medium">
                      To: {notice.target_role || 'all'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Broadcast New Notice" maxWidth="max-w-xl">
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Notice Title</label>
            <input {...register('title')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border" placeholder="e.g. School Closed Tomorrow" />
            {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Message Content</label>
            <textarea {...register('message')} rows={4} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border" placeholder="Type the announcement here..." />
            {errors.message && <p className="mt-1 text-xs text-red-500">{errors.message.message}</p>}
          </div>
          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Target Audience</label>
              <select {...register('target_role')} className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 border">
                <option value="all">Everyone</option>
                <option value="student">Students Only</option>
                <option value="teacher">Teachers Only</option>
                <option value="parent">Parents Only</option>
              </select>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm flex items-center">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Broadcast Notice
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
