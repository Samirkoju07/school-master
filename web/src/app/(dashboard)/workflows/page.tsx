'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Network, Plus, Play, Pause, Trash2, Loader2, Zap } from 'lucide-react';
import Modal from '@/components/Modal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const workflowSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  description: z.string().optional(),
  trigger_event: z.string().min(1, 'Trigger event is required'),
  action_type: z.string().min(1, 'Action type is required'),
});

type WorkflowFormValues = z.infer<typeof workflowSchema>;

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<WorkflowFormValues>({
    resolver: zodResolver(workflowSchema),
  });

  const fetchWorkflows = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/workflows');
      setWorkflows(response.data);
    } catch (error) {
      console.error('Error fetching workflows:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkflows();
  }, []);

  const onSubmit = async (data: WorkflowFormValues) => {
    try {
      await api.post('/workflows', {
        ...data,
        conditions: {},
        action_payload: {},
        is_active: true
      });
      setIsAddOpen(false);
      reset();
      fetchWorkflows();
    } catch (error) {
      console.error('Error adding workflow:', error);
      alert('Failed to create workflow');
    }
  };

  const toggleStatus = async (id: string, currentStatus: boolean) => {
    try {
      await api.put(`/workflows/${id}`, { is_active: !currentStatus });
      fetchWorkflows();
    } catch (error) {
      console.error('Error toggling status:', error);
      alert('Failed to update status');
    }
  };

  const deleteWorkflow = async (id: string) => {
    if (!confirm('Are you sure you want to delete this workflow?')) return;
    try {
      await api.delete(`/workflows/${id}`);
      fetchWorkflows();
    } catch (error) {
      console.error('Error deleting workflow:', error);
      alert('Failed to delete workflow');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-amber-100 dark:bg-amber-900/50 rounded-xl">
            <Network className="h-6 w-6 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Workflow Automation</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Automate administrative tasks and notifications.
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors"
        >
          <Plus className="-ml-1 mr-2 h-5 w-5" />
          Create Rule
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin h-8 w-8 text-indigo-600" /></div>
        ) : workflows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <div className="bg-gray-50 dark:bg-gray-900/50 p-4 rounded-full mb-4">
              <Zap className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-1">No workflows found</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm mb-6">
              Create automation rules to send emails on admission, notify parents on absence, and more.
            </p>
            <button
              onClick={() => setIsAddOpen(true)}
              className="text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 font-medium text-sm"
            >
              + Create your first rule
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {workflows.map((wf) => (
              <li key={wf.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{wf.name}</h3>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        wf.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                      }`}>
                        {wf.is_active ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    {wf.description && <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">{wf.description}</p>}
                    
                    <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
                      <span className="font-medium bg-gray-100 dark:bg-gray-900 px-2 py-1 rounded-md border border-gray-200 dark:border-gray-600">{wf.trigger_event}</span>
                      <span className="text-gray-400">→</span>
                      <span className="font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-2 py-1 rounded-md border border-indigo-100 dark:border-indigo-800/50">{wf.action_type}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 ml-4">
                    <button
                      onClick={() => toggleStatus(wf.id, wf.is_active)}
                      className="p-2 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
                      title={wf.is_active ? 'Pause rule' : 'Activate rule'}
                    >
                      {wf.is_active ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                    </button>
                    <button
                      onClick={() => deleteWorkflow(wf.id)}
                      className="p-2 text-gray-400 hover:text-red-600 transition-colors bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700"
                      title="Delete rule"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Create Automation Rule">
        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Rule Name</label>
            <input
              {...register('name')}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm"
              placeholder="e.g. Notify parents on absence"
            />
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Description (Optional)</label>
            <textarea
              {...register('description')}
              rows={2}
              className="mt-1 block w-full rounded-xl border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm"
            />
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-800/50 p-4 rounded-xl border border-gray-100 dark:border-gray-700">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" /> When this happens...
              </label>
              <select
                {...register('trigger_event')}
                className="block w-full rounded-lg border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm"
              >
                <option value="">Select trigger...</option>
                <option value="student_absent">Student marked absent</option>
                <option value="fee_overdue">Fee becomes overdue</option>
                <option value="exam_result_published">Exam result published</option>
                <option value="new_admission">New student admitted</option>
              </select>
              {errors.trigger_event && <p className="mt-1 text-xs text-red-500">{errors.trigger_event.message}</p>}
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-2">
                <Play className="h-4 w-4 text-indigo-500" /> Do this...
              </label>
              <select
                {...register('action_type')}
                className="block w-full rounded-lg border px-3 py-2 border-gray-300 dark:border-gray-700 dark:bg-gray-900 text-sm"
              >
                <option value="">Select action...</option>
                <option value="send_email">Send Email</option>
                <option value="send_sms">Send SMS</option>
                <option value="create_task">Create Task</option>
                <option value="generate_certificate">Generate Certificate</option>
              </select>
              {errors.action_type && <p className="mt-1 text-xs text-red-500">{errors.action_type.message}</p>}
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-colors"
            >
              {isSubmitting ? 'Creating...' : 'Create Rule'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
