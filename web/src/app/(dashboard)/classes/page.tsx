'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Plus, Search, Loader2, Wand2, X, Trash2, Pencil } from 'lucide-react';

const classSchema = z.object({
  name: z.string().min(1, 'Name is required (e.g. 10A)'),
  grade: z.string().min(1, 'Grade is required (e.g. 10)'),
  section: z.string().min(1, 'Section is required (e.g. A)'),
  academic_session_id: z.string().min(1, 'Academic session is required'),
  class_staff_id: z.string().optional().or(z.literal('')),
});

type ClassFormValues = z.infer<typeof classSchema>;

export default function ClassesPage() {
  const [classes, setClasses] = useState<any[]>([]);
  const [staffs, setStaffs] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>({});
  
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSmartModalOpen, setIsSmartModalOpen] = useState(false);
  const [deletingClassId, setDeletingClassId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Smart Generate State
  const [selectedSessionForBulk, setSelectedSessionForBulk] = useState('');
  const [bulkClasses, setBulkClasses] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ClassFormValues>({
    resolver: zodResolver(classSchema),
  });

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [classesRes, staffsRes, sessionsRes, settingsRes] = await Promise.all([
        api.get('/org/classes'),
        api.get('/org/staff'),
        api.get('/org/academic-sessions'),
        api.get('/tenants/me')
      ]);
      setClasses(classesRes.data);
      setStaffs(staffsRes.data);
      setSessions(sessionsRes.data);
      
      let config = settingsRes.data.academic_config || {};
      // Handle legacy string migration
      if (config.gradeLevels && !config.active_grades) {
         config.active_grades = config.gradeLevels.split(',').map((s: string) => s.trim());
         config.default_sections = 'A, B';
      }
      
      // Fallback if not configured yet
      if (!config.active_grades || config.active_grades.length === 0 || !config.default_sections) {
         config = {
            institution_type: 'school',
            system_type: 'yearly',
            active_grades: ['Play Group', 'Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
            default_sections: 'A, B'
         };
      }
      setAcademicConfig(config);
      
      const activeSession = sessionsRes.data.find((s: any) => s.is_active);
      if (activeSession) {
          setSelectedSessionForBulk(activeSession.id);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const [editingClassId, setEditingClassId] = useState<string | null>(null);

  const onSubmit = async (data: ClassFormValues) => {
    try {
      const payload = Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v === '' ? undefined : v])
      );
      if (editingClassId) {
        await api.patch(`/org/classes/${editingClassId}`, payload);
      } else {
        await api.post('/org/classes', payload);
      }
      setIsModalOpen(false);
      setEditingClassId(null);
      reset({
        name: '',
        grade: '',
        section: '',
        academic_session_id: '',
        class_staff_id: ''
      });
      fetchData();
    } catch (error) {
      console.error('Error saving class:', error);
      alert('Failed to save class.');
    }
  };

  const onDeleteClass = async (cls: any) => {
    if (!window.confirm(`Delete "${cls.name}"? It will be hidden from active class lists. Existing records will be retained.`)) {
      return;
    }

    setDeletingClassId(cls.id);
    try {
      await api.delete(`/org/classes/${cls.id}`);
      await fetchData();
    } catch (error: any) {
      console.error('Error deleting class:', error);
      alert(error.response?.data?.detail || 'Failed to delete class.');
    } finally {
      setDeletingClassId(null);
    }
  };

  const generateBulkMatrix = () => {
    if (!academicConfig.active_grades || !academicConfig.default_sections) {
      alert("Please configure your academic structure in Settings first.");
      return;
    }
    
    const grades = academicConfig.active_grades;
    const defaultSections = academicConfig.default_sections || '';
    
    const initial = grades.map((g: string) => ({
      grade: g,
      sections: defaultSections,
      selected: true
    }));
    
    setBulkClasses(initial);
    setIsSmartModalOpen(true);
  };

  const handleBulkSubmit = async () => {
    if (!selectedSessionForBulk) {
        alert("Please select an academic session.");
        return;
    }
    
    const toCreate: any[] = [];
    for (const cls of bulkClasses.filter(c => c.selected)) {
        const sectionsArr = cls.sections.split(',').map((s: string) => s.trim()).filter(Boolean);
        if (sectionsArr.length === 0) {
             toCreate.push({
                 name: cls.grade.trim(),
                 grade: cls.grade,
                 section: '',
                 academic_session_id: selectedSessionForBulk
             });
        } else {
             for (const sec of sectionsArr) {
                 toCreate.push({
                     name: `${cls.grade} ${sec}`.trim(),
                     grade: cls.grade,
                     section: sec,
                     academic_session_id: selectedSessionForBulk
                 });
             }
        }
    }
    
    if (toCreate.length === 0) return;
    
    if (!window.confirm("This will REPLACE all existing classes in the selected academic session. Any students or teachers assigned to the old classes might lose their associations. Are you sure you want to proceed?")) {
        return;
    }
    
    setIsGenerating(true);
    try {
        await api.post('/org/classes/bulk', { 
            academic_session_id: selectedSessionForBulk,
            replace_existing: true,
            classes: toCreate 
        });
        setIsSmartModalOpen(false);
        fetchData();
    } catch(err: any) {
        console.error(err);
        alert(err.response?.data?.detail || "Failed to bulk generate classes. Ensure they don't already exist.");
    } finally {
        setIsGenerating(false);
    }
  };

  const activeGrades = academicConfig?.active_grades || [];
  const getGradeIndex = (grade: string) => {
    const idx = activeGrades.indexOf(grade);
    return idx === -1 ? 999 : idx;
  };

  const filteredClasses = classes.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.grade.toLowerCase().includes(search.toLowerCase())
  ).sort((a, b) => {
    const idxA = getGradeIndex(a.grade);
    const idxB = getGradeIndex(b.grade);
    if (idxA !== idxB) return idxA - idxB;
    return a.section.localeCompare(b.section, undefined, { numeric: true });
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Classes</h1>
        <div className="flex items-center gap-3">
          <button
            onClick={generateBulkMatrix}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800 px-4 py-2.5 text-sm font-semibold shadow-sm hover:bg-indigo-100 transition-colors"
          >
            <Wand2 className="-ml-1 mr-2 h-4 w-4" aria-hidden="true" />
            Smart Generate
          </button>
          <button
            onClick={() => {
              setEditingClassId(null);
              reset({
                name: '',
                grade: '',
                section: '',
                academic_session_id: '',
                class_staff_id: ''
              });
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-colors"
          >
            <Plus className="-ml-1 mr-2 h-5 w-5" aria-hidden="true" />
            Add Class
          </button>
        </div>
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
              placeholder="Search classes..."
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
                    Name
                  </th>
                  <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Grade & Section
                  </th>
                  <th className="px-3 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Class Teacher
                  </th>
                  <th className="px-3 py-3.5 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                {filteredClasses.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      No classes found. Use Smart Generate or Add Class.
                    </td>
                  </tr>
                ) : (
                  filteredClasses.map((cls) => {
                    const teacher = staffs.find((s) => s.id === cls.class_staff_id);
                    return (
                      <tr key={cls.id} className="hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                        <td className="whitespace-nowrap py-4 pl-6 pr-3 text-sm font-semibold text-gray-900 dark:text-white">
                          {cls.name}
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-600 dark:text-gray-300">
                          {cls.grade} - {cls.section}
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-600 dark:text-gray-300">
                          {teacher ? `${teacher.first_name} ${teacher.last_name}` : '—'}
                        </td>
                        <td className="relative whitespace-nowrap py-4 pl-3 pr-6 text-right text-sm font-medium">
                          <div className="flex items-center justify-end gap-3">
                            <button 
                              type="button"
                              onClick={() => {
                                setEditingClassId(cls.id);
                                reset({
                                  name: cls.name,
                                  grade: cls.grade,
                                  section: cls.section,
                                  academic_session_id: cls.academic_session_id,
                                  class_staff_id: cls.class_staff_id || ""
                                });
                                setIsModalOpen(true);
                              }}
                              aria-label={`Edit ${cls.name}`}
                              title={`Edit ${cls.name}`}
                              className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteClass(cls)}
                              disabled={deletingClassId !== null}
                              aria-label={`Delete ${cls.name}`}
                              title={`Delete ${cls.name}`}
                              className="inline-flex items-center justify-center rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/20 dark:hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {deletingClassId === cls.id
                                ? <Loader2 className="h-4 w-4 animate-spin" />
                                : <Trash2 className="h-4 w-4" />}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingClassId ? "Edit Class" : "Add Class"}>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Display Name</label>
            <input
              type="text"
              {...register('name')}
              className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="e.g. 10A"
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Grade / Level</label>
              <input
                type="text"
                {...register('grade')}
                className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="e.g. 10 or Bachelor 1st Yr"
              />
              {errors.grade && <p className="mt-1 text-xs text-red-500">{errors.grade.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Section / Stream</label>
              <input
                type="text"
                {...register('section')}
                className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="e.g. A or Science-A"
              />
              {errors.section && <p className="mt-1 text-xs text-red-500">{errors.section.message}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Academic Session</label>
            <select
              {...register('academic_session_id')}
              className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">Select Session...</option>
              {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {errors.academic_session_id && <p className="mt-1 text-xs text-red-500">{errors.academic_session_id.message}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Class Teacher (Optional)</label>
            <select
              {...register('class_staff_id')}
              className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">Select Teacher...</option>
              {staffs
                .filter((s) => !s.staff_type || s.staff_type.toLowerCase() === 'teacher')
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.first_name} {s.last_name}
                  </option>
                ))}
            </select>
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
              Save Class
            </button>
          </div>
        </form>
      </Modal>

      {/* Smart Generate Modal */}
      {isSmartModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm overflow-y-auto">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-3xl border border-gray-200 dark:border-gray-700 flex flex-col my-8 max-h-[90vh]">
              <div className="p-6 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between shrink-0">
                <div>
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center">
                    <Wand2 className="h-5 w-5 mr-2 text-indigo-600" />
                    Smart Generate Classes
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Review the generated matrix and uncheck any classes you don't need.</p>
                </div>
                <button onClick={() => setIsSmartModalOpen(false)} className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <div className="p-6 shrink-0 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-200 dark:border-gray-700">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Assign to Academic Session *</label>
                <select 
                  value={selectedSessionForBulk}
                  onChange={e => setSelectedSessionForBulk(e.target.value)}
                  className="w-full md:w-1/2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-900/10 px-4 py-2 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select Session...</option>
                  {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div className="p-6 overflow-y-auto flex-1">
                <div className="flex flex-col gap-3">
                  {bulkClasses.map((cls, idx) => (
                    <div key={idx} className={`flex flex-col sm:flex-row sm:items-center gap-4 p-4 border rounded-xl transition-colors ${
                        cls.selected 
                            ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20' 
                            : 'border-gray-200 dark:border-gray-700 opacity-60 bg-white dark:bg-gray-800'
                    }`}>
                      <div className="flex items-center w-full sm:w-1/3">
                        <input 
                          type="checkbox"
                          checked={cls.selected}
                          onChange={(e) => {
                              const newBulk = [...bulkClasses];
                              newBulk[idx].selected = e.target.checked;
                              setBulkClasses(newBulk);
                          }}
                          className="h-5 w-5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                        />
                        <p className="ml-3 text-sm font-bold text-gray-900 dark:text-white">Grade: {cls.grade}</p>
                      </div>
                      <div className="flex-1 w-full">
                        <label className="block sm:hidden text-xs font-medium text-gray-500 mb-1">Sections (comma-separated)</label>
                        <input
                          type="text"
                          disabled={!cls.selected}
                          value={cls.sections}
                          onChange={(e) => {
                            const newBulk = [...bulkClasses];
                            newBulk[idx].sections = e.target.value;
                            setBulkClasses(newBulk);
                          }}
                          placeholder="e.g. A, B, C (Leave empty for no sections)"
                          className="block w-full rounded-lg border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 text-sm border focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-6 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex justify-end gap-3 shrink-0 rounded-b-2xl">
                <button
                  type="button"
                  onClick={() => setIsSmartModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleBulkSubmit}
                  disabled={isGenerating || bulkClasses.filter(c => c.selected).length === 0}
                  className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50 flex items-center transition-colors"
                >
                  {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                  Create {bulkClasses.filter(c => c.selected).reduce((acc, c) => {
                      const len = c.sections.split(',').map((s: string) => s.trim()).filter(Boolean).length;
                      return acc + (len === 0 ? 1 : len);
                  }, 0)} Classes
                </button>
              </div>
            </div>
          </div>
      )}
    </div>
  );
}
