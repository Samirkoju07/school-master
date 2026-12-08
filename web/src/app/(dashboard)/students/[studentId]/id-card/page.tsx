'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Printer, ArrowLeft, Loader2, Download } from 'lucide-react';
import QRCode from 'react-qr-code';

export default function StudentIdCardPage() {
  const { studentId } = useParams();
  const router = useRouter();
  const cardRef = useRef<HTMLDivElement>(null);

  const [student, setStudent] = useState<any>(null);
  const [tenant, setTenant] = useState<any>(null);
  const [schoolClass, setSchoolClass] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [studentRes, tenantRes] = await Promise.all([
          api.get(`/org/students/${studentId}`),
          api.get('/branding'),
        ]);
        setStudent(studentRes.data);
        setTenant(tenantRes.data);

        // Get class from enrollments
        const enrollments = studentRes.data.enrollments || [];
        if (enrollments.length > 0) {
          const classRes = await api.get(`/org/classes/${enrollments[0].class_id}`);
          setSchoolClass(classRes.data);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    if (studentId) fetchData();
  }, [studentId]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50 dark:bg-gray-900">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  if (!student || !tenant) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50 dark:bg-gray-900">
        <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Student not found</h2>
        <button onClick={() => router.back()} className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-xl">Go Back</button>
      </div>
    );
  }

  const theme = tenant.id_card_theme || 'modern';
  const primaryColor = tenant.primary_color || '#4f46e5';
  const emergencyUrl = typeof window !== 'undefined' ? `${window.location.origin}/emergency/${student.id}` : '';

  const handlePrint = () => window.print();

  // ─── SINGLE CARD (all info, front only, CR80 size 2.125" × 3.375") ──────────
  const renderCard = () => {
    // MODERN THEME
    if (theme === 'modern') {
      return (
        <div
          id="id-card-front"
          className="relative w-[2.125in] h-[3.375in] bg-white overflow-hidden rounded-xl shadow-2xl print:shadow-none print:rounded-none"
          style={{ fontFamily: "'Inter', sans-serif" }}
        >
          {/* Top color band */}
          <div className="absolute top-0 inset-x-0 h-[1.05in]" style={{ backgroundColor: primaryColor }} />
          <div className="absolute -top-8 -right-8 w-28 h-28 bg-white/15 rounded-full" />
          <div className="absolute top-2 -left-6 w-20 h-20 bg-white/10 rounded-full" />

          <div className="relative z-10 flex flex-col h-full">
            {/* Header */}
            <div className="flex flex-col items-center pt-2 pb-1 px-2">
              {tenant.logo_url && (
                <img src={tenant.logo_url} alt="Logo" className="h-7 object-contain bg-white/20 rounded-md px-1 mb-0.5" />
              )}
              <div className="text-[7.5px] font-bold text-white uppercase tracking-widest text-center leading-tight px-1">
                {tenant.school_name || 'School Name'}
              </div>
              <div className="text-[6px] text-white/70 uppercase tracking-widest mt-0.5">Student Identity Card</div>
            </div>

            {/* Photo */}
            <div className="flex justify-center -mt-1">
              <div className="w-[0.85in] h-[0.85in] rounded-xl overflow-hidden border-[3px] border-white shadow-lg bg-gray-100">
                {student.photo_url ? (
                  <img src={student.photo_url} alt="Student" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-500 text-2xl font-light">
                    {student.first_name?.[0]}{student.last_name?.[0]}
                  </div>
                )}
              </div>
            </div>

            {/* Name */}
            <div className="text-center mt-1.5 px-2">
              <div className="text-[11px] font-extrabold text-gray-900 uppercase tracking-wide leading-tight">
                {student.first_name} {student.last_name}
              </div>
              <div className="text-[7px] font-semibold uppercase tracking-widest mt-0.5" style={{ color: primaryColor }}>Student</div>
            </div>

            {/* Info grid */}
            <div className="mt-1.5 mx-2 bg-gray-50 rounded-lg p-1.5 space-y-0.5">
              {[
                ['ID No.', student.admission_number],
                ['Class', schoolClass?.name || '—'],
                ['D.O.B.', student.date_of_birth || '—'],
                ['Blood Grp', student.blood_group || '—'],
                ['Guardian', student.guardian_name],
                ['Contact', student.guardian_phone],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between items-center text-[7px]">
                  <span className="text-gray-500 font-medium w-[0.65in]">{label}</span>
                  <span className={`font-bold text-gray-900 text-right flex-1 ${label === 'Blood Grp' ? 'text-red-600' : ''}`}>{value}</span>
                </div>
              ))}
              {student.address && (
                <div className="flex items-start text-[7px]">
                  <span className="text-gray-500 font-medium w-[0.65in] shrink-0">Address</span>
                  <span className="font-medium text-gray-800 leading-tight text-right flex-1 line-clamp-2">{student.address}</span>
                </div>
              )}
            </div>

            {/* Footer: QR + signature */}
            <div className="flex items-end justify-between px-2 pb-1.5 mt-auto">
              <div className="flex flex-col items-center">
                <div className="p-0.5 bg-white border border-gray-200 rounded">
                  <QRCode value={emergencyUrl} size={30} />
                </div>
                <div className="text-[5px] text-gray-400 mt-0.5">Scan for info</div>
              </div>

              <div className="text-center">
                {tenant.signature_url ? (
                  <img src={tenant.signature_url} alt="Sig" className="h-4 mx-auto object-contain mix-blend-multiply" />
                ) : (
                  <div className="h-4 w-14 border-t border-gray-400" />
                )}
                <div className="text-[5.5px] text-gray-500 uppercase tracking-widest mt-0.5">Principal</div>
              </div>
            </div>

            {/* Bottom color strip */}
            <div className="h-[3px]" style={{ backgroundColor: primaryColor }} />
          </div>
        </div>
      );
    }

    // CLASSIC THEME
    if (theme === 'classic') {
      return (
        <div
          id="id-card-front"
          className="relative w-[2.125in] h-[3.375in] bg-white border-2 border-gray-900 overflow-hidden print:shadow-none"
          style={{ fontFamily: "'Georgia', serif" }}
        >
          {/* Header */}
          <div className="border-b-2 border-gray-900 py-1.5 px-2 flex flex-col items-center bg-gray-900">
            {tenant.logo_url && (
              <img src={tenant.logo_url} alt="Logo" className="h-6 object-contain mb-0.5 bg-white p-0.5 rounded" />
            )}
            <div className="text-[8px] font-bold text-white uppercase tracking-wider text-center">{tenant.school_name || 'School Name'}</div>
            <div className="text-[6px] text-gray-300 uppercase tracking-widest">Student Identity Card</div>
          </div>

          {/* Photo */}
          <div className="flex justify-center mt-2">
            <div className="w-[0.75in] h-[0.85in] border-2 border-gray-900 overflow-hidden">
              {student.photo_url ? (
                <img src={student.photo_url} alt="Student" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-500 text-xl">
                  {student.first_name?.[0]}{student.last_name?.[0]}
                </div>
              )}
            </div>
          </div>

          {/* Name */}
          <div className="text-center mt-1 px-2">
            <div className="text-[10px] font-bold text-gray-900 uppercase">{student.first_name} {student.last_name}</div>
            <div className="text-[6.5px] text-gray-500 uppercase tracking-widest mt-0.5">Student</div>
          </div>

          {/* Info table */}
          <div className="px-2 mt-1">
            <table className="w-full text-[7px] border-collapse">
              <tbody>
                {[
                  ['ID No.', student.admission_number],
                  ['Class', schoolClass?.name || '—'],
                  ['D.O.B.', student.date_of_birth || '—'],
                  ['Blood Grp', student.blood_group || '—'],
                  ['Guardian', student.guardian_name],
                  ['Contact', student.guardian_phone],
                ].map(([label, value]) => (
                  <tr key={label} className="border-b border-gray-200">
                    <td className="font-bold py-0.5 text-gray-700 w-[0.6in]">{label}</td>
                    <td className={`py-0.5 ${label === 'Blood Grp' ? 'text-red-700 font-bold' : 'text-gray-900'}`}>: {value}</td>
                  </tr>
                ))}
                {student.address && (
                  <tr>
                    <td className="font-bold py-0.5 text-gray-700 align-top">Address</td>
                    <td className="py-0.5 text-gray-900 leading-tight">: {student.address}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="absolute bottom-0 inset-x-0 border-t-2 border-gray-900 px-2 py-1 flex justify-between items-center bg-gray-50">
            <div className="p-0.5 bg-white border border-gray-900">
              <QRCode value={emergencyUrl} size={26} />
            </div>
            <div className="text-center">
              {tenant.signature_url ? (
                <img src={tenant.signature_url} alt="Sig" className="h-4 mx-auto object-contain" />
              ) : (
                <div className="h-4 w-12 border-t border-gray-600" />
              )}
              <div className="text-[5.5px] font-bold uppercase tracking-widest text-gray-600">Principal</div>
            </div>
          </div>
        </div>
      );
    }

    // ABSTRACT THEME
    if (theme === 'abstract') {
      return (
        <div
          id="id-card-front"
          className="relative w-[2.125in] h-[3.375in] bg-gray-950 overflow-hidden rounded-2xl shadow-2xl print:shadow-none print:rounded-none"
        >
          {/* Decorative shapes */}
          <div className="absolute -top-16 -left-16 w-36 h-36 rounded-full opacity-40" style={{ backgroundColor: primaryColor, filter: 'blur(20px)' }} />
          <div className="absolute -bottom-16 -right-16 w-44 h-44 rounded-full opacity-30" style={{ backgroundColor: primaryColor, filter: 'blur(30px)' }} />

          <div className="relative z-10 flex flex-col h-full p-3">
            {/* Header */}
            <div className="flex items-center justify-between">
              {tenant.logo_url && (
                <img src={tenant.logo_url} alt="Logo" className="h-6 object-contain bg-white/10 p-0.5 rounded" />
              )}
              <div className="text-right">
                <div className="text-[6.5px] text-white/50 uppercase tracking-widest">Student</div>
                <div className="text-[8px] font-bold text-white leading-tight text-right">{tenant.school_name || 'School'}</div>
              </div>
            </div>

            {/* Photo */}
            <div className="flex justify-center mt-2">
              <div className="w-[0.8in] h-[0.8in] rounded-full overflow-hidden border-2 border-white/20 shadow-xl">
                {student.photo_url ? (
                  <img src={student.photo_url} alt="Student" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gray-800 flex items-center justify-center text-white text-2xl font-light">
                    {student.first_name?.[0]}{student.last_name?.[0]}
                  </div>
                )}
              </div>
            </div>

            {/* Name */}
            <div className="text-center mt-1.5">
              <div className="text-[11px] font-bold text-white tracking-wide">{student.first_name} {student.last_name}</div>
              <div className="text-[7px] font-mono text-white/50 mt-0.5">{student.admission_number}</div>
            </div>

            {/* Info chips */}
            <div className="mt-2 grid grid-cols-2 gap-1">
              {[
                ['Class', schoolClass?.name || '—', false],
                ['Blood', student.blood_group || '—', true],
                ['DOB', student.date_of_birth || '—', false],
                ['Contact', student.guardian_phone, false],
              ].map(([label, value, isRed]) => (
                <div key={label as string} className="bg-white/10 rounded-md p-1 border border-white/5">
                  <div className="text-[5.5px] text-white/40 uppercase tracking-widest">{label as string}</div>
                  <div className={`text-[7px] font-semibold ${isRed ? 'text-red-400' : 'text-white'} leading-tight`}>{value as string}</div>
                </div>
              ))}
            </div>

            {/* Guardian */}
            <div className="mt-1 bg-white/5 rounded-md p-1 border border-white/5">
              <div className="text-[5.5px] text-white/40 uppercase tracking-widest">Guardian</div>
              <div className="text-[7px] text-white font-medium">{student.guardian_name}</div>
              {student.address && <div className="text-[6px] text-white/60 leading-tight mt-0.5 line-clamp-1">{student.address}</div>}
            </div>

            {/* Footer */}
            <div className="mt-auto flex items-end justify-between">
              <div className="flex flex-col items-center">
                <div className="p-0.5 bg-white rounded">
                  <QRCode value={emergencyUrl} size={28} />
                </div>
                <div className="text-[5px] text-white/40 mt-0.5">Emergency Info</div>
              </div>
              <div className="text-center">
                {tenant.signature_url ? (
                  <img src={tenant.signature_url} alt="Sig" className="h-4 mx-auto object-contain invert opacity-80" />
                ) : (
                  <div className="h-4 w-14 border-t border-white/20" />
                )}
                <div className="text-[5.5px] text-white/40 uppercase tracking-widest mt-0.5">Principal</div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // MINIMAL THEME (fallback)
    return (
      <div
        id="id-card-front"
        className="relative w-[2.125in] h-[3.375in] bg-white border border-gray-200 overflow-hidden print:shadow-none flex flex-col"
      >
        {/* Top accent */}
        <div className="h-1" style={{ backgroundColor: primaryColor }} />

        <div className="flex flex-col flex-1 p-2">
          {/* School */}
          <div className="flex items-center justify-between mb-2">
            <div className="text-[8px] font-bold text-gray-900 leading-tight w-2/3">{tenant.school_name || 'School'}</div>
            {tenant.logo_url && <img src={tenant.logo_url} alt="Logo" className="h-6 object-contain" />}
          </div>

          {/* Photo */}
          <div className="flex justify-center mb-2">
            <div className="w-[0.8in] h-[0.8in] rounded-full overflow-hidden border border-gray-200 bg-gray-50">
              {student.photo_url ? (
                <img src={student.photo_url} alt="Student" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 text-xl font-light">
                  {student.first_name?.[0]}{student.last_name?.[0]}
                </div>
              )}
            </div>
          </div>

          {/* Name */}
          <div className="text-center mb-2">
            <div className="text-[10px] font-semibold text-gray-900">{student.first_name} {student.last_name}</div>
            <div className="text-[7px] text-gray-500 font-mono mt-0.5">{student.admission_number}</div>
          </div>

          {/* Info */}
          <div className="space-y-0.5 flex-1">
            {[
              ['Class', schoolClass?.name || '—'],
              ['D.O.B.', student.date_of_birth || '—'],
              ['Blood', student.blood_group || '—'],
              ['Guardian', student.guardian_name],
              ['Contact', student.guardian_phone],
            ].map(([l, v]) => (
              <div key={l} className="flex justify-between text-[7px] border-b border-gray-100 pb-0.5">
                <span className="text-gray-500">{l}</span>
                <span className={`font-semibold text-gray-900 ${l === 'Blood' ? 'text-red-600' : ''}`}>{v}</span>
              </div>
            ))}
            {student.address && (
              <div className="text-[6.5px] text-gray-500 leading-tight mt-0.5 line-clamp-2">{student.address}</div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-end justify-between mt-1">
            <div>
              <div className="p-0.5 bg-white border border-gray-200">
                <QRCode value={emergencyUrl} size={26} />
              </div>
            </div>
            <div className="text-center">
              {tenant.signature_url ? (
                <img src={tenant.signature_url} alt="Sig" className="h-4 mx-auto object-contain mix-blend-multiply" />
              ) : (
                <div className="h-4 w-12 border-t border-gray-400" />
              )}
              <div className="text-[5.5px] text-gray-400 uppercase tracking-widest">Authority</div>
            </div>
          </div>
        </div>

        <div className="h-1" style={{ backgroundColor: primaryColor }} />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 pb-20 print:bg-white print:pb-0">

      {/* Toolbar */}
      <div className="print:hidden sticky top-0 z-50 bg-white/90 dark:bg-gray-900/90 backdrop-blur-lg border-b border-gray-200 dark:border-gray-800 px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Students
          </button>

          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 bg-gray-100 dark:bg-gray-800 rounded-lg text-xs font-medium text-gray-600 dark:text-gray-300">
              Theme: <span className="capitalize text-gray-900 dark:text-white">{theme}</span>
            </span>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium rounded-xl shadow transition-colors"
            >
              <Printer className="h-4 w-4" /> Print ID Card
            </button>
          </div>
        </div>
      </div>

      {/* Web Preview */}
      <div className="print:hidden max-w-4xl mx-auto pt-12 px-4">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">ID Card Preview</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2 text-sm">
            CR80 Card Size (2.125" × 3.375") · All information on one face
          </p>
        </div>

        <div className="flex flex-col items-center">
          {/* 3D hover card */}
          <div className="group [perspective:1200px]">
            <div className="relative transition-transform duration-700 [transform-style:preserve-3d] group-hover:[transform:rotateY(8deg)_rotateX(6deg)]">
              <div className="absolute -inset-4 rounded-3xl blur-2xl opacity-0 group-hover:opacity-60 transition-opacity duration-700"
                style={{ backgroundColor: primaryColor + '40' }} />
              {renderCard()}
            </div>
          </div>

          <p className="mt-8 text-xs text-gray-400 dark:text-gray-600">
            Hover to preview the 3D effect · Click Print to produce a physical card
          </p>
        </div>
      </div>

      {/* Print Layout */}
      <div className="hidden print:block">
        {renderCard()}
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: 2.125in 3.375in;
            margin: 0;
          }
          body {
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      ` }} />
    </div>
  );
}
