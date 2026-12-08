'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Loader2, ArrowLeft, Download, CheckCircle2, Clock } from 'lucide-react';
import Link from 'next/link';

export default function AssignmentDetailsPage({ params }: { params: { assignmentId: string } }) {
  const [assignment, setAssignment] = useState<any>(null);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [assignRes, subRes] = await Promise.all([
          api.get(`/assignments/${params.assignmentId}`),
          api.get(`/assignments/${params.assignmentId}/submissions`).catch(() => ({ data: [] }))
        ]);
        setAssignment(assignRes.data);
        setSubmissions(subRes.data);
      } catch (err) {
        console.error('Failed to load assignment details', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [params.assignmentId]);

  if (isLoading) {
    return <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin h-8 w-8 text-indigo-600" /></div>;
  }

  if (!assignment) return <div>Assignment not found</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/assignments" className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
          <ArrowLeft className="h-5 w-5 text-gray-500" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{assignment.title}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Due: {new Date(assignment.due_date).toLocaleString()} • Max Score: {assignment.max_score}
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Description</h2>
        <p className="text-gray-700 dark:text-gray-300 text-sm whitespace-pre-wrap">{assignment.description || 'No description provided.'}</p>
        
        {assignment.attachments && assignment.attachments.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-3">Attachments</h3>
            <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {assignment.attachments.map((att: any) => (
                <li key={att.id} className="flex items-center justify-between p-3 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-900/50">
                  <span className="text-sm truncate mr-2" title={att.file_name}>{att.file_name}</span>
                  <a href={att.file_url} target="_blank" rel="noreferrer" className="p-1.5 bg-white dark:bg-gray-800 rounded-lg shadow-sm text-indigo-600 hover:text-indigo-700 transition-colors">
                    <Download className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Student Submissions ({submissions.length})</h2>
        </div>
        
        {submissions.length === 0 ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <Clock className="mx-auto h-8 w-8 mb-3 opacity-30" />
            <p className="text-sm font-medium">No submissions yet.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {submissions.map((sub: any) => (
              <li key={sub.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                      Submission #{sub.id.split('-')[0]}
                      {sub.is_graded && <CheckCircle2 className="h-4 w-4 text-emerald-500" />}
                    </h3>
                    <p className="text-xs text-gray-500 mt-1">Submitted at {new Date(sub.submitted_at).toLocaleString()}</p>
                    
                    {sub.content_text && (
                      <div className="mt-3 text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-900/50 p-3 rounded-lg border border-gray-100 dark:border-gray-800">
                        {sub.content_text}
                      </div>
                    )}
                    
                    {sub.attachments && sub.attachments.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {sub.attachments.map((att: any) => (
                          <a key={att.id} href={att.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700">
                            <Download className="mr-1.5 h-3.5 w-3.5 text-gray-400" />
                            {att.file_name}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-shrink-0 min-w-[120px] bg-gray-50 dark:bg-gray-900/50 p-3 rounded-xl border border-gray-200 dark:border-gray-700 text-center">
                    <div className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-1">Score</div>
                    {sub.is_graded ? (
                      <div className="text-lg font-bold text-gray-900 dark:text-white">
                        {sub.score} <span className="text-sm text-gray-400 font-normal">/ {assignment.max_score}</span>
                      </div>
                    ) : (
                      <div className="text-sm text-gray-400 font-medium py-1">Not Graded</div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
