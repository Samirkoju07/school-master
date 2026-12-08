'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Loader2, ArrowLeft, Printer } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'react-qr-code';
import html2canvas from 'html2canvas';

export default function IDCardPreviewPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const type = searchParams.get('type');
  const id = searchParams.get('id');

  const [tenant, setTenant] = useState<any>(null);
  const [person, setPerson] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [schoolClass, setSchoolClass] = useState<any>(null);

  useEffect(() => {
    if (!type || !id) return;
    fetchData();
  }, [type, id]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [tenantRes, personRes] = await Promise.all([
        api.get('/tenants/me'),
        api.get(`/org/${type === 'students' ? 'students' : 'staff'}/${id}`)
      ]);
      setTenant(tenantRes.data);
      setPerson(personRes.data);

      if (type === 'students') {
        const enrollments = personRes.data.enrollments || [];
        if (enrollments.length > 0) {
          const classRes = await api.get(`/org/classes/${enrollments[0].class_id}`);
          setSchoolClass(classRes.data);
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading || !tenant || !person) {
    return (
      <div className="flex justify-center items-center h-[60vh]">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  const theme = tenant.id_card_theme || 'alpha';
  const template = theme === 'classic' || theme === 'minimal'
    ? 'classic'
    : theme === 'custom'
      ? 'custom'
      : 'alpha';
  const config = tenant.id_card_config || { primaryColor: '#0056b3', secondaryColor: '#f1c40f' };

  const handlePrint = () => {
    window.print();
  };

  const handleSaveToProfile = async () => {
    const el = document.getElementById('id-card-container');
    if (!el) return;
    setIsSaving(true);
    try {
      const canvas = await html2canvas(el, { scale: 2, useCORS: true });
      canvas.toBlob(async (blob) => {
        if (!blob) throw new Error('Could not generate image');
        
        const formData = new FormData();
        formData.append('file', blob, 'id_card.png');
        formData.append('directory', 'id_cards');
        
        const uploadRes = await api.post('/file-media/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        const url = uploadRes.data.url;
        await api.patch(`/org/${type === 'students' ? 'students' : 'staff'}/${id}`, { id_card_url: url });
        
        alert('ID Card successfully saved to profile!');
      }, 'image/png');
    } catch (err) {
      console.error(err);
      alert('Failed to save ID Card.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header - Hidden when printing */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-4">
          <Link href="/id-cards" className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">ID Card Preview</h1>
        </div>
        <div className="flex gap-3">
          <button
            onClick={handleSaveToProfile}
            disabled={isSaving}
            className="inline-flex items-center justify-center rounded-xl bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 transition-all dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700 dark:hover:bg-gray-750"
          >
            {isSaving ? <Loader2 className="-ml-1 mr-2 h-5 w-5 animate-spin" /> : null}
            Save to Profile
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 transition-all"
          >
            <Printer className="-ml-1 mr-2 h-5 w-5" />
            Print Card
          </button>
        </div>
      </div>

      <div className="flex justify-center">
        {template === 'alpha' && (
          <AlphaTemplate person={person} tenant={tenant} schoolClass={schoolClass} config={config} type={type} />
        )}
        {template === 'classic' && (
          <ClassicTemplate person={person} tenant={tenant} schoolClass={schoolClass} config={config} type={type} />
        )}
        {template === 'custom' && (
          <CustomTemplate person={person} tenant={tenant} schoolClass={schoolClass} config={config} type={type} />
        )}
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          @page { size: 2.125in 3.375in; margin: 0; }
          body * { visibility: hidden; }
          #id-card-container, #id-card-container * { visibility: visible; }
          #id-card-container {
            position: absolute;
            left: 0;
            top: 0;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}} />
    </div>
  );
}

// Alpha Portrait Template (Vertical, Curved layered background)
function AlphaTemplate({ person, tenant, schoolClass, config, type }: any) {
  const qrUrl = typeof window !== 'undefined' ? `${window.location.origin}/emergency/${person.id}` : '';

  return (
    <div id="id-card-container" className="bg-white rounded-[24px] shadow-2xl overflow-hidden relative" style={{ width: '320px', height: '520px', border: '1px solid #eaeaea' }}>
      
      {/* Modern Gradient & Glass Background SVG */}
      <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 320 520">
        <defs>
          <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#f8f9fa" />
          </linearGradient>
          <linearGradient id="primaryGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={config.primaryColor} />
            <stop offset="100%" stopColor={config.secondaryColor} />
          </linearGradient>
        </defs>
        <rect width="320" height="520" fill="url(#bgGrad)" />
        
        {/* Soft Modern Curves */}
        <path d="M0 0 L320 0 L320 180 Q160 220 0 160 Z" fill="url(#primaryGrad)" fillOpacity="0.95" />
        <path d="M0 0 L320 0 L320 150 Q160 200 0 130 Z" fill={config.primaryColor} fillOpacity="0.3" />
        
        {/* Bottom Accent */}
        <path d="M0 520 L320 520 L320 480 Q160 460 0 490 Z" fill={config.primaryColor} fillOpacity="0.1" />
      </svg>

      <div className="relative z-10 flex flex-col h-full">
        {/* Header (Logo & School Name) */}
        <div className="text-center pt-6 px-4 flex flex-col items-center">
          {tenant.logo_url && (
            <img src={tenant.logo_url} alt="Logo" className="h-10 mb-2 object-contain drop-shadow-md" />
          )}
          <h2 className="text-[18px] font-bold text-white uppercase tracking-wider drop-shadow-sm leading-tight">
            {tenant.name}
          </h2>
          <p className="text-[10px] text-white/90 font-medium mt-1">
            {tenant.address || 'Knowledge is Power'}
          </p>
        </div>

        {/* Photo Container */}
        <div className="mt-6 flex justify-center">
          <div className="w-32 h-32 rounded-2xl overflow-hidden border-[4px] shadow-[0_8px_16px_rgba(0,0,0,0.1)] bg-gray-100 p-1" style={{ borderColor: 'white' }}>
            <div className="w-full h-full rounded-xl overflow-hidden relative">
              {person.photo_url ? (
                <img src={person.photo_url} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex justify-center items-center text-4xl text-gray-400 font-bold bg-gray-200">
                  {person.first_name[0]}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Name Bar */}
        <div className="mt-5 flex flex-col items-center px-4">
          <h3 className="text-2xl font-black text-gray-900 uppercase tracking-tight text-center w-full truncate">
            {person.first_name} {person.last_name}
          </h3>
          <div 
            className="mt-1 px-4 py-1 rounded-full text-[11px] font-bold tracking-widest uppercase text-white shadow-sm"
            style={{ backgroundColor: config.primaryColor }}
          >
            {type === 'students' ? `Class ${schoolClass?.name || ''}` : 'Staff Member'}
          </div>
        </div>

        {/* Details Section */}
        <div className="mt-5 px-8 text-[11px] flex flex-col gap-2 font-semibold text-gray-600">
          {type === 'students' ? (
            <>
              <div className="flex justify-between border-b border-gray-100 pb-1">
                <span className="text-gray-400">Roll No</span>
                <span className="text-gray-800">{person.roll_number || 'N/A'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-100 pb-1">
                <span className="text-gray-400">D.O.B</span>
                <span className="text-gray-800">{person.date_of_birth ? new Date(person.date_of_birth).toLocaleDateString() : 'N/A'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-100 pb-1">
                <span className="text-gray-400">Phone</span>
                <span className="text-gray-800">{person.phone || person.guardian_phone || 'N/A'}</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between border-b border-gray-100 pb-1">
                <span className="text-gray-400">Emp ID</span>
                <span className="text-gray-800">{person.employee_id || 'N/A'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-100 pb-1">
                <span className="text-gray-400">Phone</span>
                <span className="text-gray-800">{person.phone || 'N/A'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-100 pb-1">
                <span className="text-gray-400">Email</span>
                <span className="text-gray-800 truncate max-w-[120px]">{person.email || 'N/A'}</span>
              </div>
            </>
          )}
        </div>

        {/* Footer (QR & Signature) */}
        <div className="absolute bottom-5 left-0 w-full px-6 flex justify-between items-end">
          {/* Smart QR Scanner */}
          <div className="flex flex-col items-center bg-white p-1.5 rounded-lg shadow-sm border border-gray-100">
            {qrUrl && <QRCode value={qrUrl} size={48} level="M" fgColor={config.primaryColor} />}
            <span className="text-[7px] font-bold text-gray-500 mt-1 uppercase tracking-wider">Scan if Lost</span>
          </div>

          {/* Signature */}
          <div className="flex flex-col items-end">
            {tenant.signature_url ? (
              <img src={tenant.signature_url} alt="Signature" className="h-10 object-contain mb-1" />
            ) : (
              <div className="h-10 mb-1 flex items-end">
                <span className="font-writing text-lg" style={{ color: config.primaryColor }}>Authorized</span>
              </div>
            )}
            <span className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">
              Principal
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Classic Minimal Template (Horizontal)
function ClassicTemplate({ person, tenant, schoolClass, config, type }: any) {
  const qrUrl = typeof window !== 'undefined' ? `${window.location.origin}/emergency/${person.id}` : '';

  return (
    <div id="id-card-container" className="bg-white rounded-[20px] shadow-2xl overflow-hidden relative flex" style={{ width: '480px', height: '280px', border: `1px solid #eaeaea` }}>
      
      {/* Background Subtle Gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-white to-gray-50 z-0"></div>

      {/* Left Color Bar */}
      <div className="w-8 h-full absolute left-0 top-0 z-10" style={{ backgroundColor: config.primaryColor }}></div>
      <div className="w-2 h-full absolute left-8 top-0 z-10" style={{ backgroundColor: config.secondaryColor }}></div>
      
      <div className="pl-14 pr-6 py-6 flex flex-col justify-between w-full h-full relative z-20">
        
        {/* Header (Logo & Name) */}
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            {tenant.logo_url && (
              <img src={tenant.logo_url} alt="Logo" className="h-10 w-10 object-contain drop-shadow-sm" />
            )}
            <div>
              <h2 className="text-[20px] font-black uppercase tracking-wider leading-tight text-gray-900" style={{ color: config.primaryColor }}>
                {tenant.name}
              </h2>
              <div className="text-[10px] text-gray-500 mt-0.5 uppercase tracking-[0.2em] font-bold">
                {type === 'students' ? 'Student Identity Card' : 'Staff Identity Card'}
              </div>
            </div>
          </div>
          
          {/* Smart QR Scanner on Top Right for Horizontal */}
          <div className="flex flex-col items-center bg-white p-1 rounded-md shadow-sm border border-gray-100">
            {qrUrl && <QRCode value={qrUrl} size={40} level="M" fgColor={config.primaryColor} />}
            <span className="text-[6px] font-bold text-gray-500 mt-0.5 uppercase tracking-widest">Scan if Lost</span>
          </div>
        </div>

        <div className="flex gap-6 mt-4 items-center">
          {/* Profile Picture */}
          <div className="w-28 h-28 rounded-2xl overflow-hidden border-[3px] shadow-[0_4px_12px_rgba(0,0,0,0.08)] flex-shrink-0 bg-white" style={{ borderColor: config.secondaryColor }}>
            {person.photo_url ? (
              <img src={person.photo_url} alt="Profile" className="w-full h-full object-cover p-0.5 rounded-[14px]" />
            ) : (
              <div className="w-full h-full flex justify-center items-center text-4xl text-gray-400 font-bold bg-gray-50">
                {person.first_name[0]}
              </div>
            )}
          </div>
          
          {/* User Details */}
          <div className="flex-1 flex flex-col justify-center">
            <h3 className="text-[22px] font-black text-gray-900 uppercase tracking-tight leading-none mb-1">
              {person.first_name} {person.last_name}
            </h3>
            
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 mt-3 text-[11px] font-semibold text-gray-600">
              {type === 'students' ? (
                <>
                  <div className="flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Class</span><span className="text-gray-800">{schoolClass?.name || 'N/A'}</span></div>
                  <div className="flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Roll No</span><span className="text-gray-800">{person.roll_number || 'N/A'}</span></div>
                  <div className="flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">D.O.B</span><span className="text-gray-800">{person.date_of_birth ? new Date(person.date_of_birth).toLocaleDateString() : 'N/A'}</span></div>
                  <div className="flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Phone</span><span className="text-gray-800">{person.phone || person.guardian_phone || 'N/A'}</span></div>
                  <div className="col-span-2 flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Guardian</span><span className="text-gray-800 truncate">{person.guardian_name || 'N/A'}</span></div>
                </>
              ) : (
                <>
                  <div className="flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Emp ID</span><span className="text-gray-800">{person.employee_id || 'N/A'}</span></div>
                  <div className="flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Phone</span><span className="text-gray-800">{person.phone || 'N/A'}</span></div>
                  <div className="col-span-2 flex justify-between border-b border-gray-100 pb-0.5"><span className="text-gray-400">Email</span><span className="text-gray-800 truncate">{person.email || 'N/A'}</span></div>
                </>
              )}
            </div>
          </div>
        </div>
        
        {/* Footer */}
        <div className="flex justify-between items-end mt-1">
          <div className="text-[9px] font-medium text-gray-400 max-w-[200px] leading-tight">
            {tenant.address}
          </div>
          <div className="text-center flex flex-col items-center">
            {tenant.signature_url ? (
              <img src={tenant.signature_url} alt="Signature" className="h-6 object-contain mb-0.5 border-b border-gray-200 pb-0.5 px-2" />
            ) : (
              <div className="h-6 mb-0.5 border-b border-gray-200 w-24"></div>
            )}
            <span className="text-[8px] font-bold tracking-widest text-gray-400 uppercase">Authorized Signatory</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Custom Template (Background Image Uploaded)
function CustomTemplate({ person, tenant, schoolClass, config, type }: any) {
  const bgUrl = config.customBackgroundUrl;
  
  return (
    <div id="id-card-container" className="bg-white rounded-xl shadow-2xl overflow-hidden relative" style={{ width: '320px', height: '520px', border: '1px solid #eee' }}>
      
      {/* Uploaded Background Image */}
      {bgUrl ? (
        <img src={bgUrl} alt="Background" className="absolute inset-0 w-full h-full object-cover z-0" />
      ) : (
        <div className="absolute inset-0 w-full h-full bg-gray-100 flex items-center justify-center z-0 text-gray-400 text-sm text-center px-4">
          No custom background uploaded.<br/>Please upload one in Settings.
        </div>
      )}

      {/* Overlay Content Box (White semi-transparent) */}
      <div className="relative z-10 w-full h-full flex flex-col justify-center items-center px-6">
        <div className="w-full bg-white/90 backdrop-blur-sm p-4 rounded-2xl shadow-lg border border-white/50 flex flex-col items-center">
          
          {/* Photo */}
          <div className="w-24 h-24 rounded-full overflow-hidden border-2 shadow-sm mb-3" style={{ borderColor: config.primaryColor }}>
            {person.photo_url ? (
              <img src={person.photo_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex justify-center items-center text-3xl text-gray-400 font-bold bg-gray-100">
                {person.first_name[0]}
              </div>
            )}
          </div>
          
          {/* Name & Title */}
          <h3 className="text-xl font-bold text-gray-900 uppercase text-center w-full truncate">
            {person.first_name} {person.last_name}
          </h3>
          <div className="text-[10px] font-bold tracking-widest uppercase mb-4" style={{ color: config.primaryColor }}>
            {type === 'students' ? 'Student' : 'Staff'}
          </div>

          {/* Details Grid */}
          <div className="w-full text-xs flex flex-col gap-1.5 font-medium text-gray-700">
            {type === 'students' ? (
              <>
                <div className="flex justify-between border-b border-gray-200 pb-1"><span className="text-gray-500">Class</span><span>{schoolClass?.name || 'N/A'}</span></div>
                <div className="flex justify-between border-b border-gray-200 pb-1"><span className="text-gray-500">Roll No</span><span>{person.roll_number || 'N/A'}</span></div>
                <div className="flex justify-between border-b border-gray-200 pb-1"><span className="text-gray-500">D.O.B.</span><span>{person.date_of_birth ? new Date(person.date_of_birth).toLocaleDateString() : 'N/A'}</span></div>
                <div className="flex justify-between pb-1"><span className="text-gray-500">Phone</span><span>{person.phone || person.guardian_phone || 'N/A'}</span></div>
              </>
            ) : (
              <>
                <div className="flex justify-between border-b border-gray-200 pb-1"><span className="text-gray-500">Emp ID</span><span>{person.employee_id || 'N/A'}</span></div>
                <div className="flex justify-between border-b border-gray-200 pb-1"><span className="text-gray-500">Phone</span><span>{person.phone || 'N/A'}</span></div>
                <div className="flex justify-between pb-1"><span className="text-gray-500">Email</span><span className="truncate max-w-[120px]">{person.email || 'N/A'}</span></div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
