'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Search, Loader2, Pencil, Key, Link as LinkIcon, UserCheck, UserX, RefreshCw } from 'lucide-react';

const parentSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
});

const linkSchema = z.object({
  student_id: z.string().min(1, 'Student is required'),
  relationship: z.string().min(1, 'Relationship is required'),
});

type ParentFormValues = z.infer<typeof parentSchema>;
type LinkFormValues = z.infer<typeof linkSchema>;

interface ParentListRow {
  id: string;
  first_name: string;
  last_name: string;
  email?: string | null;
  phone?: string | null;
  user_id?: string | null;
  is_active: boolean;
  source: 'parent' | 'student-guardian';
  student_names: string[];
}

interface StudentContact {
  id: string;
  first_name: string;
  last_name: string;
  guardian_name?: string | null;
  guardian_email?: string | null;
  guardian_phone?: string | null;
}

export default function ParentsPage() {
  const [parents, setParents] = useState<ParentListRow[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [isCredsModalOpen, setIsCredsModalOpen] = useState(false);
  
  const [editingParent, setEditingParent] = useState<any | null>(null);
  const [linkingParent, setLinkingParent] = useState<any | null>(null);
  const [credentials, setCredentials] = useState<any | null>(null);
  
  const [search, setSearch] = useState('');
  const [apiError, setApiError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ParentFormValues>({ resolver: zodResolver(parentSchema) });

  const {
    register: registerLink,
    handleSubmit: handleLinkSubmit,
    reset: resetLink,
    formState: { errors: linkErrors, isSubmitting: isLinking },
  } = useForm<LinkFormValues>({ resolver: zodResolver(linkSchema) });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [parentsRes, studentsRes] = await Promise.all([
        api.get<Array<Omit<ParentListRow, 'source' | 'student_names'>>>('/org/parents'),
        api.get<StudentContact[]>('/org/students'),
      ]);

      const parentRows: ParentListRow[] = parentsRes.data.map((parent) => ({
        ...parent,
        source: 'parent',
        student_names: [],
      }));
      const studentRows = studentsRes.data;
      const guardianRows: ParentListRow[] = [];

      for (const student of studentRows) {
        const guardianName = student.guardian_name?.trim();
        if (!guardianName) continue;

        const studentName = `${student.first_name} ${student.last_name}`.trim();
        guardianRows.push({
          id: `student-guardian-${student.id}`,
          first_name: guardianName,
          last_name: '',
          email: student.guardian_email,
          phone: student.guardian_phone,
          user_id: null,
          is_active: true,
          source: 'student-guardian',
          student_names: [studentName],
        });
      }

      setParents([...parentRows, ...guardianRows]);
      setStudents(studentRows);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const openCreate = () => {
    setEditingParent(null);
    setApiError('');
    reset({ first_name: '', last_name: '', email: '', phone: '' });
    setIsModalOpen(true);
  };

  const openEdit = (parent: any) => {
    setEditingParent(parent);
    setApiError('');
    reset({
      first_name: parent.first_name,
      last_name: parent.last_name,
      email: parent.email || '',
      phone: parent.phone || '',
    });
    setIsModalOpen(true);
  };

  const openLink = (parent: any) => {
    setLinkingParent(parent);
    setApiError('');
    resetLink({ student_id: '', relationship: 'Guardian' });
    setIsLinkModalOpen(true);
  };

  const handleCreateLogin = async (parent: any) => {
    try {
      const res = await api.post(`/org/parents/${parent.id}/create-login`);
      setCredentials(res.data);
      setIsCredsModalOpen(true);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to create login');
    }
  };

  const handleResetPassword = async (parent: any) => {
    if (!confirm(`Are you sure you want to reset the password for ${parent.first_name}?`)) return;
    try {
      const res = await api.post(`/org/parents/${parent.id}/reset-password`);
      setCredentials(res.data);
      setIsCredsModalOpen(true);
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to reset password');
    }
  };

  const onSubmit = async (data: ParentFormValues) => {
    setApiError('');
    try {
      const payload = Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v === '' ? undefined : v])
      );
      if (editingParent) {
        await api.patch(`/org/parents/${editingParent.id}`, payload);
      } else {
        await api.post('/org/parents', payload);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error: any) {
      setApiError(error.response?.data?.detail || 'Failed to save parent.');
    }
  };

  const onLinkSubmit = async (data: LinkFormValues) => {
    setApiError('');
    try {
      await api.post(`/org/parents/${linkingParent.id}/link-student`, data);
      setIsLinkModalOpen(false);
      alert('Student linked successfully!');
      fetchData();
    } catch (error: any) {
      setApiError(error.response?.data?.detail || 'Failed to link student.');
    }
  };

  const filteredParents = parents.filter(
    (p) =>
      p.first_name.toLowerCase().includes(search.toLowerCase()) ||
      p.last_name.toLowerCase().includes(search.toLowerCase()) ||
      (p.email || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.phone || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Parents & Guardians</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Manage parent records, link students, and issue login credentials.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Add Parent
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="relative max-w-md">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="block w-full rounded-xl border-0 py-2.5 pl-10 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm dark:bg-gray-900 dark:text-white dark:ring-gray-700"
              placeholder="Search parents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider sm:pl-6">Name</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Student(s)</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                <th className="relative py-3.5 pl-3 pr-4 sm:pr-6"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center">
                    <Loader2 className="animate-spin h-6 w-6 text-indigo-600 mx-auto" />
                  </td>
                </tr>
              ) : filteredParents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-500">
                    No parents found.
                  </td>
                </tr>
              ) : (
                filteredParents.map((parent) => (
                  <tr key={parent.id} className="hover:bg-gray-50 dark:hover:bg-gray-750">
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 dark:text-white sm:pl-6">
                      {parent.first_name} {parent.last_name}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                      {parent.email && <div>{parent.email}</div>}
                      {parent.phone && <div className="text-xs mt-0.5">{parent.phone}</div>}
                      {!parent.email && !parent.phone && <div>—</div>}
                    </td>
                    <td className="px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                      {parent.student_names.length ? parent.student_names.join(', ') : '—'}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm">
                      {parent.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 dark:bg-green-900/20 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                          <UserCheck className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-xs font-medium text-gray-500 dark:text-gray-400">
                          <UserX className="h-3 w-3" /> Inactive
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm sm:pr-6">
                      {parent.source === 'parent' && <div className="flex items-center justify-end gap-2">
                        <button onClick={() => openLink(parent)} className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-900/20 transition-colors" title="Link Student">
                          <LinkIcon className="h-4 w-4" />
                        </button>
                        {!parent.user_id ? (
                          <button
                            onClick={() => handleCreateLogin(parent)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                            title="Create Login"
                          >
                            <Key className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleResetPassword(parent)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                            title="Reset Password"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </button>
                        )}
                        <button onClick={() => openEdit(parent)} className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors" title="Edit">
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingParent ? 'Edit Parent' : 'Add Parent'}>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          {apiError && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">{apiError}</p>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">First Name *</label>
              <input {...register('first_name')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
              {errors.first_name && <p className="mt-1 text-xs text-red-500">{errors.first_name.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Last Name *</label>
              <input {...register('last_name')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
              {errors.last_name && <p className="mt-1 text-xs text-red-500">{errors.last_name.message}</p>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
            <input type="email" {...register('email')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
            {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Phone</label>
            <input {...register('phone')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save Parent
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isLinkModalOpen} onClose={() => setIsLinkModalOpen(false)} title="Link Student to Parent">
        <form onSubmit={handleLinkSubmit(onLinkSubmit)} className="mt-4 space-y-4">
          {apiError && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">{apiError}</p>}
          <p className="text-sm text-gray-600 dark:text-gray-400">Select a student to link to <strong>{linkingParent?.first_name} {linkingParent?.last_name}</strong>.</p>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Student *</label>
            <select {...registerLink('student_id')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white">
              <option value="">Select Student...</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.first_name} {s.last_name} ({s.admission_number})</option>)}
            </select>
            {linkErrors.student_id && <p className="mt-1 text-xs text-red-500">{linkErrors.student_id.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Relationship *</label>
            <select {...registerLink('relationship')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white">
              <option value="Mother">Mother</option>
              <option value="Father">Father</option>
              <option value="Guardian">Guardian</option>
            </select>
            {linkErrors.relationship && <p className="mt-1 text-xs text-red-500">{linkErrors.relationship.message}</p>}
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={() => setIsLinkModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl">Cancel</button>
            <button type="submit" disabled={isLinking} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm flex items-center">
              {isLinking && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Link Student
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isCredsModalOpen} onClose={() => setIsCredsModalOpen(false)} title="Login Credentials Generated">
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Login account has been created successfully. Please share these credentials securely. They will only be shown once.
          </p>
          <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="mb-2">
              <span className="text-xs text-gray-500 uppercase font-semibold">Email (Username)</span>
              <p className="font-mono text-sm font-bold text-gray-900 dark:text-white">{credentials?.email}</p>
            </div>
            <div>
              <span className="text-xs text-gray-500 uppercase font-semibold">Temporary Password</span>
              <p className="font-mono text-lg font-bold text-indigo-600 dark:text-indigo-400 tracking-wider">
                {credentials?.temp_password}
              </p>
            </div>
          </div>
          <div className="mt-6 flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
            <button onClick={() => setIsCredsModalOpen(false)} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm">
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
