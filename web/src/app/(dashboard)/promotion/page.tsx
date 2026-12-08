'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { ArrowUpRight, Save, Search, Users, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function PromotionPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  
  const [sourceSessionId, setSourceSessionId] = useState('');
  const [sourceClassId, setSourceClassId] = useState('');
  const [targetSessionId, setTargetSessionId] = useState('');
  
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Individual student actions mapping: { studentId: { status, targetClassId } }
  const [actions, setActions] = useState<Record<string, { status: string, targetClassId?: string }>>({});

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      const [sessionsRes, classesRes] = await Promise.all([
        api.get('/org/academic-sessions'),
        api.get('/org/classes')
      ]);
      setSessions(sessionsRes.data);
      setClasses(classesRes.data);
    } catch (err) {
      console.error(err);
      setError('Failed to load sessions and classes.');
    }
  };

  const loadStudents = async () => {
    if (!sourceSessionId || !sourceClassId) {
      setError('Please select both source session and class.');
      return;
    }
    setError('');
    setSuccess('');
    setIsLoading(true);
    try {
      const res = await api.get(`/org/students?class_id=${sourceClassId}`);
      setStudents(res.data);
      
      const initialActions: Record<string, any> = {};
      res.data.forEach((stu: any) => {
        initialActions[stu.id] = { status: 'promoted', targetClassId: '' };
      });
      setActions(initialActions);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load students.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleActionChange = (studentId: string, field: string, value: string) => {
    setActions(prev => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        [field]: value
      }
    }));
  };

  const setBulkAction = (status: string) => {
    setActions(prev => {
      const newActions = { ...prev };
      Object.keys(newActions).forEach(id => {
        newActions[id].status = status;
        if (status !== 'promoted') {
          newActions[id].targetClassId = '';
        }
      });
      return newActions;
    });
  };

  const setBulkTargetClass = (classId: string) => {
    setActions(prev => {
      const newActions = { ...prev };
      Object.keys(newActions).forEach(id => {
        if (newActions[id].status === 'promoted') {
          newActions[id].targetClassId = classId;
        }
      });
      return newActions;
    });
  };

  const handleSubmit = async () => {
    if (!sourceSessionId || !sourceClassId || !targetSessionId) {
      setError('Please select target session.');
      return;
    }
    
    // Validate
    const payloadActions = students.map(stu => {
      const act = actions[stu.id];
      return {
        student_id: stu.id,
        status: act.status,
        target_class_id: act.status === 'promoted' ? act.targetClassId || undefined : undefined
      };
    });

    const invalid = payloadActions.find(a => a.status === 'promoted' && !a.target_class_id);
    if (invalid) {
      setError('All promoted students must have a destination class selected.');
      return;
    }

    setIsSubmitting(true);
    setError('');
    setSuccess('');

    try {
      await api.post('/org/promotions', {
        source_session_id: sourceSessionId,
        source_class_id: sourceClassId,
        target_session_id: targetSessionId,
        promotions: payloadActions
      });
      setSuccess('Students successfully processed for the new academic session.');
      setStudents([]); // Clear list on success
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to promote students.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <ArrowUpRight className="h-6 w-6 text-indigo-600" />
            Student Promotion & Upgrade
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Rollover students to the next academic session or semester.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 px-4 py-3 rounded-xl flex items-center">
          <AlertCircle className="h-5 w-5 mr-2" />
          {error}
        </div>
      )}

      {success && (
        <div className="bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 text-green-600 dark:text-green-400 px-4 py-3 rounded-xl flex items-center">
          <CheckCircle2 className="h-5 w-5 mr-2" />
          {success}
        </div>
      )}

      {/* Configuration Panel */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Step 1: Select Origin</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Source Academic Session</label>
            <select 
              value={sourceSessionId}
              onChange={e => setSourceSessionId(e.target.value)}
              className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select Session...</option>
              {sessions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Source Class</label>
            <select 
              value={sourceClassId}
              onChange={e => setSourceClassId(e.target.value)}
              className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select Class...</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <button 
              onClick={loadStudents}
              disabled={isLoading || !sourceSessionId || !sourceClassId}
              className="w-full flex items-center justify-center px-4 py-2.5 bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors font-medium disabled:opacity-50"
            >
              {isLoading ? <span className="animate-spin mr-2">⟳</span> : <Search className="h-4 w-4 mr-2" />}
              Fetch Roster
            </button>
          </div>
        </div>
      </div>

      {students.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Step 2: Destination Configuration</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
              <div className="lg:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Target Academic Session *</label>
                <select 
                  value={targetSessionId}
                  onChange={e => setTargetSessionId(e.target.value)}
                  className="w-full rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/30 dark:bg-indigo-900/10 px-4 py-2 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Select Next Session...</option>
                  {sessions.filter(s => s.id !== sourceSessionId).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Bulk Set Status</label>
                <select 
                  onChange={e => setBulkAction(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-1.5 text-sm"
                >
                  <option value="">-- Apply to all --</option>
                  <option value="promoted">Promote All</option>
                  <option value="repeated">Retain All</option>
                  <option value="graduated">Graduate All</option>
                </select>
              </div>
              
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Bulk Set Class (Promoted)</label>
                <select 
                  onChange={e => setBulkTargetClass(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-1.5 text-sm"
                >
                  <option value="">-- Apply to all promoted --</option>
                  {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-500 dark:text-gray-400">
              <thead className="bg-gray-50 dark:bg-gray-900 text-xs uppercase text-gray-700 dark:text-gray-300">
                <tr>
                  <th className="px-6 py-4 font-medium">Student Name</th>
                  <th className="px-6 py-4 font-medium">Action</th>
                  <th className="px-6 py-4 font-medium">Destination Class</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {students.map((student) => {
                  const act = actions[student.id];
                  if (!act) return null;
                  
                  return (
                    <tr key={student.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-medium text-xs mr-3">
                            {student.first_name[0]}{student.last_name[0]}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 dark:text-white">{student.first_name} {student.last_name}</p>
                            <p className="text-xs text-gray-500">Roll: {student.roll_number || 'N/A'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <select 
                          value={act.status}
                          onChange={(e) => handleActionChange(student.id, 'status', e.target.value)}
                          className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                            act.status === 'promoted' ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-900/20 dark:text-green-400' :
                            act.status === 'repeated' ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-900/20 dark:text-amber-400' :
                            'border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400'
                          }`}
                        >
                          <option value="promoted">Promote (Next Level)</option>
                          <option value="repeated">Retain (Same Level)</option>
                          <option value="graduated">Graduate / Leave</option>
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        {act.status === 'promoted' ? (
                          <select 
                            value={act.targetClassId || ''}
                            onChange={(e) => handleActionChange(student.id, 'targetClassId', e.target.value)}
                            className="rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-1.5 text-sm"
                          >
                            <option value="">Select Destination...</option>
                            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        ) : (
                          <span className="text-gray-400 dark:text-gray-500 text-xs">
                            {act.status === 'repeated' ? 'Remains in source class' : 'Leaves institution'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end bg-gray-50 dark:bg-gray-900/50">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || !targetSessionId}
              className="flex items-center px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors font-medium shadow-sm shadow-indigo-200 dark:shadow-none disabled:opacity-50"
            >
              {isSubmitting ? <span className="animate-spin mr-2">⟳</span> : <Save className="h-5 w-5 mr-2" />}
              Submit Promotions
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
