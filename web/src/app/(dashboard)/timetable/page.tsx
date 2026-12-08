'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Loader2, Calendar, Clock, Plus, Pencil, Trash2, Users, Copy } from 'lucide-react';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';

type TimetablePeriod = {
  id: string;
  class_id: string;
  name: string;
  start_time: string;
  end_time: string;
  is_break: boolean;
};

type TimetableClass = {
  id: string;
  name: string;
  grade: string;
  section: string;
  academic_session_id: string;
};

type TimetableGradeGroup = {
  grade: string;
  classes: TimetableClass[];
};

type TimetableEntry = {
  id: string;
  class_id: string;
  period_id: string;
  day_of_week: number;
  subject_id?: string | null;
  staff_id?: string | null;
  room?: string | null;
};

type PeriodFormValues = Omit<TimetablePeriod, 'id' | 'class_id'>;

type TimetableSubject = {
  id: string;
  name: string;
};

type TimetableStaff = {
  id: string;
  first_name: string;
  last_name: string;
  staff_type?: string;
};

type EntryFormValues = {
  subject_id: string;
  staff_id: string;
  room: string;
};

const DAY_COLUMN_ORDER = [6, 0, 1, 2, 3, 4, 5];

const formatTime12Hour = (time: string) => {
  const [hourText, minuteText] = time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
    return time;
  }

  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
};

const parseTime12Hour = (time: string) => {
  const match = time.trim().match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);
  if (!match) return null;

  const hour = Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${String(hour).padStart(2, '0')}:${match[2]}`;
};

const minutesSinceMidnight = (time: string) => {
  const [hourText, minuteText] = time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
    return Number.MAX_SAFE_INTEGER;
  }

  return hour * 60 + minute;
};

export default function TimetablePage() {
  const [classes, setClasses] = useState<TimetableClass[]>([]);
  const [subjects, setSubjects] = useState<TimetableSubject[]>([]);
  const [staff, setStaff] = useState<TimetableStaff[]>([]);
  const [periodsByClass, setPeriodsByClass] = useState<Record<string, TimetablePeriod[]>>({});
  const [entriesByClass, setEntriesByClass] = useState<Record<string, TimetableEntry[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [copyingClassId, setCopyingClassId] = useState<string | null>(null);

  // For defining periods
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState<string | null>(null);
  const [activePeriodClassId, setActivePeriodClassId] = useState<string | null>(null);
  const {
    register: registerPeriod,
    handleSubmit: handleSubmitPeriod,
    reset: resetPeriod,
    setError: setPeriodError,
    formState: { errors: periodErrors },
  } = useForm<PeriodFormValues>({
    defaultValues: { name: '', start_time: '', end_time: '', is_break: false },
  });
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [activeEntrySlot, setActiveEntrySlot] = useState<{ classId: string; periodId: string; dayOfWeek: number } | null>(null);
  const { register: registerEntry, handleSubmit: handleSubmitEntry, reset: resetEntry, formState: { isSubmitting: isEntrySubmitting } } = useForm<EntryFormValues>({
    defaultValues: { subject_id: '', staff_id: '', room: '' },
  });
  const [activeDays, setActiveDays] = useState<number[]>([0, 1, 2, 3, 4, 5]);

  const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const fetchData = async () => {
    try {
      const [classesRes, subjectsRes, staffRes, tenantRes, entriesRes] = await Promise.all([
        api.get<TimetableClass[]>('/org/classes'),
        api.get<TimetableSubject[]>('/org/subjects'),
        api.get<TimetableStaff[]>('/org/staff'),
        api.get<{ working_days?: string }>('/tenants/me').catch(() => ({ data: null })),
        api.get<TimetableEntry[]>('/timetable/entries').catch((error) => {
          console.error('Failed to load timetable entries', error);
          return { data: [] as TimetableEntry[] };
        })
      ]);
      const loadedClasses = classesRes.data;
      setClasses(loadedClasses);
      setSubjects(subjectsRes.data);
      setStaff(
        staffRes.data.filter(
          (member) => !member.staff_type || member.staff_type.toLowerCase() === 'teacher'
        )
      );

      const periodResults = await Promise.all(loadedClasses.map(async classItem => {
        try {
          const response = await api.get<TimetablePeriod[]>(`/timetable/periods?class_id=${classItem.id}`);
          return [classItem.id, response.data] as const;
        } catch (error) {
          console.error(`Failed to load periods for ${classItem.name}`, error);
          return [classItem.id, []] as const;
        }
      }));
      setPeriodsByClass(Object.fromEntries(periodResults));
      
      if (tenantRes.data?.working_days) {
        const wd = tenantRes.data.working_days;
        const indices = wd
          .split(',')
          .filter(Boolean)
          .map((d: string) => parseInt(d) - 1)
          .sort((a: number, b: number) => DAY_COLUMN_ORDER.indexOf(a) - DAY_COLUMN_ORDER.indexOf(b));
        setActiveDays(indices.length > 0 ? indices : [0, 1, 2, 3, 4, 5]);
      }

      const groupedEntries = entriesRes.data.reduce<Record<string, TimetableEntry[]>>((grouped, entry) => {
        if (!grouped[entry.class_id]) grouped[entry.class_id] = [];
        grouped[entry.class_id].push(entry);
        return grouped;
      }, {});
      setEntriesByClass(groupedEntries);
    } catch (error) {
      console.error('Failed to load timetable base data', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const closePeriodModal = () => {
    setIsPeriodModalOpen(false);
    setEditingPeriodId(null);
    setActivePeriodClassId(null);
    resetPeriod({ name: '', start_time: '', end_time: '', is_break: false });
  };

  const openCreatePeriod = (classId: string) => {
    setEditingPeriodId(null);
    setActivePeriodClassId(classId);
    resetPeriod({ name: '', start_time: '', end_time: '', is_break: false });
    setIsPeriodModalOpen(true);
  };

  const openEditPeriod = (period: TimetablePeriod) => {
    setEditingPeriodId(period.id);
    setActivePeriodClassId(period.class_id);
    resetPeriod({
      name: period.name,
      start_time: formatTime12Hour(period.start_time),
      end_time: formatTime12Hour(period.end_time),
      is_break: period.is_break,
    });
    setIsPeriodModalOpen(true);
  };

  const onSavePeriod = async (data: PeriodFormValues) => {
    try {
      if (!activePeriodClassId) {
        throw new Error('A class must be selected for this period');
      }
      const startTime = parseTime12Hour(data.start_time);
      const endTime = parseTime12Hour(data.end_time);
      if (!startTime) {
        setPeriodError('start_time', { type: 'validate', message: 'Enter a time like 9:30 AM' });
        return;
      }
      if (!endTime) {
        setPeriodError('end_time', { type: 'validate', message: 'Enter a time like 10:00 AM' });
        return;
      }
      const payload = { ...data, start_time: startTime, end_time: endTime, is_break: Boolean(data.is_break) };
      if (editingPeriodId) {
        await api.patch(`/timetable/periods/${editingPeriodId}`, payload);
      } else {
        await api.post('/timetable/periods', { ...payload, class_id: activePeriodClassId });
      }
      closePeriodModal();
      await fetchData();
    } catch (error) {
      console.error('Failed to save period', error);
      alert('Failed to save period');
    }
  };

  const onDeletePeriod = async (period: TimetablePeriod) => {
    if (!window.confirm(`Delete "${period.name}" and its scheduled slots for this class?`)) return;

    try {
      await api.delete(`/timetable/periods/${period.id}`);
      await fetchData();
    } catch (error) {
      console.error('Failed to delete period', error);
      alert('Failed to delete period');
    }
  };

  const onCopyTimetableFromSectionA = async (sourceClass: TimetableClass, targetClass: TimetableClass) => {
    if (!window.confirm(`Replace Section ${targetClass.section}'s timetable with Section A's periods and schedule?`)) return;

    setCopyingClassId(targetClass.id);
    try {
      await api.post(`/timetable/classes/${targetClass.id}/copy-from/${sourceClass.id}`);
      await fetchData();
    } catch (error) {
      console.error('Failed to copy timetable from Section A', error);
      alert('Failed to copy timetable from Section A');
    } finally {
      setCopyingClassId(null);
    }
  };

  const closeEntryModal = () => {
    setIsEntryModalOpen(false);
    setEditingEntry(null);
    setActiveEntrySlot(null);
    resetEntry({ subject_id: '', staff_id: '', room: '' });
  };

  const openEntryEditor = (
    classId: string,
    periodId: string,
    dayOfWeek: number,
    entry?: TimetableEntry
  ) => {
    setActiveEntrySlot({ classId, periodId, dayOfWeek });
    setEditingEntry(entry || null);
    resetEntry({
      subject_id: entry?.subject_id || '',
      staff_id: entry?.staff_id || '',
      room: entry?.room || '',
    });
    setIsEntryModalOpen(true);
  };

  const onSaveEntry = async (data: EntryFormValues) => {
    if (!activeEntrySlot) return;

    try {
      await api.post('/timetable/entries/bulk', {
        entries: [{
          class_id: activeEntrySlot.classId,
          period_id: activeEntrySlot.periodId,
          day_of_week: activeEntrySlot.dayOfWeek,
          subject_id: data.subject_id || null,
          staff_id: data.staff_id || null,
          room: data.room.trim() || null,
        }],
      });
      closeEntryModal();
      await fetchData();
    } catch (error) {
      console.error('Failed to save timetable entry', error);
      alert('Failed to save timetable entry');
    }
  };

  const onDeleteEntry = async () => {
    if (!editingEntry) return;
    try {
      await api.delete(`/timetable/entries/${editingEntry.id}`);
      closeEntryModal();
      await fetchData();
    } catch (error) {
      console.error('Failed to delete timetable entry', error);
      alert('Failed to delete timetable entry');
    }
  };

  const classesByGrade = classes.reduce<TimetableGradeGroup[]>((grouped, classItem) => {
    let gradeGroup = grouped.find(group => group.grade === classItem.grade);
    if (!gradeGroup) {
      gradeGroup = { grade: classItem.grade, classes: [] };
      grouped.push(gradeGroup);
    }
    gradeGroup.classes.push(classItem);
    return grouped;
  }, []);

  if (isLoading && classes.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center">
            <Calendar className="mr-3 h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Timetable Management
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Configure periods and manage class schedules
          </p>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Each class and section has its own periods and timetable.
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        {classes.length === 0 ? (
          <div className="text-center py-12">
            <Users className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">No classes configured</h3>
            <p className="mt-1 text-sm text-gray-500">Create classes and sections to view their timetables.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {classesByGrade.map(({ grade, classes: gradeClasses }) => (
              <section key={grade}>
                <h2 className="text-lg font-bold text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-700 pb-2">
                  {grade}
                </h2>
                <div className="mt-4 space-y-5">
                  {gradeClasses.map(classItem => {
                    const classEntries = entriesByClass[classItem.id] || [];
                    const classPeriods = [...(periodsByClass[classItem.id] || [])].sort(
                      (first, second) => minutesSinceMidnight(first.start_time) - minutesSinceMidnight(second.start_time)
                    );
                    const sectionAClass = classItem.section.trim().toLocaleUpperCase() === 'B'
                      ? gradeClasses.find(candidate =>
                          candidate.section.trim().toLocaleUpperCase() === 'A'
                          && candidate.academic_session_id === classItem.academic_session_id
                        )
                      : undefined;

                    return (
                      <div key={classItem.id} className="rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 bg-indigo-50/60 dark:bg-indigo-900/20">
                          <h3 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                            Section {classItem.section}
                          </h3>
                          <div className="flex items-center gap-2">
                            {sectionAClass && (
                              <button
                                type="button"
                                onClick={() => onCopyTimetableFromSectionA(sectionAClass, classItem)}
                                disabled={copyingClassId !== null}
                                className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-gray-800 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 shadow-sm ring-1 ring-inset ring-indigo-200 dark:ring-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {copyingClassId === classItem.id
                                  ? <Loader2 className="h-4 w-4 animate-spin" />
                                  : <Copy className="h-4 w-4" />}
                                Same as Section A
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openCreatePeriod(classItem.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-gray-800 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 shadow-sm ring-1 ring-inset ring-indigo-200 dark:ring-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/40"
                            >
                              <Plus className="h-4 w-4" />
                              Add Period
                            </button>
                          </div>
                        </div>
                        {classPeriods.length === 0 ? (
                          <div className="flex items-center gap-2 px-4 py-6 text-sm text-gray-500 dark:text-gray-400">
                            <Clock className="h-4 w-4" />
                            No periods configured for this section yet.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                            <thead className="bg-gray-50 dark:bg-gray-900/50">
                              <tr>
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-r border-gray-200 dark:border-gray-700">
                                  Time / Day
                                </th>
                                {activeDays.map(dayIndex => (
                                  <th key={dayIndex} className="px-4 py-3 text-center text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider border-r border-gray-200 dark:border-gray-700">
                                    {ALL_DAYS[dayIndex]}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                              {classPeriods.map(period => (
                                <tr key={period.id} className={period.is_break ? 'bg-gray-50 dark:bg-gray-900/30' : ''}>
                                  <td className="px-4 py-3 text-sm text-gray-900 dark:text-white font-medium border-r border-gray-200 dark:border-gray-700 whitespace-nowrap">
                                    <div className="flex items-start justify-between gap-3">
                                      <div>
                                        <div>{period.name}</div>
                                        <div className="text-xs text-gray-500">
                                          {formatTime12Hour(period.start_time)} - {formatTime12Hour(period.end_time)}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => openEditPeriod(period)}
                                          aria-label={`Edit ${period.name}`}
                                          className="rounded p-1 text-gray-400 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/30"
                                        >
                                          <Pencil className="h-4 w-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onDeletePeriod(period)}
                                          aria-label={`Delete ${period.name}`}
                                          className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-900/30"
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </div>
                                  </td>
                                  {activeDays.map(dayIndex => {
                                    if (period.is_break) {
                                      return (
                                        <td key={`${period.id}-${dayIndex}`} className="px-4 py-3 text-center text-sm text-gray-400 dark:text-gray-500 italic border-r border-gray-200 dark:border-gray-700">
                                          Break
                                        </td>
                                      );
                                    }

                                    const entry = classEntries.find(e => e.period_id === period.id && e.day_of_week === dayIndex);

                                    const subjectName = subjects.find(subject => subject.id === entry?.subject_id)?.name;
                                    const selectedStaff = staff.find(member => member.id === entry?.staff_id);

                                    return (
                                      <td key={`${period.id}-${dayIndex}`} className="px-4 py-3 text-center border-r border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                                        <button
                                          type="button"
                                          onClick={() => openEntryEditor(classItem.id, period.id, dayIndex, entry)}
                                          aria-label={`${entry ? 'Edit' : 'Assign'} ${period.name} on ${ALL_DAYS[dayIndex]} for ${classItem.name}`}
                                          className="flex min-h-12 w-full flex-col items-center justify-center rounded-lg px-2 py-1 hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                                        >
                                          {entry ? (
                                            <>
                                              <span className="font-semibold text-sm text-gray-900 dark:text-white">{subjectName || 'Subject not selected'}</span>
                                              {selectedStaff && (
                                                <span className="text-xs text-gray-500 mt-1">
                                                  {selectedStaff.first_name} {selectedStaff.last_name}
                                                </span>
                                              )}
                                              {entry.room && <span className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">{entry.room}</span>}
                                            </>
                                          ) : (
                                            <span className="text-gray-400 group-hover:text-indigo-600 dark:text-gray-500">
                                              + Assign
                                            </span>
                                          )}
                                        </button>
                                      </td>
                                    );
                                  })}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={isPeriodModalOpen}
        onClose={closePeriodModal}
        title={`${editingPeriodId ? 'Edit' : 'Add'} Period${activePeriodClassId ? ` — ${classes.find(classItem => classItem.id === activePeriodClassId)?.name || 'Class'}` : ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitPeriod(onSavePeriod)} className="space-y-4 mt-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Period Name</label>
            <input {...registerPeriod('name')} placeholder="e.g. Period 1, Lunch" className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border" required />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Start Time (12-hour)</label>
              <input
                type="text"
                placeholder="e.g. 9:30 AM"
                autoComplete="off"
                {...registerPeriod('start_time', {
                  required: 'Start time is required',
                  pattern: { value: /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i, message: 'Enter a time like 9:30 AM' },
                })}
                className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border"
              />
              {periodErrors.start_time && <p className="mt-1 text-xs text-red-500">{periodErrors.start_time.message}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">End Time (12-hour)</label>
              <input
                type="text"
                placeholder="e.g. 10:30 AM"
                autoComplete="off"
                {...registerPeriod('end_time', {
                  required: 'End time is required',
                  pattern: { value: /^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i, message: 'Enter a time like 10:30 AM' },
                })}
                className="mt-1 block w-full rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-3 py-2 border"
              />
              {periodErrors.end_time && <p className="mt-1 text-xs text-red-500">{periodErrors.end_time.message}</p>}
            </div>
          </div>
          <div>
            <label className="flex items-center space-x-2 mt-2">
              <input type="checkbox" {...registerPeriod('is_break')} className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4" />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">This is a break (no classes scheduled)</span>
            </label>
          </div>
          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button type="button" onClick={closePeriodModal} className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl">Cancel</button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl">
              {editingPeriodId ? 'Update Period' : 'Save Period'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={isEntryModalOpen}
        onClose={closeEntryModal}
        title={`${editingEntry ? 'Edit' : 'Assign'} Timetable Slot`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitEntry(onSaveEntry)} className="mt-4 space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {activeEntrySlot && (() => {
              const classItem = classes.find(item => item.id === activeEntrySlot.classId);
              const period = periodsByClass[activeEntrySlot.classId]?.find(item => item.id === activeEntrySlot.periodId);
              return `${classItem?.name || 'Class'} · ${period?.name || 'Period'} · ${ALL_DAYS[activeEntrySlot.dayOfWeek]}`;
            })()}
          </p>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Subject</label>
            <select
              {...registerEntry('subject_id')}
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Select a subject</option>
              {subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Teacher</label>
            <select
              {...registerEntry('staff_id')}
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            >
              <option value="">Select a teacher</option>
              {staff.map(member => (
                <option key={member.id} value={member.id}>
                  {member.first_name} {member.last_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Room</label>
            <input
              {...registerEntry('room')}
              placeholder="Optional"
              className="mt-1 block w-full rounded-xl border border-gray-300 px-3 py-2 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white"
            />
          </div>
          <div className="mt-6 flex justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-700">
            {editingEntry ? (
              <button
                type="button"
                onClick={onDeleteEntry}
                disabled={isEntrySubmitting}
                className="rounded-xl px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-900/20"
              >
                Remove
              </button>
            ) : <span />}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={closeEntryModal}
                className="rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isEntrySubmitting}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                Save Slot
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
