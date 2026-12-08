'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { Sparkles, BookOpen, Send, Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';

const planSchema = z.object({
  topic: z.string().min(3, 'Topic must be at least 3 characters'),
  gradeLevel: z.string().min(1, 'Grade level is required'),
  duration: z.string().min(1, 'Duration is required'),
});

type PlanFormValues = z.infer<typeof planSchema>;

export default function AILessonPlannerPage() {
  const [lessonPlan, setLessonPlan] = useState<string | null>(null);
  
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<PlanFormValues>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      duration: '45 mins'
    }
  });

  const onSubmit = async (data: PlanFormValues) => {
    try {
      setLessonPlan(null);
      const response = await api.post('/ai/lesson-plan', {
        topic: data.topic,
        grade_level: data.gradeLevel,
        duration: data.duration,
      });
      setLessonPlan(response.data.plan || response.data.message || 'Lesson plan generated successfully.');
    } catch (error: any) {
      console.error('Error generating lesson plan:', error);
      setLessonPlan(error.response?.data?.error || 'Failed to generate lesson plan.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-indigo-100 dark:bg-indigo-900/50 rounded-xl">
          <Sparkles className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">AI Lesson Planner</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Generate comprehensive, engaging lesson plans in seconds.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-6">
          <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
            <h2 className="font-semibold text-gray-900 dark:text-white mb-4">Plan Parameters</h2>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Topic</label>
                <input
                  {...register('topic')}
                  placeholder="e.g. The Solar System"
                  className="mt-1 block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm"
                />
                {errors.topic && <p className="mt-1 text-xs text-red-500">{errors.topic.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Grade Level</label>
                <select
                  {...register('gradeLevel')}
                  className="mt-1 block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm"
                >
                  <option value="">Select...</option>
                  <option value="Elementary">Elementary (K-5)</option>
                  <option value="Middle School">Middle School (6-8)</option>
                  <option value="High School">High School (9-12)</option>
                </select>
                {errors.gradeLevel && <p className="mt-1 text-xs text-red-500">{errors.gradeLevel.message}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Duration</label>
                <input
                  {...register('duration')}
                  placeholder="e.g. 45 mins"
                  className="mt-1 block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm"
                />
                {errors.duration && <p className="mt-1 text-xs text-red-500">{errors.duration.message}</p>}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors disabled:opacity-50 mt-4"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Send className="-ml-1 mr-2 h-4 w-4" />
                    Generate Plan
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="md:col-span-2">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 min-h-[400px] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-gray-500" />
                Generated Output
              </h2>
            </div>
            
            <div className="p-6 flex-1 overflow-y-auto">
              {isSubmitting ? (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-4">
                  <div className="relative">
                    <div className="absolute inset-0 bg-indigo-400 blur-xl opacity-20 rounded-full animate-pulse"></div>
                    <Sparkles className="h-12 w-12 text-indigo-500 animate-pulse relative z-10" />
                  </div>
                  <p className="text-sm">Weaving educational magic...</p>
                </div>
              ) : lessonPlan ? (
                <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
                  {lessonPlan}
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-3">
                  <BookOpen className="h-12 w-12 opacity-20" />
                  <p className="text-sm">Fill out the parameters and click generate.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
