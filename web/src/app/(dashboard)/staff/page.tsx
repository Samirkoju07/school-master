'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Search, Loader2, Pencil, Trash2, UserCheck, UserX, Key, RefreshCw, IdCard } from 'lucide-react';
import { FileUpload } from '@/components/FileUpload';

const staffTypeOptions = [
  'Teacher',
  'Admin',
  'Driver',
  'Kitchen Staff',
  'Guard',
  'Cleaner',
  'Other',
];

const staffSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  staff_type: z.string().min(1, 'Staff type is required'),
  phone: z.string().optional().or(z.literal('')),
  qualification: z.string().optional().or(z.literal('')),
  subject_specialization: z.string().optional().or(z.literal('')),
  photo_url: z.string().url('Invalid URL').optional().or(z.literal('')),
});

const teachingAssignmentSchema = z.object({
  staff_id: z.string().min(1, 'Select a teacher'),
  class_id: z.string().min(1, 'Select a class or section'),
  subject_id: z.string().min(1, 'Select a subject'),
});

type StaffFormValues = z.infer<typeof staffSchema>;
type TeachingAssignmentFormValues = z.infer<typeof teachingAssignmentSchema>;
type TeachingClass = {
  id: string;
  name: string;
  grade: string;
  section: string;
  academic_session_id: string;
};
type TeachingSession = {
  id: string;
  name: string;
  is_active: boolean;
};
type TeachingAssignment = TeachingAssignmentFormValues & {
  id: string;
  academic_session_id: string;
};

export default function StaffPage() {
  const [staffList, setStaffList] = useState<any[]>([]);
  const [totalStaffCount, setTotalStaffCount] = useState(0);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [staffTypeFilter, setStaffTypeFilter] = useState('All');
  const [apiError, setApiError] = useState('');
  const [activeSection, setActiveSection] = useState<'directory' | 'assignments'>('directory');
  const [classes, setClasses] = useState<TeachingClass[]>([]);
  const [academicSessions, setAcademicSessions] = useState<TeachingSession[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>([]);
  const [isAssignmentsLoading, setIsAssignmentsLoading] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [assignmentGradeFilter, setAssignmentGradeFilter] = useState('All');
  const [assignmentSubjectFilter, setAssignmentSubjectFilter] = useState('All');

  const [isCredsModalOpen, setIsCredsModalOpen] = useState(false);
  const [credentials, setCredentials] = useState<any>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<StaffFormValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: { staff_type: 'Teacher' },
  });

  const {
    register: registerAssignment,
    handleSubmit: handleSubmitAssignment,
    reset: resetAssignment,
    setValue: setAssignmentValue,
    watch: watchAssignment,
    formState: { errors: assignmentErrors, isSubmitting: isAssignmentSubmitting },
  } = useForm<TeachingAssignmentFormValues>({
    resolver: zodResolver(teachingAssignmentSchema),
    defaultValues: { staff_id: '', class_id: '', subject_id: '' },
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [staffListRes, staffCountRes, subjectsRes, classesRes, sessionsRes] = await Promise.all([
        api.get('/org/staff'),
        api.get<{ total: number }>('/org/staff/count'),
        api.get('/org/subjects'),
        api.get<TeachingClass[]>('/org/classes'),
        api.get<TeachingSession[]>('/org/academic-sessions'),
      ]);
      setStaffList(staffListRes.data);
      setTotalStaffCount(staffCountRes.data.total);
      setSubjects(subjectsRes.data);
      setClasses(classesRes.data);
      setAcademicSessions(sessionsRes.data);
      setSelectedSessionId((current) => {
        if (sessionsRes.data.some((session) => session.id === current)) return current;
        return sessionsRes.data.find((session) => session.is_active)?.id || sessionsRes.data[0]?.id || '';
      });
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTeachingAssignments = async (sessionId: string) => {
    setAssignmentError('');
    if (!sessionId) {
      setTeachingAssignments([]);
      return;
    }

    setIsAssignmentsLoading(true);
    try {
      const response = await api.get<TeachingAssignment[]>(
        `/org/staff-classes?academic_session_id=${encodeURIComponent(sessionId)}`
      );
      setTeachingAssignments(response.data);
    } catch (error) {
      console.error('Error fetching teaching assignments:', error);
      setAssignmentError('Could not load teacher assignments.');
    } finally {
      setIsAssignmentsLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { fetchTeachingAssignments(selectedSessionId); }, [selectedSessionId]);

  const selectedSubjectsStr = watch('subject_specialization') || '';
  const selectedSubjects = selectedSubjectsStr.split(',').map((s: string) => s.trim()).filter(Boolean);

  const toggleSubject = (subjectName: string) => {
    const normalizedSubjectName = subjectName.trim();
    if (selectedSubjects.includes(normalizedSubjectName)) {
      setValue('subject_specialization', selectedSubjects.filter((s: string) => s !== normalizedSubjectName).join(', '));
    } else {
      setValue('subject_specialization', [...selectedSubjects, normalizedSubjectName].join(', '));
    }
  };

  const openCreate = () => {
    setEditingStaff(null);
    setApiError('');
    reset({
      first_name: '',
      last_name: '',
      email: '',
      staff_type: 'Teacher',
      phone: '',
      qualification: '',
      subject_specialization: '',
      photo_url: '',
    });
    setIsModalOpen(true);
  };

  const openEdit = (staff: any) => {
    setEditingStaff(staff);
    setApiError('');
    reset({
      first_name: staff.first_name,
      last_name: staff.last_name,
      email: staff.email,
      staff_type: staff.staff_type || 'Teacher',
      phone: staff.phone || '',
      qualification: staff.qualification || '',
      subject_specialization: staff.staff_type === 'Teacher' ? staff.subject_specialization || '' : '',
      photo_url: staff.photo_url || '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);
  const closeCredsModal = () => {
    setIsCredsModalOpen(false);
    setCredentials(null);
  };

  const handleCreateLogin = async (staff: any) => {
    try {
      const res = await api.post(`/org/staff/${staff.id}/create-login`);
      setCredentials(res.data);
      setIsCredsModalOpen(true);
      fetchData();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to create login');
    }
  };

  const handleResetPassword = async (staff: any) => {
    if (!confirm(`Are you sure you want to reset the password for ${staff.first_name}?`)) return;
    try {
      const res = await api.post(`/org/staff/${staff.id}/reset-password`);
      setCredentials(res.data);
      setIsCredsModalOpen(true);
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to reset password');
    }
  };

  const onSubmit = async (data: StaffFormValues) => {
    setApiError('');
    try {
      const payload = Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v === '' ? undefined : v])
      );
      if (editingStaff) {
        await api.patch(`/org/staff/${editingStaff.id}`, payload);
      } else {
        await api.post('/org/staff', payload);
      }
      closeModal();
      fetchData();
    } catch (error: any) {
      setApiError(error.response?.data?.detail || 'Failed to save staff.');
    }
  };

  const onSubmitAssignment = async (data: TeachingAssignmentFormValues) => {
    setAssignmentError('');
    if (!selectedSessionId) {
      setAssignmentError('Create or select an academic session before assigning teachers.');
      return;
    }

    try {
      await api.post('/org/staff-classes', {
        ...data,
        academic_session_id: selectedSessionId,
      });
      setIsAssignmentModalOpen(false);
      resetAssignment();
      await fetchTeachingAssignments(selectedSessionId);
    } catch (error) {
      console.error('Error saving teacher assignment:', error);
      setAssignmentError('Could not save the assignment. Check that the selected teacher, class, and subject are valid.');
    }
  };

  const removeTeachingAssignment = async (assignmentId: string) => {
    if (!confirm('Remove this teacher assignment?')) return;

    setAssignmentError('');
    try {
      await api.delete(`/org/staff-classes/${assignmentId}`);
      await fetchTeachingAssignments(selectedSessionId);
    } catch (error) {
      console.error('Error removing teacher assignment:', error);
      setAssignmentError('Could not remove the teacher assignment.');
    }
  };

  const openAssignmentModal = () => {
    setAssignmentError('');
    resetAssignment({ staff_id: '', class_id: '', subject_id: '' });
    setIsAssignmentModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/org/staff/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchData();
    } catch {
      alert('Failed to delete staff.');
    } finally {
      setIsDeleting(false);
    }
  };

  const availableStaffTypes = Array.from(
    new Set([
      ...staffTypeOptions,
      ...staffList.map((staff) => staff.staff_type).filter(Boolean),
    ])
  );
  const filteredStaff = staffList.filter((staff) => {
    const matchesSearch =
      staff.first_name.toLowerCase().includes(search.toLowerCase()) ||
      staff.last_name.toLowerCase().includes(search.toLowerCase()) ||
      (staff.employee_id || '').includes(search);
    const matchesType =
      staffTypeFilter === 'All' || (staff.staff_type || 'Teacher') === staffTypeFilter;
    return matchesSearch && matchesType;
  });
  const teacherStaff = staffList.filter(
    (staff) => !staff.staff_type || staff.staff_type.toLowerCase() === 'teacher'
  );
  const sessionClasses = classes.filter((classItem) => classItem.academic_session_id === selectedSessionId);
  const assignmentGrades = Array.from(new Set(sessionClasses.map((classItem) => classItem.grade)))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const activeSubjects = subjects.filter((subject) => subject.is_active !== false);
  const selectedAssignmentSubjectId = watchAssignment('subject_id');
  const selectedAssignmentSubject = activeSubjects.find(
    (subject) => subject.id === selectedAssignmentSubjectId
  );
  const eligibleAssignmentTeachers = selectedAssignmentSubject
    ? teacherStaff.filter((teacher) =>
        (teacher.subject_specialization || '')
          .split(',')
          .some(
            (specialization: string) =>
              specialization.trim().toLocaleLowerCase() ===
              selectedAssignmentSubject.name.trim().toLocaleLowerCase()
          )
      )
    : [];
  const filteredAssignments = teachingAssignments.filter((assignment) => {
    const classItem = sessionClasses.find((item) => item.id === assignment.class_id);
    return (
      classItem &&
      (assignmentGradeFilter === 'All' || classItem.grade === assignmentGradeFilter) &&
      (assignmentSubjectFilter === 'All' || assignment.subject_id === assignmentSubjectFilter)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Staff</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Employee IDs auto-generated
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-center shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="text-xs font-medium text-gray-500 dark:text-gray-400">Total Staff</div>
            <div className="text-xl font-bold text-gray-900 dark:text-white">
              {isLoading ? '—' : totalStaffCount}
            </div>
          </div>
          {activeSection === 'directory' ? (
            <button
              onClick={openCreate}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
            >
              <Plus className="-ml-1 mr-2 h-5 w-5" />
              Add Staff
            </button>
          ) : (
            <button
              onClick={openAssignmentModal}
              disabled={!selectedSessionId}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-50 transition-colors"
            >
              <Plus className="-ml-1 mr-2 h-5 w-5" />
              Assign Teacher
            </button>
          )}
        </div>
      </div>

      <div className="inline-flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="tablist" aria-label="Staff sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'directory'}
          onClick={() => setActiveSection('directory')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeSection === 'directory'
              ? 'bg-white text-indigo-700 shadow-sm dark:bg-gray-700 dark:text-indigo-300'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
          }`}
        >
          Staff Directory
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'assignments'}
          onClick={() => setActiveSection('assignments')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeSection === 'assignments'
              ? 'bg-white text-indigo-700 shadow-sm dark:bg-gray-700 dark:text-indigo-300'
              : 'text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
          }`}
        >
          Teaching Assignments
        </button>
      </div>

      {activeSection === 'directory' ? (
      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative max-w-md flex-1">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                className="block w-full rounded-xl border-0 py-2.5 pl-10 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm dark:bg-gray-900 dark:text-white dark:ring-gray-700"
                placeholder="Search by name or employee ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              value={staffTypeFilter}
              onChange={(event) => setStaffTypeFilter(event.target.value)}
              aria-label="Filter staff by type"
              className="rounded-xl border-0 py-2.5 px-3 text-gray-900 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-indigo-600 sm:text-sm dark:bg-gray-900 dark:text-white dark:ring-gray-700"
            >
              <option value="All">All staff types</option>
              {availableStaffTypes.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="py-3.5 pl-4 pr-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider sm:pl-6">Employee ID</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Staff Type / Specialization</th>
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
              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <UserX className="mx-auto h-10 w-10 text-gray-300 dark:text-gray-600" />
                    <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No staffList found.</p>
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff) => (
                  <tr key={staff.id} className="hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                    <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-mono font-medium text-indigo-600 dark:text-indigo-400 sm:pl-6">
                      {staff.employee_id}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm">
                      <div className="font-medium text-gray-900 dark:text-white">
                        {staff.first_name} {staff.last_name}
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">{staff.qualification}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                      <div>{staff.email}</div>
                      <div className="text-xs">{staff.phone}</div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500 dark:text-gray-400">
                      <div className="font-medium text-gray-800 dark:text-gray-200">{staff.staff_type || 'Teacher'}</div>
                      {staff.subject_specialization && (
                        <div className="text-xs">{staff.subject_specialization}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-4 text-sm">
                      {staff.is_active ? (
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
                        {!staff.user_id ? (
                          <button
                            onClick={() => handleCreateLogin(staff)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 transition-colors"
                            title="Create Login"
                          >
                            <Key className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            onClick={() => handleResetPassword(staff)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors"
                            title="Reset Password"
                          >
                            <RefreshCw className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={() => openEdit(staff)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(staff)}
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
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                  Academic session
                </label>
                <select
                  value={selectedSessionId}
                  onChange={(event) => {
                    setSelectedSessionId(event.target.value);
                    setAssignmentGradeFilter('All');
                    setAssignmentSubjectFilter('All');
                  }}
                  className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="">Select a session</option>
                  {academicSessions.map((session) => (
                    <option key={session.id} value={session.id}>{session.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                  Grade
                </label>
                <select
                  value={assignmentGradeFilter}
                  onChange={(event) => setAssignmentGradeFilter(event.target.value)}
                  disabled={!selectedSessionId}
                  className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="All">All grades</option>
                  {assignmentGrades.map((grade) => (
                    <option key={grade} value={grade}>{grade}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400">
                  Subject
                </label>
                <select
                  value={assignmentSubjectFilter}
                  onChange={(event) => setAssignmentSubjectFilter(event.target.value)}
                  disabled={!selectedSessionId}
                  className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                >
                  <option value="All">All subjects</option>
                  {activeSubjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>{subject.name}</option>
                  ))}
                </select>
              </div>
            </div>
            {assignmentError && (
              <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
                {assignmentError}
              </p>
            )}
          </div>

          <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-gray-700 dark:bg-gray-800">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Grade / Section
                    </th>
                    <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Subject
                    </th>
                    <th className="px-3 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Teacher
                    </th>
                    <th className="px-3 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-800">
                  {!selectedSessionId ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                        Create an academic session to manage teacher assignments.
                      </td>
                    </tr>
                  ) : isAssignmentsLoading ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center">
                        <Loader2 className="mx-auto h-6 w-6 animate-spin text-indigo-600" />
                      </td>
                    </tr>
                  ) : filteredAssignments.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                        No assignments match these filters. Assign teachers to a class and subject to organize them by grade.
                      </td>
                    </tr>
                  ) : (
                    filteredAssignments.map((assignment) => {
                      const classItem = sessionClasses.find((item) => item.id === assignment.class_id);
                      const teacher = teacherStaff.find((member) => member.id === assignment.staff_id);
                      const subject = subjects.find((item) => item.id === assignment.subject_id);

                      return (
                        <tr key={assignment.id}>
                          <td className="whitespace-nowrap px-6 py-4 text-sm">
                            <div className="font-medium text-gray-900 dark:text-white">
                              Grade {classItem?.grade} · Section {classItem?.section}
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">{classItem?.name}</div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-700 dark:text-gray-300">
                            {subject?.name || 'Subject unavailable'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-700 dark:text-gray-300">
                            {teacher
                              ? `${teacher.first_name} ${teacher.last_name}`
                              : 'Inactive or unavailable teacher'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => removeTeachingAssignment(assignment.id)}
                              aria-label="Remove teacher assignment"
                              className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingStaff ? 'Edit Staff' : 'Register New Staff'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <input type="hidden" {...register('subject_specialization')} />
          {!editingStaff && (
            <div className="flex items-center gap-2 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl border border-indigo-100 dark:border-indigo-800">
              <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                🪪 Employee ID will be auto-generated (e.g. EMP-XXXXX)
              </span>
            </div>
          )}
          {editingStaff && (
            <div className="flex items-center gap-2 p-3 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700">
              <span className="text-xs text-gray-500 dark:text-gray-400">Employee ID:</span>
              <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">{editingStaff.employee_id}</span>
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
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Staff Type *</label>
            <select
              {...register('staff_type', {
                onChange: (event) => {
                  if (event.target.value !== 'Teacher') {
                    setValue('subject_specialization', '');
                  }
                },
              })}
              className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              {staffTypeOptions.map((type) => <option key={type} value={type}>{type}</option>)}
              {editingStaff?.staff_type && !staffTypeOptions.includes(editingStaff.staff_type) && (
                <option value={editingStaff.staff_type}>{editingStaff.staff_type}</option>
              )}
            </select>
            {errors.staff_type && <p className="mt-1 text-xs text-red-500">{errors.staff_type.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Email Address *</label>
            <input type="email" {...register('email')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
            {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Phone</label>
              <input {...register('phone')} className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Qualification</label>
              <input {...register('qualification')} placeholder="e.g. M.Sc, B.Ed" className="mt-1 block w-full rounded-xl border px-3 py-2 text-sm border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Staff Photo</label>
              <FileUpload 
                value={watch('photo_url') || ''} 
                onChange={(url) => setValue('photo_url', url, { shouldValidate: true })} 
                directory="avatars"
                label="Upload Photo"
              />
              {errors.photo_url && <p className="mt-1 text-xs text-red-500">{errors.photo_url.message}</p>}
            </div>
            {watch('staff_type') === 'Teacher' && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Subject Specialization
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl max-h-48 overflow-y-auto">
                  {subjects.map((sub) => {
                    const subjectName = sub.name.trim();
                    return (
                      <label key={sub.id} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedSubjects.includes(subjectName)}
                          onChange={() => toggleSubject(subjectName)}
                          className="rounded text-indigo-600 focus:ring-indigo-500 bg-gray-100 border-gray-300 dark:border-gray-700 dark:bg-gray-800"
                        />
                        {subjectName}
                      </label>
                    );
                  })}
                  {subjects.length === 0 && (
                    <span className="text-xs text-gray-500">
                      No subjects found. Create subjects first.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={closeModal} className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center transition-colors">
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingStaff ? 'Update Staff' : 'Register Staff'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isAssignmentModalOpen}
        onClose={() => setIsAssignmentModalOpen(false)}
        title="Assign Teacher to Class and Subject"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSubmitAssignment(onSubmitAssignment)} className="mt-4 space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Academic session: {academicSessions.find((session) => session.id === selectedSessionId)?.name}
          </p>
          {assignmentError && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600 dark:bg-red-900/20 dark:text-red-400">
              {assignmentError}
            </p>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Subject
            </label>
            <select
              {...registerAssignment('subject_id', {
                onChange: () => setAssignmentValue('staff_id', ''),
              })}
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Select a subject</option>
              {activeSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>{subject.name}</option>
              ))}
            </select>
            {assignmentErrors.subject_id && (
              <p className="mt-1 text-xs text-red-500">{assignmentErrors.subject_id.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Grade / Section
            </label>
            <select
              {...registerAssignment('class_id')}
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Select a class or section</option>
              {sessionClasses.map((classItem) => (
                <option key={classItem.id} value={classItem.id}>
                  Grade {classItem.grade} · Section {classItem.section} ({classItem.name})
                </option>
              ))}
            </select>
            {assignmentErrors.class_id && (
              <p className="mt-1 text-xs text-red-500">{assignmentErrors.class_id.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Teacher
            </label>
            <select
              {...registerAssignment('staff_id')}
              disabled={!selectedAssignmentSubjectId}
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">
                {selectedAssignmentSubjectId ? 'Select a teacher' : 'Select a subject first'}
              </option>
              {eligibleAssignmentTeachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.first_name} {teacher.last_name}
                </option>
              ))}
            </select>
            {assignmentErrors.staff_id && (
              <p className="mt-1 text-xs text-red-500">{assignmentErrors.staff_id.message}</p>
            )}
            {selectedAssignmentSubjectId && eligibleAssignmentTeachers.length === 0 && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                No teachers are marked for this subject. Update their subject specialization in the Staff Directory first.
              </p>
            )}
          </div>
          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsAssignmentModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isAssignmentSubmitting || !selectedSessionId}
              className="flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {isAssignmentSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Assignment
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Remove Staff"
        maxWidth="max-w-sm"
      >
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Are you sure you want to remove <strong className="text-gray-900 dark:text-white">{deleteTarget?.first_name} {deleteTarget?.last_name}</strong> ({deleteTarget?.employee_id})?
            This action soft-deletes the record.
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
