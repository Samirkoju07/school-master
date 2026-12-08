'use client';

import { useState, useEffect, use } from 'react';
import { api } from '@/lib/api';
import { Loader2, Printer, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';

// Utility to render text mixed with LaTeX
const MathContent = ({ content }: { content: string }) => {
  if (!content) return null;
  const blockParts = content.split(/(\$\$.*?\$\$)/g);
  return (
    <div className="whitespace-pre-wrap font-serif text-black leading-relaxed">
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

export default function QuestionPaperPrintPage({ params }: { params: Promise<{ examId: string, examSubjectId: string }> }) {
  const resolvedParams = use(params);
  const examId = resolvedParams.examId;
  const examSubjectId = resolvedParams.examSubjectId;
  const [exam, setExam] = useState<any>(null);
  const [paper, setPaper] = useState<any>(null);
  const [branding, setBranding] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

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
        
        try {
          const paperRes = await api.get(`/exams/${examId}/subjects/${examSubjectId}/paper`);
          const fetchedPaper = paperRes.data;
          if (!fetchedPaper.design_settings && brandingRes.data?.paper_design_settings) {
            fetchedPaper.design_settings = brandingRes.data.paper_design_settings;
          }
          setPaper(fetchedPaper);
        } catch (err: any) {
          if (err.response?.status !== 404) {
            console.error('Error fetching paper data:', err);
          }
          setPaper(null);
        }
      } catch (error) {
        console.error('Error fetching print data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [examId]);

  if (isLoading) {
    return <div className="flex justify-center items-center min-h-screen"><Loader2 className="animate-spin h-8 w-8 text-indigo-600" /></div>;
  }

  if (!paper) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <p className="text-gray-500 mb-4">No question paper found for this exam.</p>
        <Link href={`/exams/${examId}/subjects/${examSubjectId}/paper`} className="text-indigo-600 hover:underline">
          Go back to builder
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen text-black print:bg-white print:p-0 p-8">
      <style dangerouslySetInnerHTML={{__html: `
        :root {
          --primary-color: ${paper.design_settings?.primary_color || '#000000'};
        }
        @media print {
          @page { margin: 10mm; size: ${paper.design_settings?.page_size || 'A4'} portrait; }
          body { background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .no-print { display: none !important; }
          .break-inside-avoid { page-break-inside: avoid; break-inside: avoid; }
          .page-break-after { page-break-after: always; break-after: page; }
          .katex-display { margin: 1em 0; }
        }
        .theme-border { border-color: var(--primary-color); }
        .theme-text { color: var(--primary-color); }
      `}} />

      {/* Floating Actions */}
      <div className="no-print fixed bottom-8 right-8 flex gap-4 z-50">
        <Link href={`/exams/${examId}/paper`} className="flex h-14 items-center gap-2 rounded-full bg-white px-6 shadow-lg border border-gray-200 text-gray-700 hover:bg-gray-50 transition-all font-medium">
          <ArrowLeft className="h-5 w-5" />
          Back to Builder
        </Link>
        <button 
          onClick={() => window.print()}
          className="flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-6 shadow-lg text-white hover:bg-indigo-700 hover:shadow-xl transition-all font-medium"
        >
          <Printer className="h-5 w-5" />
          Print Paper
        </button>
      </div>

      {/* Printable Area */}
      <div 
        className={`mx-auto print:max-w-none print:mx-0 font-${paper.design_settings?.font_family || 'serif'}`}
        style={{ 
          maxWidth: paper.design_settings?.page_size === 'A5' ? '148mm' : 
                    paper.design_settings?.page_size === 'Letter' || paper.design_settings?.page_size === 'Legal' ? '216mm' : '210mm'
        }}
      >
        {/* Header */}
        <div className="text-center mb-4 border-b-2 theme-border pb-4">
          {paper.design_settings?.show_logo !== false && branding?.logo_url && (
            <img src={branding.logo_url} alt="School Logo" className="h-16 mx-auto mb-2 object-contain" />
          )}
          
          <h1 className="text-2xl font-bold uppercase tracking-wider mb-1 theme-text">
            {paper.design_settings?.header_text || branding?.school_name || 'EDUOS HIGH SCHOOL'}
          </h1>
          
          {paper.design_settings?.sub_header_text && (
            <h2 className="text-lg font-medium mb-1 theme-text">{paper.design_settings.sub_header_text}</h2>
          )}
          <h2 className="text-lg font-semibold mb-1">{exam?.title || 'Examination'}</h2>
          
          <div className="flex justify-between items-end mt-4 text-sm font-medium">
            <div className="text-left space-y-1">
              <div><span className="font-bold">Date:</span> ___________________</div>
              <div><span className="font-bold">Name:</span> ___________________</div>
            </div>
            <div className="text-right space-y-1">
              <div><span className="font-bold">Duration:</span> {paper.duration_minutes} Minutes</div>
              <div><span className="font-bold">Total Marks:</span> {paper.total_marks}</div>
            </div>
          </div>
        </div>

        {/* General Instructions */}
        {paper.instructions && (
          <div className="mb-6 p-3 border border-gray-300 rounded-sm bg-gray-50 print:bg-transparent break-inside-avoid">
            <h3 className="font-bold text-sm uppercase mb-1">General Instructions:</h3>
            <div className="whitespace-pre-wrap text-sm leading-snug">{paper.instructions}</div>
          </div>
        )}

        {/* Sections */}
        <div className="space-y-6">
          {paper.sections?.map((section: any, sIndex: number) => (
            <div key={section.id} className="section-container">
              {/* Section Header */}
              <div className="text-center mb-6 break-inside-avoid">
                <h3 className="font-bold text-lg underline uppercase theme-text">{section.title}</h3>
                {section.instructions && (
                  <p className="italic text-sm mt-2">{section.instructions}</p>
                )}
              </div>

              {/* Questions */}
              <div className={
                paper.design_settings?.question_gap === 'compact' ? 'space-y-3' :
                paper.design_settings?.question_gap === 'relaxed' ? 'space-y-12' : 
                'space-y-6'
              }>
                {section.questions?.map((q: any, qIndex: number) => (
                  <div key={q.id} className="flex gap-4 break-inside-avoid">
                    <div className="font-bold shrink-0 w-8 theme-text">{qIndex + 1}.</div>
                    <div className="flex-1">
                      <MathContent content={q.content} />
                      {q.question_type === 'mcq' && q.options && (
                        <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 pl-4">
                          {q.options.map((opt: string, optIdx: number) => (
                            <div key={optIdx} className="flex gap-2">
                              <span className="font-semibold">{String.fromCharCode(65 + optIdx)}.</span>
                              <span>{opt}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="font-bold shrink-0 w-12 text-right">[{q.marks}]</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        
        {/* End of paper marker */}
        <div className="mt-16 text-center font-bold text-sm italic tracking-widest uppercase">
          *** End of Question Paper ***
        </div>
      </div>
    </div>
  );
}
