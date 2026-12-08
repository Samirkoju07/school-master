'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { Loader2, Printer, AlertCircle } from 'lucide-react';

export default function ReportCardPrintPage() {
  const params = useParams();
  const examId = params.examId as string;
  const studentId = params.studentId as string;

  const [reportData, setReportData] = useState<any>(null);
  const [branding, setBranding] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, [examId, studentId]);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [reportRes, brandingRes] = await Promise.all([
        api.get(`/exams/report-card/${studentId}?exam_id=${examId}`),
        api.get('/settings/branding').catch(() => ({ data: null }))
      ]);

      setReportData(reportRes.data);
      setBranding(brandingRes.data);
      
      // Auto-trigger print after a short delay to allow rendering and images to load
      setTimeout(() => {
        window.print();
      }, 500);
      
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to load report card');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600 mx-auto" />
          <p className="text-gray-500 font-medium">Generating Report Card...</p>
        </div>
      </div>
    );
  }

  if (error || !reportData) {
    return (
      <div className="p-8 max-w-2xl mx-auto mt-10">
        <div className="bg-red-50 text-red-600 p-6 rounded-2xl flex flex-col items-center justify-center text-center gap-3">
          <AlertCircle className="h-8 w-8" />
          <h2 className="text-lg font-bold">Failed to load Report Card</h2>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  const {
    student_name,
    admission_number,
    class_name,
    exam_title,
    academic_year,
    subjects,
    total_marks,
    obtained_marks,
    overall_percentage,
    overall_grade,
    rank,
    is_passed,
    attendance_percentage,
    grading_system
  } = reportData;

  const showPercentage = grading_system === 'percentage' || grading_system === 'both';
  const showGrade = grading_system === 'grade' || grading_system === 'both';

  return (
    <div className="min-h-screen bg-gray-100 p-8 print:p-0 print:bg-white">
      <div className="max-w-4xl mx-auto mb-6 flex justify-end no-print">
        <button 
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium shadow-sm transition-colors"
        >
          <Printer className="h-4 w-4" />
          Print Report Card
        </button>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        :root {
          --primary-color: ${branding?.primary_color || '#000000'};
        }
        @media print {
          @page { margin: 15mm; size: A4 portrait; }
          body { background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
        }
        .theme-text { color: var(--primary-color); }
        .theme-border { border-color: var(--primary-color); }
        .theme-bg { background-color: var(--primary-color); }
      `}} />

      {/* Printable Area */}
      <div className="mx-auto print:max-w-none print:mx-0 max-w-[210mm] bg-white p-[10mm] print:p-0 shadow-lg print:shadow-none min-h-[297mm]">
        
        {/* Header */}
        <div className="text-center mb-8 border-b-2 theme-border pb-6">
          {branding?.logo_url && (
            <img src={branding.logo_url} alt="School Logo" className="h-24 mx-auto mb-4 object-contain" />
          )}
          <h1 className="text-3xl font-bold uppercase tracking-wider mb-2 theme-text">
            {branding?.school_name || 'EDUOS HIGH SCHOOL'}
          </h1>
          <h2 className="text-xl font-semibold mb-1 text-gray-800">Academic Transcript</h2>
          <h3 className="text-md font-medium text-gray-600">{academic_year}</h3>
        </div>

        {/* Student Info Box */}
        <div className="border border-gray-300 rounded-lg p-5 mb-8 flex flex-wrap justify-between gap-4 bg-gray-50 print:bg-transparent">
          <div className="space-y-2 min-w-[200px]">
            <div><span className="text-gray-500 font-semibold inline-block w-24">Name:</span> <span className="font-bold text-lg uppercase">{student_name}</span></div>
            <div><span className="text-gray-500 font-semibold inline-block w-24">Roll No:</span> <span className="font-medium">{admission_number}</span></div>
            <div><span className="text-gray-500 font-semibold inline-block w-24">Class:</span> <span className="font-medium">{class_name}</span></div>
          </div>
          <div className="space-y-2 min-w-[200px]">
            <div><span className="text-gray-500 font-semibold inline-block w-28">Examination:</span> <span className="font-medium">{exam_title}</span></div>
            {rank !== null && rank !== undefined && (
              <div><span className="text-gray-500 font-semibold inline-block w-28">Class Rank:</span> <span className="font-medium text-lg">{rank}</span></div>
            )}
            {attendance_percentage !== null && (
              <div><span className="text-gray-500 font-semibold inline-block w-28">Attendance:</span> <span className="font-medium">{attendance_percentage.toFixed(1)}%</span></div>
            )}
          </div>
        </div>

        {/* Grades Table */}
        <div className="mb-8 overflow-hidden rounded-lg border border-gray-300">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-gray-100 text-gray-700 uppercase text-xs">
                <th className="px-4 py-3 font-bold border-b border-gray-300">Subject</th>
                <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">CH</th>
                <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">Max Marks</th>
                <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">Pass Marks</th>
                <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">Obtained</th>
                {showPercentage && <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">Percentage</th>}
                {showGrade && <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">Grade</th>}
                <th className="px-4 py-3 font-bold border-b border-gray-300 text-center">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {subjects.map((subj: any, idx: number) => (
                <tr key={idx} className={subj.is_absent ? 'bg-red-50/30' : 'hover:bg-gray-50'}>
                  <td className="px-4 py-3 font-semibold text-gray-900">{subj.subject_name}</td>
                  <td className="px-4 py-3 text-center text-gray-600 font-medium">{subj.credit_hours?.toFixed(1) || '1.0'}</td>
                  <td className="px-4 py-3 text-center text-gray-500">{subj.max_marks}</td>
                  <td className="px-4 py-3 text-center text-gray-500">{subj.pass_marks}</td>
                  
                  {subj.is_absent ? (
                    <td className="px-4 py-3 text-center text-red-600 font-bold" colSpan={showPercentage || showGrade ? (showPercentage && showGrade ? 3 : 2) : 1}>
                      ABSENT
                    </td>
                  ) : (
                    <>
                      <td className={`px-4 py-3 text-center font-bold ${!subj.is_passed ? 'text-red-600' : 'text-gray-900'}`}>
                        {subj.marks_obtained}
                      </td>
                      {showPercentage && (
                        <td className="px-4 py-3 text-center text-gray-700">
                          {subj.percentage?.toFixed(1)}%
                        </td>
                      )}
                      {showGrade && (
                        <td className={`px-4 py-3 text-center font-bold ${!subj.is_passed ? 'text-red-600' : 'text-gray-900'}`}>
                          {subj.grade || 'NG'}
                        </td>
                      )}
                    </>
                  )}
                  
                  <td className="px-4 py-3 text-center text-xs text-gray-500 italic">
                    {!subj.is_passed && !subj.is_absent ? 'Needs Improvement' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              {/* Totals Row */}
              <tr className="bg-gray-50 font-bold border-t border-gray-300">
                <td className="px-4 py-4 uppercase text-gray-800">Total</td>
                <td className="px-4 py-4 text-center text-gray-800">{subjects.reduce((sum: number, s: any) => sum + (s.credit_hours || 1.0), 0).toFixed(1)}</td>
                <td className="px-4 py-4 text-center text-gray-800">{total_marks}</td>
                <td className="px-4 py-4 text-center text-gray-800">-</td>
                <td className="px-4 py-4 text-center text-lg">{obtained_marks}</td>
                {showPercentage && (
                  <td className="px-4 py-4 text-center text-lg">{overall_percentage?.toFixed(1)}%</td>
                )}
                {showGrade && (
                  <td className="px-4 py-4 text-center text-lg">{overall_grade || 'NG'}</td>
                )}
                <td className="px-4 py-4 text-center">
                  <span className={`px-2 py-1 rounded text-xs uppercase ${is_passed ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'} print:bg-transparent print:border print:${is_passed ? 'border-green-600 text-green-600' : 'border-red-600 text-red-600'}`}>
                    {is_passed ? 'PASSED' : 'FAILED'}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Custom Metadata & Remarks Section */}
        {(reportData.overall_remarks || reportData.behavior_conduct || reportData.work_habits || reportData.extra_curriculars) && (
          <div className="mb-10 p-5 bg-gray-50 rounded-lg border border-gray-300">
            <h4 className="font-bold text-gray-800 mb-3 border-b border-gray-300 pb-2 uppercase tracking-wide text-sm">Performance & Conduct</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 text-sm">
              {reportData.behavior_conduct && (
                <div><span className="font-semibold text-gray-600 inline-block w-32">Behavior/Conduct:</span> <span className="font-medium text-gray-900">{reportData.behavior_conduct}</span></div>
              )}
              {reportData.work_habits && (
                <div><span className="font-semibold text-gray-600 inline-block w-32">Work Habits:</span> <span className="font-medium text-gray-900">{reportData.work_habits}</span></div>
              )}
              {reportData.extra_curriculars && (
                <div><span className="font-semibold text-gray-600 inline-block w-32">Extra-Curriculars:</span> <span className="font-medium text-gray-900">{reportData.extra_curriculars}</span></div>
              )}
              {reportData.overall_remarks && (
                <div className="sm:col-span-2 pt-2 border-t border-gray-200 mt-1">
                  <span className="font-semibold text-gray-600 block mb-1">Teacher's Remarks:</span> 
                  <p className="text-gray-900 italic font-medium">{reportData.overall_remarks}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Signature Footer */}
        <div className="mt-32 pt-8 flex justify-between items-end px-10">
          <div className="text-center w-48">
            <div className="border-b border-gray-400 mb-2"></div>
            <p className="text-sm font-medium text-gray-600 uppercase">Class Teacher</p>
          </div>
          
          <div className="text-center w-48">
            <div className="mb-2 h-16">
              {/* Optional: Add a seal or principal signature image here in the future */}
            </div>
            <div className="border-b border-gray-400 mb-2"></div>
            <p className="text-sm font-medium text-gray-600 uppercase">Principal</p>
          </div>
        </div>
        
      </div>
    </div>
  );
}
