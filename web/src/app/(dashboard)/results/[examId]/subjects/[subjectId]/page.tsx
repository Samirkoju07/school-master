'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { ArrowLeft, Save, Loader2, AlertCircle } from 'lucide-react';
import Link from 'next/link';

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

interface Exam {
  id: string;
  title: string;
  class_id: string;
}

interface ResultEntry {
  student_id: string;
  marks_obtained: number | null;
  is_absent: boolean;
  remarks: string | null;
}

export default function MarksEntryPage() {
  const params = useParams();
  const router = useRouter();
  const examId = params.examId as string;
  const examSubjectId = params.subjectId as string;

  const [exam, setExam] = useState<Exam | null>(null);
  const [examSubject, setExamSubject] = useState<ExamSubject | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  
  const [marksData, setMarksData] = useState<Record<string, ResultEntry>>({});
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, [examId, examSubjectId]);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const examRes = await api.get(`/exams/${examId}`);
      const examData = examRes.data;
      setExam(examData);

      const subjRes = await api.get(`/exams/${examId}/subjects`);
      const subj = subjRes.data.find((s: any) => s.id === examSubjectId);
      setExamSubject(subj);

      if (!examData.class_id) throw new Error("No class linked to this exam.");

      const studentsRes = await api.get(`/org/students?class_id=${examData.class_id}&limit=200`);
      const studentsList = studentsRes.data;
      
      studentsList.sort((a: any, b: any) => {
        const ra = parseInt(a.roll_number) || 0;
        const rb = parseInt(b.roll_number) || 0;
        return ra - rb;
      });
      setStudents(studentsList);

      const resultsRes = await api.get(`/exams/${examId}/results`);
      const existingResults = resultsRes.data.filter((r: any) => r.exam_subject_id === examSubjectId);

      const initialMarks: Record<string, ResultEntry> = {};
      studentsList.forEach((student: Student) => {
        const existing = existingResults.find((r: any) => r.student_id === student.id);
        initialMarks[student.id] = {
          student_id: student.id,
          marks_obtained: existing ? existing.marks_obtained : null,
          is_absent: existing ? existing.is_absent : false,
          remarks: existing ? existing.remarks : ''
        };
      });
      setMarksData(initialMarks);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarksChange = (studentId: string, val: string) => {
    let parsed: number | null = null;
    if (val.trim() !== '') {
      parsed = parseFloat(val);
      if (isNaN(parsed)) parsed = null;
    }
    
    if (parsed !== null && examSubject && parsed > examSubject.max_marks) {
      parsed = examSubject.max_marks;
    }

    setMarksData(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        marks_obtained: parsed,
        is_absent: false 
      }
    }));
  };

  const handleAbsentToggle = (studentId: string) => {
    setMarksData(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        is_absent: !prev[studentId].is_absent,
        marks_obtained: !prev[studentId].is_absent ? null : prev[studentId].marks_obtained 
      }
    }));
  };

  const handleRemarksChange = (studentId: string, val: string) => {
    setMarksData(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        remarks: val
      }
    }));
  };

  const saveResults = async () => {
    setIsSaving(true);
    try {
      const resultsArray = Object.values(marksData);
      
      await api.post(`/exams/results/bulk`, {
        exam_subject_id: examSubjectId,
        results: resultsArray
      });
      
      alert('Marks saved successfully!');
      router.push(`/results`);
    } catch (err: any) {
      console.error(err);
      alert('Failed to save results.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
          <AlertCircle className="h-5 w-5" />
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-4 mb-4">
        <Link href="/results" className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
          <ArrowLeft className="h-5 w-5 text-gray-500" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Enter Marks</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {exam?.title} • <span className="font-semibold text-indigo-600 dark:text-indigo-400">{examSubject?.subject_?.name}</span>
          </p>
        </div>
        <div className="ml-auto">
          <button
            onClick={saveResults}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-colors shadow-sm"
          >
            {isSaving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            Save & Return
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="p-4 bg-gray-50 dark:bg-gray-900/50 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center text-sm">
          <div className="font-medium text-gray-700 dark:text-gray-300">
            Class Roster: <span className="text-gray-900 dark:text-white font-bold">{students.length} Students</span>
          </div>
          <div className="text-gray-500 dark:text-gray-400">
            Max Marks: <span className="font-bold text-gray-900 dark:text-white text-base">{examSubject?.max_marks}</span>
            <span className="mx-2">|</span>
            Pass Marks: <span className="font-bold text-gray-900 dark:text-white text-base">{examSubject?.pass_marks}</span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[700px]">
          <table className="w-full text-left text-sm relative">
            <thead className="bg-gray-50 dark:bg-gray-900/80 sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="px-6 py-4 font-semibold text-gray-500 dark:text-gray-400 w-24">Roll No.</th>
                <th className="px-6 py-4 font-semibold text-gray-500 dark:text-gray-400">Student Name</th>
                <th className="px-6 py-4 font-semibold text-gray-500 dark:text-gray-400 w-48 text-center bg-indigo-50/50 dark:bg-indigo-900/20">Marks Obtained</th>
                <th className="px-6 py-4 font-semibold text-gray-500 dark:text-gray-400 w-24 text-center">Absent</th>
                <th className="px-6 py-4 font-semibold text-gray-500 dark:text-gray-400 w-64">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {students.map((student) => {
                const data = marksData[student.id];
                return (
                  <tr key={student.id} className={`transition-colors ${data?.is_absent ? 'bg-red-50/30 dark:bg-red-900/10' : 'hover:bg-gray-50/50 dark:hover:bg-gray-800/50'}`}>
                    <td className="px-6 py-3 font-medium text-gray-900 dark:text-white">
                      {student.roll_number}
                    </td>
                    <td className="px-6 py-3 font-medium text-gray-900 dark:text-white">
                      {student.first_name} {student.last_name}
                    </td>
                    <td className="px-6 py-3 bg-indigo-50/10 dark:bg-indigo-900/10 text-center">
                      <input
                        type="number"
                        min="0"
                        max={examSubject?.max_marks || 100}
                        step="0.5"
                        value={data?.marks_obtained !== null ? data.marks_obtained : ''}
                        onChange={(e) => handleMarksChange(student.id, e.target.value)}
                        disabled={data?.is_absent}
                        className="w-24 text-center font-bold text-lg rounded-xl border-gray-300 dark:border-gray-600 focus:border-indigo-500 focus:ring-indigo-500 disabled:bg-gray-100 dark:disabled:bg-gray-800 disabled:text-gray-400 py-2 dark:bg-gray-900 dark:text-white"
                        placeholder="--"
                      />
                    </td>
                    <td className="px-6 py-3 text-center">
                      <label className="inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={data?.is_absent || false}
                          onChange={() => handleAbsentToggle(student.id)}
                          className="w-5 h-5 rounded border-gray-300 text-red-600 focus:ring-red-600 bg-white dark:bg-gray-900 dark:border-gray-600"
                        />
                      </label>
                    </td>
                    <td className="px-6 py-3">
                      <input
                        type="text"
                        value={data?.remarks || ''}
                        onChange={(e) => handleRemarksChange(student.id, e.target.value)}
                        className="w-full rounded-xl border-gray-300 dark:border-gray-600 focus:border-indigo-500 focus:ring-indigo-500 py-2 text-sm dark:bg-gray-900 dark:text-white"
                        placeholder="Optional note"
                      />
                    </td>
                  </tr>
                );
              })}
              {students.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500 italic">
                    No students found in this class.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
