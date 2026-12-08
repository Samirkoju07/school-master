'use client';

import { useState, useEffect, useMemo } from 'react';
import { api } from '@/lib/api';
import { Loader2, Award, Printer, ChevronRight, FileText, CheckCircle, AlertCircle, User } from 'lucide-react';
import Link from 'next/link';
import Modal from '@/components/Modal';

interface Exam {
  id: string;
  title: string;
  class_id: string;
  exam_type: string;
  is_published: boolean;
}

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  roll_number: string;
}

interface ExamSubject {
  id: string;
  max_marks: number;
  pass_marks: number;
  subject_: {
    name: string;
  };
}

interface Result {
  student_id: string;
  exam_subject_id: string;
  marks_obtained: number | null;
  is_absent: boolean;
  percentage: number | null;
  grade: string | null;
}

export default function ResultsDashboardPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [exam, setExam] = useState<Exam | null>(null);
  
  const [students, setStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<ExamSubject[]>([]);
  const [results, setResults] = useState<Result[]>([]);
  
  const [isLoadingExams, setIsLoadingExams] = useState(true);
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  // Metadata Modal State
  const [isMetadataModalOpen, setIsMetadataModalOpen] = useState(false);
  const [selectedStudentForMetadata, setSelectedStudentForMetadata] = useState<any>(null);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [metadataForm, setMetadataForm] = useState({
    overall_remarks: '',
    behavior_conduct: '',
    work_habits: '',
    extra_curriculars: ''
  });

  useEffect(() => {
    fetchExams();
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      fetchLedgerData(selectedExamId);
    } else {
      setExam(null);
      setStudents([]);
      setSubjects([]);
      setResults([]);
    }
  }, [selectedExamId]);

  const fetchExams = async () => {
    try {
      setIsLoadingExams(true);
      const res = await api.get('/exams');
      setExams(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingExams(false);
    }
  };

  const fetchLedgerData = async (examId: string) => {
    try {
      setIsLoadingLedger(true);
      // Fetch Exam details
      const examRes = await api.get(`/exams/${examId}`);
      const examData = examRes.data;
      setExam(examData);

      if (!examData.class_id) {
        throw new Error("No class linked to this exam.");
      }

      // Fetch students, subjects, and results concurrently
      const [studentsRes, subjectsRes, resultsRes] = await Promise.all([
        api.get(`/org/students?class_id=${examData.class_id}&limit=200`),
        api.get(`/exams/${examId}/subjects`),
        api.get(`/exams/${examId}/results`)
      ]);

      setStudents(studentsRes.data);
      setSubjects(subjectsRes.data);
      setResults(resultsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingLedger(false);
    }
  };

  const handlePublishToggle = async () => {
    if (!exam) return;
    setIsPublishing(true);
    try {
      const res = await api.patch(`/exams/${exam.id}`, { is_published: !exam.is_published });
      setExam(res.data);
      
      // Update local exams list state
      setExams(prev => prev.map(e => e.id === exam.id ? { ...e, is_published: res.data.is_published } : e));
      
      alert(res.data.is_published ? 'Results Published Successfully!' : 'Results Unpublished');
    } catch (err) {
      console.error(err);
      alert('Failed to update publish status');
    } finally {
      setIsPublishing(false);
    }
  };

  const openMetadataModal = async (student: any) => {
    setSelectedStudentForMetadata(student);
    setMetadataForm({ overall_remarks: '', behavior_conduct: '', work_habits: '', extra_curriculars: '' });
    setIsMetadataModalOpen(true);
    setMetadataLoading(true);
    try {
      const res = await api.get(`/exams/${selectedExamId}/metadata/${student.id}`);
      setMetadataForm({
        overall_remarks: res.data.overall_remarks || '',
        behavior_conduct: res.data.behavior_conduct || '',
        work_habits: res.data.work_habits || '',
        extra_curriculars: res.data.extra_curriculars || ''
      });
    } catch (e: any) {
      if (e.response?.status !== 404) {
        console.error("Error fetching metadata", e);
      }
    } finally {
      setMetadataLoading(false);
    }
  };

  const handleSaveMetadata = async () => {
    if (!selectedExamId || !selectedStudentForMetadata) return;
    try {
      await api.post(`/exams/${selectedExamId}/metadata`, {
        student_id: selectedStudentForMetadata.id,
        ...metadataForm
      });
      setIsMetadataModalOpen(false);
    } catch (e) {
      console.error("Error saving metadata", e);
      alert("Failed to save student profile metadata.");
    }
  };

  // Compile Ledger
  const ledger = useMemo(() => {
    if (!students.length || !subjects.length) return [];

    let compiled = students.map(student => {
      let totalMaxMarks = 0;
      let totalObtainedMarks = 0;
      let isPassed = true;
      let hasAbsent = false;

      // Map subject marks
      const studentSubjects = subjects.map(sub => {
        const result = results.find(r => r.student_id === student.id && r.exam_subject_id === sub.id);
        
        totalMaxMarks += sub.max_marks;
        
        if (result) {
          if (result.is_absent) {
            hasAbsent = true;
            isPassed = false;
          } else {
            const marks = result.marks_obtained || 0;
            totalObtainedMarks += marks;
            if (marks < sub.pass_marks) {
              isPassed = false;
            }
          }
        } else {
          // Missing result entirely implies failure/incomplete
          isPassed = false;
        }

        return {
          subject: sub,
          result
        };
      });

      const percentage = totalMaxMarks > 0 ? (totalObtainedMarks / totalMaxMarks) * 100 : 0;

      return {
        student,
        subjects: studentSubjects,
        totalMaxMarks,
        totalObtainedMarks,
        percentage,
        isPassed,
        hasAbsent
      };
    });

    // Sort by Total Marks (Rank calculation)
    compiled.sort((a, b) => b.totalObtainedMarks - a.totalObtainedMarks);
    
    // Add Rank
    let currentRank = 1;
    return compiled.map((row, index) => {
      // Handle ties in rank if necessary, but simple index based ranking for now
      if (index > 0 && compiled[index - 1].totalObtainedMarks > row.totalObtainedMarks) {
        currentRank = index + 1;
      }
      return { ...row, rank: currentRank };
    });

  }, [students, subjects, results]);


  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Results Ledger</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Compile results, enter marks, and publish transcripts.</p>
        </div>
      </div>

      {/* Select Exam Bar */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row gap-4 items-center z-20 relative">
        <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 w-full md:w-auto">Select Exam:</label>
        {isLoadingExams ? (
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
        ) : (
          <select 
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="w-full md:flex-1 rounded-xl border-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white px-4 py-2 border shadow-sm focus:ring-indigo-500 focus:border-indigo-500 font-medium"
          >
            <option value="">-- Choose an Exam --</option>
            {exams.map(e => (
              <option key={e.id} value={e.id}>{e.title} {e.is_published ? '(Published)' : ''}</option>
            ))}
          </select>
        )}
      </div>

      {!selectedExamId ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-16 flex flex-col items-center justify-center text-gray-500">
          <Award className="h-16 w-16 mb-4 opacity-20 text-indigo-600" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">No Exam Selected</h2>
          <p className="text-sm max-w-md text-center mt-2">Select an exam from the dropdown above to view the master ledger, enter marks, and publish results.</p>
        </div>
      ) : isLoadingLedger ? (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 h-64 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Action Bar */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="px-4 py-2 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 text-sm">
                <span className="text-gray-500">Students: </span>
                <span className="font-bold text-gray-900 dark:text-white">{students.length}</span>
              </div>
              <div className="px-4 py-2 bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-700 text-sm">
                <span className="text-gray-500">Status: </span>
                <span className={`font-bold ${exam?.is_published ? 'text-green-600' : 'text-orange-500'}`}>
                  {exam?.is_published ? 'Published' : 'Draft'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handlePublishToggle}
                disabled={isPublishing}
                className={`inline-flex items-center px-4 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-colors ${
                  exam?.is_published
                    ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                    : 'bg-green-600 text-white hover:bg-green-500'
                }`}
              >
                {isPublishing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : (exam?.is_published ? <AlertCircle className="h-4 w-4 mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />)}
                {exam?.is_published ? 'Unpublish Results' : 'Publish Results'}
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-4 gap-6 items-start">
            
            {/* Subject Marks Entry Menu */}
            <div className="lg:col-span-1 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4 overflow-hidden">
              <h2 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-500" />
                Subject Marks Entry
              </h2>
              <div className="space-y-1">
                {subjects.length === 0 ? (
                  <p className="text-sm text-gray-500 italic p-2">No subjects configured for this exam.</p>
                ) : subjects.map(sub => (
                  <Link
                    key={sub.id}
                    href={`/results/${exam?.id}/subjects/${sub.id}`}
                    className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-750 border border-transparent hover:border-gray-200 dark:hover:border-gray-700 group transition-all"
                  >
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      {sub.subject_?.name}
                    </span>
                    <ChevronRight className="h-4 w-4 text-gray-400 group-hover:text-indigo-500" />
                  </Link>
                ))}
              </div>
            </div>

            {/* Master Ledger Grid */}
            <div className="lg:col-span-3 bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
              <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/50">
                <h2 className="font-bold text-gray-900 dark:text-white">Master Ledger</h2>
              </div>
              <div className="overflow-x-auto max-h-[600px]">
                <table className="min-w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-gray-50 dark:bg-gray-900/80 sticky top-0 z-10 shadow-sm border-b border-gray-200 dark:border-gray-700">
                    <tr>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 w-16">Rank</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400">Student</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 text-center">Total</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 text-center">%</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 text-center">Status</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 text-center">Profile</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 dark:text-gray-400 text-right">Transcript</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {ledger.map((row) => (
                      <tr key={row.student.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/50">
                        <td className="px-4 py-3 font-bold text-gray-900 dark:text-white">#{row.rank}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900 dark:text-white">{row.student.first_name} {row.student.last_name}</div>
                          <div className="text-xs text-gray-500">Roll: {row.student.roll_number}</div>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-gray-700 dark:text-gray-300">
                          {row.totalObtainedMarks} / {row.totalMaxMarks}
                        </td>
                        <td className="px-4 py-3 text-center font-bold text-gray-900 dark:text-white">
                          {row.percentage.toFixed(1)}%
                        </td>
                        <td className="px-4 py-3 text-center">
                          {row.hasAbsent ? (
                            <span className="px-2 py-1 rounded text-xs font-bold bg-gray-100 text-gray-600">ABSENT</span>
                          ) : row.isPassed ? (
                            <span className="px-2 py-1 rounded text-xs font-bold bg-green-100 text-green-700">PASS</span>
                          ) : (
                            <span className="px-2 py-1 rounded text-xs font-bold bg-red-100 text-red-700">FAIL</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => openMetadataModal(row.student)}
                            className="inline-flex items-center justify-center p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 transition-colors"
                            title="Edit Profile / Remarks"
                          >
                            <User className="h-4 w-4" />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => window.open(`/results/${exam?.id}/students/${row.student.id}/print`, '_blank')}
                            className="inline-flex items-center justify-center p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                            title="Print Report Card"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {ledger.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-12 text-center text-gray-500 italic">
                          No students found in this class.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Metadata Modal */}
      <Modal isOpen={isMetadataModalOpen} onClose={() => setIsMetadataModalOpen(false)} title="Student Exam Profile">
        {metadataLoading ? (
          <div className="flex justify-center p-8"><Loader2 className="animate-spin text-indigo-600" /></div>
        ) : (
          <div className="space-y-4 mt-4">
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Editing profile for: <span className="font-bold">{selectedStudentForMetadata?.first_name} {selectedStudentForMetadata?.last_name}</span>
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Teacher's Overall Remarks</label>
              <textarea 
                className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900" 
                rows={3} 
                value={metadataForm.overall_remarks}
                onChange={e => setMetadataForm({...metadataForm, overall_remarks: e.target.value})}
                placeholder="e.g. Excellent participation in class..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Behavior & Conduct</label>
              <select 
                className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
                value={metadataForm.behavior_conduct}
                onChange={e => setMetadataForm({...metadataForm, behavior_conduct: e.target.value})}
              >
                <option value="">Select conduct...</option>
                <option value="Excellent">Excellent</option>
                <option value="Good">Good</option>
                <option value="Satisfactory">Satisfactory</option>
                <option value="Needs Improvement">Needs Improvement</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Work Habits</label>
              <input 
                type="text" 
                className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
                value={metadataForm.work_habits}
                onChange={e => setMetadataForm({...metadataForm, work_habits: e.target.value})}
                placeholder="e.g. Consistent, Hardworking"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Extra-Curriculars Grade</label>
              <input 
                type="text" 
                className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900"
                value={metadataForm.extra_curriculars}
                onChange={e => setMetadataForm({...metadataForm, extra_curriculars: e.target.value})}
                placeholder="e.g. A, B+"
              />
            </div>
            <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
              <button type="button" onClick={() => setIsMetadataModalOpen(false)} className="px-4 py-2 text-sm hover:bg-gray-100 rounded-xl transition-colors">Cancel</button>
              <button onClick={handleSaveMetadata} className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors">Save Profile</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
