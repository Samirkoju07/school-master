'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Search, Loader2, Pencil, Trash2, UserCheck, UserX, Key, RefreshCw, IdCard } from 'lucide-react';
import { FileUpload } from '@/components/FileUpload';
import DateCalendarInput from '@/components/DateCalendarInput';

const studentSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional().or(z.literal('')),
  date_of_birth: z
    .string()
    .optional()
    .or(z.literal(''))
    .refine((value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value), 'Use a four-digit year (for example, 05/01/2021).'),
  gender: z.string().optional().or(z.literal('')),
  roll_number: z.string().optional().or(z.literal('')),
  guardian_name: z.string().min(1, 'Guardian name is required'),
  guardian_phone: z.string().min(1, 'Guardian phone is required'),
  guardian_email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional().or(z.literal('')),
  class_id: z.string().optional(),
  blood_group: z.string().optional().or(z.literal('')),
  emergency_contact: z.string().optional().or(z.literal('')),
  photo_url: z.string().url('Invalid URL').optional().or(z.literal('')),
});

type StudentFormValues = z.infer<typeof studentSchema>;

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [apiError, setApiError] = useState('');

  const [isCredsModalOpen, setIsCredsModalOpen] = useState(false);
  const [credentials, setCredentials] = useState<any>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [studentsRes, classesRes] = await Promise.all([
        api.get('/org/students'),
        api.get('/org/classes'),
      ]);
      setStudents(studentsRes.data);
      setClasses(classesRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const openCreate = () => {
    setEditingStudent(null);
    setApiError('');
    reset({
      first_name: '', last_name: '', email: '', phone: '',
      date_of_birth: '', gender: '', roll_number: '',
      guardian_name: '', guardian_phone: '', guardian_email: '', address: '', class_id: '',
      blood_group: '', emergency_contact: '', photo_url: ''
    });
    setIsModalOpen(true);
  };

  const openEdit = (student: any) => {
    setEditingStudent(student);
    setApiError('');
    reset({
      first_name: student.first_name,
      last_name: student.last_name,
      email: student.email || '',
      phone: student.phone || '',
      date_of_birth: student.date_of_birth || '',
      gender: student.gender || '',
      // Preserve existing roll number; fallback to empty string if missing
      roll_number: student.roll_number ?? '',
      guardian_name: student.guardian_name,
      guardian_phone: student.guardian_phone,
      guardian_email: student.guardian_email || '',
      address: student.address || '',
      // Ensure class_id is a string for the <select> component
      class_id: student.class_id ? String(student.class_id) : '',
      blood_group: student.blood_group || '',
      emergency_contact: student.emergency_contact || '',
      photo_url: student.photo_url || ''
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingStudent(null);
    setApiError('');
  };

  const closeCredsModal = () => {
    setIsCredsModalOpen(false);
    setCredentials(null);
  };

  const handleCreateLogin = async (student: any) => {
    try {
      const res = await api.post(`/org/students/${student.id}/create-login`);
      setCredentials(res.data);
      setIsCredsModalOpen(true);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to create login');
    }
  };

  const handleResetPassword = async (student: any) => {
    if (!confirm(`Are you sure you want to reset the password for ${student.first_name}?`)) return;
    try {
      const res = await api.post(`/org/students/${student.id}/reset-password`);
      setCredentials(res.data);
      setIsCredsModalOpen(true);
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to reset password');
    }
  };

  const onSubmit = async (data: StudentFormValues) => {
    setApiError('');
    try {
      const payload: any = Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v === '' ? undefined : v])
      );
      if (editingStudent) {
        await api.patch(`/org/students/${editingStudent.id}`, payload);
      } else {
        const selectedClass = classes.find(c => c.id === data.class_id);
        payload.academic_session_id = selectedClass?.academic_session_id;
        await api.post('/org/students', payload);
      }
      closeModal();
      fetchData();
    } catch (error: any) {
      setApiError(error.response?.data?.detail || 'Failed to save student.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/org/students/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchData();
    } catch {
      alert('Failed to delete student.');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredStudents = students.filter(
    (s) =>
      s.first_name.toLowerCase().includes(search.toLowerCase()) ||
      s.last_name.toLowerCase().includes(search.toLowerCase()) ||
      (s.admission_number || '').includes(search)
  );

  const className = (class_id: string) =>
    classes.find((c) => c.id === class_id)?.name || '—';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Students</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {students.length} enrolled · Admission numbers auto-generated
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Enroll Student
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
              placeholder="Search by name or admission no..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider sm:pl-6">Admission No.</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Class</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Guardian</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                <th className="relative py-3.5 pl-3 pr-4 sm:pr-6"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center">
                    <Loader2 className="animate-spin h-6 w-6 text-indigo-600 mx-auto" />
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <UserX className="mx-auto h-10 w-10 text-gray-300 dark:text-gray-600" />
                    <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No students found.</p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-mono font-medium text-indigo-600 dark:text-indigo-400 sm:pl-6">
                      {student.admission_number}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {student.first_name} {student.last_name}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">Roll: {student.roll_number || "—"}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                      <span className="inline-flex items-center rounded-lg bg-indigo-50 dark:bg-indigo-900/30 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                        {className(student.class_id)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                      <div className="font-medium">{student.guardian_name}</div>
                      <div className="text-xs">{student.guardian_phone}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm">
                      {student.is_active ? (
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
                      <div className="flex items-center justify-end gap-2">
                        {!student.user_id ? (
                          <button
                            onClick={() => handleCreateLogin(student)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                            title="Create Login"
                          >
                            <Key className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleResetPassword(student)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                            title="Reset Password"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </button>
                        )}
                        <a
                          href={`/students/${student.id}/id-card`}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                          title="Print ID Card"
                        >
                          <IdCard className="h-4 w-4" />
                        </a>
                        <button
                          onClick={() => openEdit(student)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(student)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingStudent ? 'Edit Student' : 'Enroll New Student'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          {/* Auto-generated admission number badge */}
          {!editingStudent && (
            <div className="flex items-center gap-2 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800">
              <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                📋 Admission number will be auto-generated (e.g. ADM-2026-XXXXX)
              </span>
            </div>
          )}
          {editingStudent && (
            <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
              <span className="text-xs text-gray-500 dark:text-gray-400">Admission No:</span>
              <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">{editingStudent.admission_number}</span>
            </div>
          )}

          {apiError && (
            <p className="text-sm text-red-600 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl border border-red-200 dark:border-red-800">{apiError}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Class *</label>
              <select {...register('class_id')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white">
                <option value="">Select a class...</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              {errors.class_id && <p className="mt-1 text-xs text-red-500">{errors.class_id.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Roll No. *</label>
              <input {...register('roll_number')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
              {errors.roll_number && <p className="mt-1 text-xs text-red-500">{errors.roll_number.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email</label>
              <input type="email" {...register('email')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Phone</label>
              <input {...register('phone')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Date of Birth</label>
              <Controller
                name="date_of_birth"
                control={control}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                    aria-invalid={Boolean(errors.date_of_birth)}
                  />
                )}
              />
              {errors.date_of_birth && <p className="mt-1 text-xs text-red-500">{errors.date_of_birth.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Gender</label>
              <select {...register('gender')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white">
                <option value="">Select...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Guardian Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Guardian Name *</label>
                <input {...register('guardian_name')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
                {errors.guardian_name && <p className="mt-1 text-xs text-red-500">{errors.guardian_name.message}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Guardian Phone *</label>
                <input {...register('guardian_phone')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
                {errors.guardian_phone && <p className="mt-1 text-xs text-red-500">{errors.guardian_phone.message}</p>}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Address</label>
                <input {...register('address')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">ID Card & Medical</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Blood Group</label>
                <select {...register('blood_group')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white">
                  <option value="">Select...</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Emergency Contact</label>
                <input {...register('emergency_contact')} placeholder="e.g. 9841000000" className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Student Photo</label>
                <FileUpload 
                  value={watch('photo_url') || ''} 
                  onChange={(url) => setValue('photo_url', url, { shouldValidate: true })} 
                  directory="avatars"
                  label="Upload Photo"
                />
                {errors.photo_url && <p className="mt-1 text-xs text-red-500">{errors.photo_url.message}</p>}
              </div>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={closeModal} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center transition-colors">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingStudent ? 'Update Student' : 'Enroll Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Remove Student"
        maxWidth="max-w-sm"
      >
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Are you sure you want to remove <strong className="text-gray-900 dark:text-white">{deleteTarget?.first_name} {deleteTarget?.last_name}</strong> ({deleteTarget?.admission_number})?
            This action soft-deletes the record and can be recovered by support.
          </p>
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors">
              Cancel
            </button>
            <button
              onClick={confirmDelete}
              disabled={isDeleting}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center transition-colors"
            >
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remove
            </button>
          </div>
        </div>
      </Modal>

      {/* Credentials Modal */}
      <Modal
        isOpen={isCredsModalOpen}
        onClose={closeCredsModal}
        title="Login Credentials Generated"
        maxWidth="max-w-md"
      >
        <div className="mt-4 space-y-4">
          <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
            <p className="text-sm text-amber-800 dark:text-amber-300 font-medium mb-4">
              {credentials?.note || "Please copy these credentials immediately. The password will not be shown again."}
            </p>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-amber-600 dark:text-amber-400 uppercase font-bold tracking-wider">Email / Username</label>
                <div className="mt-1 font-mono text-sm bg-white dark:bg-gray-900 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-700 select-all">
                  {credentials?.email}
                </div>
              </div>
              <div>
                <label className="text-xs text-amber-600 dark:text-amber-400 uppercase font-bold tracking-wider">Temporary Password</label>
                <div className="mt-1 font-mono text-lg bg-white dark:bg-gray-900 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-700 select-all font-bold text-gray-900 dark:text-white">
                  {credentials?.temp_password}
                </div>
              </div>
            </div>
          </div>
          <div className="flex justify-end mt-6">
            <button
              onClick={closeCredsModal}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl transition-colors"
            >
              I have copied the password
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
