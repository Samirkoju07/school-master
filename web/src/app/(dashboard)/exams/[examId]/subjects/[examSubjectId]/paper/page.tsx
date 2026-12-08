'use client';

import { useState, useEffect, use } from 'react';
import { api } from '@/lib/api';
import { Loader2, Plus, ArrowLeft, Save, Edit2, Printer, Trash2, Wand2, GripVertical, Check } from 'lucide-react';
import Modal from '@/components/Modal';
import Link from 'next/link';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

// Type definitions
interface Question {
  id: string;
  content: string;
  marks: number;
  question_type: string;
  options: string[] | null;
}

interface QuestionSection {
  id: string;
  title: string;
  instructions: string;
  questions: Question[];
}

interface PaperDesignSettings {
  header_text: string | null;
  sub_header_text: string | null;
  primary_color: string;
  font_family: string;
  page_size: string;
  question_gap: string;
  show_logo: boolean;
}

interface QuestionPaper {
  id: string;
  exam_id: string;
  instructions: string;
  total_marks: number;
  duration_minutes: number;
  design_settings: PaperDesignSettings | null;
  sections: QuestionSection[];
}

// Utility to render text mixed with LaTeX
const MathContent = ({ content }: { content: string }) => {
  if (!content) return null;
  const blockParts = content.split(/(\$\$.*?\$\$)/g);
  return (
    <div className="whitespace-pre-wrap font-serif text-gray-800 dark:text-gray-200">
      {blockParts.map((part, i) => {
        if (part.startsWith('$$') && part.endsWith('$$')) {
          return <BlockMath key={i} math={part.slice(2, -2)} errorColor="#cc0000" />;
        }
        const inlineParts = part.split(/(\$.*?\$)/g);
        return inlineParts.map((inlinePart, j) => {
          if (inlinePart.startsWith('$') && inlinePart.endsWith('$')) {
            return <InlineMath key={`${i}-${j}`} math={inlinePart.slice(1, -1)} errorColor="#cc0000" />;
          }
          return <span key={`${i}-${j}`}>{inlinePart}</span>;
        });
      })}
    </div>
  );
};

export default function QuestionPaperBuilderPage({ params }: { params: Promise<{ examId: string, examSubjectId: string }> }) {
  const resolvedParams = use(params);
  const examId = resolvedParams.examId;
  const examSubjectId = resolvedParams.examSubjectId;
  const [exam, setExam] = useState<any>(null);
  const [branding, setBranding] = useState<any>(null);
  const [paper, setPaper] = useState<QuestionPaper>({
    id: '',
    exam_id: examId,
    instructions: 'Attempt all questions.\nCalculators are permitted where specified.',
    total_marks: 100,
    duration_minutes: 180,
    design_settings: {
      header_text: '',
      sub_header_text: '',
      primary_color: '#000000',
      font_family: 'serif',
      page_size: 'A4',
      question_gap: 'normal',
      show_logo: true
    },
    sections: []
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // AI Assistant Modal State
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [activeQuestionId, setActiveQuestionId] = useState<{ sectionId: string, questionId: string } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const [examRes, brandingRes] = await Promise.all([
          api.get(`/exams/${examId}`),
          api.get('/branding/')
        ]);
        setExam(examRes.data);
        setBranding(brandingRes.data);
        
        // Try to fetch existing paper
        try {
          const paperRes = await api.get(`/exams/${examId}/subjects/${examSubjectId}/paper`);
          if (paperRes.data && Object.keys(paperRes.data).length > 0) {
            // Check if sections are present, otherwise initialize empty
            const fetchedPaper = paperRes.data;
            if (!fetchedPaper.sections) fetchedPaper.sections = [];
            if (!fetchedPaper.design_settings) {
              fetchedPaper.design_settings = brandingRes.data.paper_design_settings || {
                header_text: '',
                sub_header_text: '',
                primary_color: '#000000',
                font_family: 'serif',
                page_size: 'A4',
                question_gap: 'normal',
                show_logo: true
              };
            }
            setPaper(fetchedPaper);
          }
        } catch (e) {
          // No existing paper, keep the initial state but apply global design settings
          console.log('No existing paper found, starting fresh');
          if (brandingRes.data.paper_design_settings) {
            setPaper(prev => ({
              ...prev,
              design_settings: brandingRes.data.paper_design_settings
            }));
          }
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [examId, examSubjectId]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.put(`/exams/${examId}/subjects/${examSubjectId}/paper`, paper);
      alert('Question paper saved successfully!');
    } catch (error) {
      console.error('Error saving paper:', error);
      alert('Failed to save question paper.');
    } finally {
      setIsSaving(false);
    }
  };

  const addSection = () => {
    setPaper(prev => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: `sec_${Date.now()}`,
          title: `Section ${String.fromCharCode(65 + prev.sections.length)}`,
          instructions: '',
          questions: []
        }
      ]
    }));
  };

  const updateSection = (sectionId: string, updates: Partial<QuestionSection>) => {
    setPaper(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === sectionId ? { ...s, ...updates } : s)
    }));
  };

  const removeSection = (sectionId: string) => {
    setPaper(prev => ({
      ...prev,
      sections: prev.sections.filter(s => s.id !== sectionId)
    }));
  };

  const addQuestion = (sectionId: string) => {
    setPaper(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === sectionId) {
          return {
            ...s,
            questions: [
              ...s.questions,
              {
                id: `q_${Date.now()}`,
                content: '',
                marks: 1,
                question_type: 'subjective',
                options: null
              }
            ]
          };
        }
        return s;
      })
    }));
  };

  const setSectionQuestionType = (sectionId: string, type: 'subjective' | 'mcq') => {
    setPaper(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === sectionId) {
          return {
            ...s,
            questions: s.questions.map(q => ({
              ...q,
              question_type: type,
              options: type === 'mcq' ? (q.options || ['', '', '', '']) : null
            }))
          };
        }
        return s;
      })
    }));
  };

  const updateQuestion = (sectionId: string, questionId: string, updates: Partial<Question>) => {
    setPaper(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === sectionId) {
          return {
            ...s,
            questions: s.questions.map(q => q.id === questionId ? { ...q, ...updates } : q)
          };
        }
        return s;
      })
    }));
  };

  const removeQuestion = (sectionId: string, questionId: string) => {
    setPaper(prev => ({
      ...prev,
      sections: prev.sections.map(s => {
        if (s.id === sectionId) {
          return {
            ...s,
            questions: s.questions.filter(q => q.id !== questionId)
          };
        }
        return s;
      })
    }));
  };

  const handleAiFormat = async () => {
    if (!aiInput.trim() || !activeQuestionId) return;
    setAiLoading(true);
    try {
      const res = await api.post('/ai/format-math', { raw_text: aiInput });
      const formattedLatex = res.data?.formatted_latex || '';
      
      // Update the active question with the formatted LaTeX
      const { sectionId, questionId } = activeQuestionId;
      setPaper(prev => {
        const newPaper = { ...prev };
        const secIndex = newPaper.sections.findIndex(s => s.id === sectionId);
        if (secIndex >= 0) {
          const qIndex = newPaper.sections[secIndex].questions.findIndex(q => q.id === questionId);
          if (qIndex >= 0) {
            const currentContent = newPaper.sections[secIndex].questions[qIndex].content;
            newPaper.sections[secIndex].questions[qIndex].content = currentContent + (currentContent ? '\n' : '') + formattedLatex;
          }
        }
        return newPaper;
      });
      
      setAiModalOpen(false);
      setAiInput('');
    } catch (error) {
      console.error('Error formatting math:', error);
      alert('Failed to format math. Ensure AI service is running.');
    } finally {
      setAiLoading(false);
    }
  };

  if (isLoading) {
    return <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin h-8 w-8 text-indigo-600" /></div>;
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20">
      {/* Header */}
      <div className="flex items-center gap-4 bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 sticky top-0 z-10">
        <Link href={`/exams/${examId}`} className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-500 hover:text-gray-900 dark:hover:text-gray-100">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Question Paper Builder</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">{exam?.title || 'Loading Exam...'}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Link href={`/exams/${examId}/subjects/${examSubjectId}/paper/print`} target="_blank" className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-4 py-2 text-sm font-semibold shadow-sm hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors">
            <Printer className="h-4 w-4 mr-2" />
            Print Preview
          </Link>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" /> : <Save className="-ml-1 mr-2 h-4 w-4" />}
            Save Paper
          </button>
        </div>
      </div>

      {/* Paper Settings */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 space-y-4">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-700 pb-2">Paper Settings</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Duration (Minutes)</label>
            <input 
              type="number" 
              value={paper.duration_minutes} 
              onChange={e => setPaper({...paper, duration_minutes: Number(e.target.value)})}
              className="mt-1 block w-full rounded-xl border border-gray-300 dark:border-gray-600 dark:bg-gray-700 px-3 py-2 text-gray-900 dark:text-white focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Total Marks</label>
            <input 
              type="number" 
              value={paper.total_marks} 
              onChange={e => setPaper({...paper, total_marks: Number(e.target.value)})}
              className="mt-1 block w-full rounded-xl border border-gray-300 dark:border-gray-600 dark:bg-gray-700 px-3 py-2 text-gray-900 dark:text-white focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">General Instructions</label>
            <textarea 
              rows={3}
              value={paper.instructions} 
              onChange={e => setPaper({...paper, instructions: e.target.value})}
              className="mt-1 block w-full rounded-xl border border-gray-300 dark:border-gray-600 dark:bg-gray-700 px-3 py-2 text-gray-900 dark:text-white focus:border-indigo-500 focus:ring-indigo-500 placeholder:text-gray-400"
              placeholder="e.g. Attempt all questions. Calculators are not allowed."
            />
          </div>
        </div>
      </div>

      {/* Sections & Questions */}
      <div className="space-y-6">
        {paper.sections.map((section, sIndex) => (
          <div key={section.id} className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="bg-gray-50 dark:bg-gray-900/50 p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="flex-1 w-full space-y-3">
                <div className="flex items-center gap-2">
                  <div className="cursor-move text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                    <GripVertical className="h-5 w-5" />
                  </div>
                  <input
                    type="text"
                    value={section.title}
                    onChange={e => updateSection(section.id, { title: e.target.value })}
                    className="font-semibold text-lg bg-transparent border-none focus:ring-0 p-0 text-gray-900 dark:text-white w-full placeholder:text-gray-400"
                    placeholder="Section Title (e.g. Section A)"
                  />
                </div>
                <div className="pl-7">
                  <input
                    type="text"
                    value={section.instructions}
                    onChange={e => updateSection(section.id, { instructions: e.target.value })}
                    className="text-sm bg-transparent border-b border-dashed border-gray-300 dark:border-gray-600 focus:border-indigo-500 focus:ring-0 p-1 text-gray-600 dark:text-gray-400 w-full placeholder:text-gray-400"
                    placeholder="Section instructions (e.g. Answer any 5 questions)"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 ml-7 sm:ml-0">
                <div className="flex bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden shadow-sm text-xs font-medium">
                  <button 
                    onClick={() => setSectionQuestionType(section.id, 'subjective')}
                    className="px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 border-r border-gray-200 dark:border-gray-700 transition-colors"
                  >
                    All Subjective
                  </button>
                  <button 
                    onClick={() => setSectionQuestionType(section.id, 'mcq')}
                    className="px-3 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 transition-colors"
                  >
                    All MCQ
                  </button>
                </div>
                <button 
                  onClick={() => removeSection(section.id)}
                  className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-4 pl-11 space-y-6">
              {section.questions.map((q, qIndex) => (
                <div key={q.id} className="group relative rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500 transition-all">
                  <div className="absolute -left-12 top-4 w-8 text-right font-medium text-gray-400">
                    Q{qIndex + 1}.
                  </div>
                  
                  <div className="p-4 space-y-4">
                    <div className="flex gap-4 items-start">
                      <div className="flex-1 space-y-2">
                        <div className="flex justify-between items-center mb-2">
                          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Question Content</label>
                          <select
                            value={q.question_type || 'subjective'}
                            onChange={e => {
                              const type = e.target.value;
                              updateQuestion(section.id, q.id, { 
                                question_type: type,
                                options: type === 'mcq' ? (q.options || ['', '', '', '']) : null
                              });
                            }}
                            className="text-sm rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-700 py-1"
                          >
                            <option value="subjective">Subjective (Text)</option>
                            <option value="mcq">Multiple Choice (MCQ)</option>
                          </select>
                        </div>
                        {/* Smart Input Area */}
                        <div className="relative">
                          <textarea
                            value={q.content}
                            onChange={e => updateQuestion(section.id, q.id, { content: e.target.value })}
                            rows={4}
                            className="block w-full rounded-xl border-gray-300 dark:border-gray-600 dark:bg-gray-900 text-gray-900 dark:text-white font-mono text-sm resize-y"
                            placeholder="Type question content here... Use $$x^2$$ for block math and $x$ for inline math."
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setActiveQuestionId({ sectionId: section.id, questionId: q.id });
                              setAiModalOpen(true);
                            }}
                            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900 transition-colors shadow-sm"
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            AI Format Math
                          </button>
                        </div>

                        {/* MCQ Options Input Area */}
                        {q.question_type === 'mcq' && q.options && (
                          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 dark:bg-gray-900/30 p-3 rounded-xl border border-gray-200 dark:border-gray-700">
                            {q.options.map((opt, optIdx) => (
                              <div key={optIdx} className="flex items-center gap-2">
                                <span className="font-bold text-gray-500 w-5 text-sm">{String.fromCharCode(65 + optIdx)}.</span>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={e => {
                                    const newOptions = [...q.options!];
                                    newOptions[optIdx] = e.target.value;
                                    updateQuestion(section.id, q.id, { options: newOptions });
                                  }}
                                  placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                  className="w-full text-sm rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-800"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {/* Preview Area */}
                        {q.content && (
                          <div className="mt-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700">
                            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 block">Preview</span>
                            <MathContent content={q.content} />
                          </div>
                        )}
                      </div>
                      
                      <div className="w-24 shrink-0 space-y-2">
                        <label className="block text-xs font-medium text-gray-500">Marks</label>
                        <input
                          type="number"
                          value={q.marks}
                          onChange={e => updateQuestion(section.id, q.id, { marks: Number(e.target.value) })}
                          className="block w-full rounded-lg border-gray-300 dark:border-gray-600 dark:bg-gray-700 text-center text-sm py-1.5"
                        />
                        <button
                          onClick={() => removeQuestion(section.id, q.id)}
                          className="w-full mt-2 inline-flex justify-center items-center py-1.5 text-xs text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <button
                onClick={() => addQuestion(section.id)}
                className="w-full py-3 rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-500 hover:text-indigo-600 hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 dark:hover:border-indigo-700 transition-all flex items-center justify-center gap-2 text-sm font-medium"
              >
                <Plus className="h-4 w-4" />
                Add Question
              </button>
            </div>
          </div>
        ))}

        <button
          onClick={addSection}
          className="w-full py-4 rounded-2xl border-2 border-dashed border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/10 transition-all flex items-center justify-center gap-2 font-medium"
        >
          <Plus className="h-5 w-5" />
          Add New Section
        </button>
      </div>

      {/* AI Format Modal */}
      <Modal isOpen={aiModalOpen} onClose={() => setAiModalOpen(false)} title="AI Math Formatter">
        <div className="mt-4 space-y-4">
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Type your math equation in plain English. The AI will convert it to formatted LaTeX and insert it into your question.
          </p>
          <textarea
            rows={4}
            value={aiInput}
            onChange={e => setAiInput(e.target.value)}
            placeholder='e.g. "Integral of x squared from 0 to 1" or "Matrix A is 2 by 2 with elements 1, 2, 3, 4"'
            className="w-full rounded-xl border border-gray-300 dark:border-gray-600 dark:bg-gray-700 p-3 text-sm focus:ring-indigo-500 focus:border-indigo-500"
          />
          <div className="flex justify-end gap-3 pt-2">
            <button
              onClick={() => setAiModalOpen(false)}
              className="px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl"
            >
              Cancel
            </button>
            <button
              onClick={handleAiFormat}
              disabled={aiLoading || !aiInput.trim()}
              className="inline-flex items-center px-4 py-2 text-sm text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm disabled:opacity-50"
            >
              {aiLoading ? (
                <><Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" /> Formatting...</>
              ) : (
                <><Check className="-ml-1 mr-2 h-4 w-4" /> Format & Insert</>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
