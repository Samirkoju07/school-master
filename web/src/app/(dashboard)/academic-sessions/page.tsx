'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Search, Loader2, Calendar } from 'lucide-react';
import DateCalendarInput from '@/components/DateCalendarInput';

const sessionSchema = z
  .object({
    name: z.string().min(1, 'Name is required (e.g. 2026-2027)'),
    start_date: z.string().min(1, 'Start date is required'),
    end_date: z.string().min(1, 'End date is required'),
    is_active: z.boolean().optional(),
  })
  .superRefine((data, context) => {
    if (data.start_date && data.end_date && data.end_date < data.start_date) {
      context.addIssue({
        code: 'custom',
        path: ['end_date'],
        message: 'End date must be on or after the start date.',
      });
    }
  });

type SessionFormValues = z.infer<typeof sessionSchema>;
type AcademicSession = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
};
type SessionStudent = {
  id: string;
  first_name: string;
  last_name: string;
  admission_number: string;
  roll_number: string | null;
  is_active: boolean;
};

export default function AcademicSessionsPage() {
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedSession, setSelectedSession] = useState<AcademicSession | null>(null);
  const [sessionStudents, setSessionStudents] = useState<SessionStudent[]>([]);
  const [areStudentsLoading, setAreStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema),
  });
  const startDate = useWatch({ control, name: 'start_date' });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const res = await api.get('/org/academic-sessions');
      setSessions(res.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const openSessionStudents = async (session: AcademicSession) => {
    setSelectedSession(session);
    setSessionStudents([]);
    setStudentsError('');
    setAreStudentsLoading(true);

    try {
      const pageSize = 100;
      let skip = 0;
      const students: SessionStudent[] = [];

      while (true) {
        const response = await api.get('/org/students', {
          params: { academic_session_id: session.id, skip, limit: pageSize },
        });
        const page = response.data as SessionStudent[];
        students.push(...page);
        if (page.length < pageSize) break;
        skip += pageSize;
      }

      setSessionStudents(students);
    } catch (error) {
      console.error(`Error fetching students for academic session ${session.id}:`, error);
      setStudentsError('Unable to load students for this session. Please try again.');
    } finally {
      setAreStudentsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const onSubmit = async (data: SessionFormValues) => {
    try {
      await api.post('/org/academic-sessions', {
        name: data.name,
        start_date: data.start_date,
        end_date: data.end_date,
        is_active: data.is_active || false,
      });
      setIsModalOpen(false);
      reset();
      fetchData();
    } catch (error) {
      console.error('Error creating session:', error);
      alert('Failed to add session.');
    }
  };

  const filteredSessions = sessions.filter(
    (s) => s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Academic Sessions</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage your school years, semesters, or terms.
          </p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
          Add Session
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="relative max-w-md">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-5 w-5 text-gray-400" aria-hidden="true" />
            </div>
            <input
              type="text"
              className="block w-full rounded-xl border-0 py-2.5 pl-10 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm sm:leading-6 dark:bg-gray-900 dark:text-white dark:ring-gray-700 dark:focus:ring-indigo-500"
              placeholder="Search sessions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th className="py-3.5 pl-6 pr-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Session Name
                  </th>
                  <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Duration
                  </th>
                  <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                {filteredSessions.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      No academic sessions found. Create one to get started.
                    </td>
                  </tr>
                ) : (
                  filteredSessions.map((s) => (
                    <tr key={s.id} className="hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                      <td className="whitespace-nowrap py-4 pl-6 pr-3 text-sm font-semibold text-gray-900 dark:text-white flex items-center">
                        <button
                          type="button"
                          onClick={() => openSessionStudents(s)}
                          aria-label={`View students in ${s.name}`}
                          className="group flex items-center text-left"
                        >
                          <Calendar className="mr-3 h-5 w-5 shrink-0 text-gray-400" />
                          <span className="text-indigo-700 group-hover:underline dark:text-indigo-300">
                            {s.name}
                          </span>
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {new Date(s.start_date).toLocaleDateString()} — {new Date(s.end_date).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-sm">
                        {s.is_active ? (
                          <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20 dark:bg-green-900/20 dark:text-green-400 dark:ring-green-900/50">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-gray-50 px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-500/10 dark:bg-gray-800 dark:text-gray-400 dark:ring-gray-700">
                            Inactive
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Academic Session">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Session Name</label>
            <input
              type="text"
              {...register('name')}
              className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="e.g. 2026-2027 or Fall 2026"
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Start Date</label>
              <Controller
                name="start_date"
                control={control}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
                    aria-invalid={Boolean(errors.start_date)}
                  />
                )}
              />
              {errors.start_date && <p className="mt-1 text-xs text-red-500">{errors.start_date.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">End Date</label>
              <Controller
                name="end_date"
                control={control}
                render={({ field }) => (
                  <DateCalendarInput
                    {...field}
                    value={field.value || ''}
                    minDate={startDate || undefined}
                    className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
                    aria-invalid={Boolean(errors.end_date)}
                  />
                )}
              />
              {errors.end_date && <p className="mt-1 text-xs text-red-500">{errors.end_date.message}</p>}
            </div>
          </div>
          <div className="flex items-center">
            <input
              id="is_active"
              type="checkbox"
              {...register('is_active')}
              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-600 dark:border-gray-700 dark:bg-gray-900 dark:ring-offset-gray-900"
            />
            <label htmlFor="is_active" className="ml-2 block text-sm text-gray-900 dark:text-gray-300">
              Set as current active session
            </label>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center transition-colors"
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Session
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={selectedSession !== null}
        onClose={() => setSelectedSession(null)}
        title={`Students in ${selectedSession?.name || 'Academic Session'}`}
        maxWidth="max-w-3xl"
      >
        {selectedSession && (
          <div className="space-y-4">
            {areStudentsLoading ? (
              <div className="flex justify-center py-10" role="status" aria-label="Loading students">
                <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
              </div>
            ) : studentsError ? (
              <p role="alert" className="py-6 text-center text-sm text-red-600 dark:text-red-400">
                {studentsError}
              </p>
            ) : sessionStudents.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                No students are enrolled in this session.
              </p>
            ) : (
              <>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {sessionStudents.length} student{sessionStudents.length === 1 ? '' : 's'}
                </p>
                <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                  <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                    <thead className="bg-gray-50 dark:bg-gray-800">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Admission No.
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Student
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Roll No.
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 bg-white dark:divide-gray-700 dark:bg-gray-900">
                      {sessionStudents.map((student) => (
                        <tr key={student.id}>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-mono text-indigo-600 dark:text-indigo-400">
                            {student.admission_number}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">
                            {student.first_name} {student.last_name}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                            {student.roll_number || '—'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                            {student.is_active ? 'Active' : 'Inactive'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
