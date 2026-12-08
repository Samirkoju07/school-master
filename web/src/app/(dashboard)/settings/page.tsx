'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { FileUpload } from '@/components/FileUpload';

const DAYS_OF_WEEK = [
  { value: '7', label: 'Sunday' },
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
];


const PRESETS: Record<string, string[]> = {
  school: ['Play Group', 'Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
  high_school: ['11', '12'],
  bachelor_yearly: ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'],
  bachelor_semester: ['Semester 1', 'Semester 2', 'Semester 3', 'Semester 4', 'Semester 5', 'Semester 6', 'Semester 7', 'Semester 8', 'Semester 9', 'Semester 10']
};

export default function SettingsDashboard() {

  const [tenant, setTenant] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [attendanceType, setAttendanceType] = useState('daily');
  const [gradingSystem, setGradingSystem] = useState('both');
  const [academicConfig, setAcademicConfig] = useState<any>({ gradeLevels: '' });

  // ID Card Config
  const [idCardTheme, setIdCardTheme] = useState('alpha');
  const [logoUrl, setLogoUrl] = useState('');
  const [signatureUrl, setSignatureUrl] = useState('');
  const [idCardConfig, setIdCardConfig] = useState<any>({
    primaryColor: '#0056b3',
    secondaryColor: '#f1c40f',
  });

  useEffect(() => {
    fetchTenant();
  }, []);


  const handleGradeToggle = (grade: string) => {
    setAcademicConfig((prev: any) => {
      const current = prev.active_grades || [];
      const updated = current.includes(grade)
        ? current.filter((g: string) => g !== grade)
        : [...current, grade];
      return { ...prev, active_grades: updated };
    });
  };

  const handleInstitutionTypeChange = (type: string) => {
    let preset = PRESETS[type] || PRESETS.school;
    if (type === 'bachelor' && academicConfig.system_type === 'semester') {
        preset = PRESETS.bachelor_semester;
    } else if (type === 'bachelor') {
        preset = PRESETS.bachelor_yearly;
    }
    setAcademicConfig((prev: any) => ({
      ...prev,
      institution_type: type,
      active_grades: preset
    }));
  };

  const fetchTenant = async () => {
    try {
      setIsLoading(true);
      const res = await api.get('/tenants/me');
      setTenant(res.data);
      const workingDays = res.data.working_days || '1,2,3,4,5,6';
      setSelectedDays(workingDays.split(',').filter(Boolean));
      setAttendanceType(res.data.attendance_type || 'daily');
      setGradingSystem(res.data.grading_system || 'both');
      
        const defaultConfig = {
          institution_type: 'school',
          system_type: 'yearly',
          active_grades: ['Play Group', 'Nursery', 'LKG', 'UKG', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
          default_sections: 'A, B'
        };
        // Migrate old format if needed
        let cfg = res.data.academic_config || defaultConfig;
        if (Object.keys(cfg).length === 0) {
            cfg = defaultConfig;
        } else if (cfg.gradeLevels) {
            cfg.active_grades = cfg.gradeLevels.split(',').map((s: string) => s.trim());
            cfg.default_sections = 'A, B';
            cfg.institution_type = 'school';
            delete cfg.gradeLevels;
        }
        setAcademicConfig(cfg);

      setIdCardTheme(res.data.id_card_theme || 'alpha');
      setLogoUrl(res.data.logo_url || '');
      setSignatureUrl(res.data.signature_url || '');
      setIdCardConfig(res.data.id_card_config || {
        primaryColor: '#0056b3',
        secondaryColor: '#f1c40f',
      });
    } catch (err: any) {
      console.error(err);
      setError('Failed to load school settings.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleDay = (val: string) => {
    setSelectedDays(prev => 
      prev.includes(val) ? prev.filter(d => d !== val) : [...prev, val].sort()
    );
  };

  const handleSave = async () => {
    if (!tenant) return;
    setError('');
    setSuccess('');
    setIsSaving(true);
    
    try {
      const payload = {
        working_days: selectedDays.join(','),
        attendance_type: attendanceType,
        grading_system: gradingSystem,
        academic_config: academicConfig,
        id_card_theme: idCardTheme,
        id_card_config: idCardConfig,
        logo_url: logoUrl,
        signature_url: signatureUrl,
      };
      await api.patch(`/tenants/${tenant.id}`, payload);
      setSuccess('School settings updated successfully.');
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to update settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!tenant) {
    return <div className="text-red-500">Could not load tenant configuration.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in-up">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">School Settings</h1>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 p-4 rounded-xl border border-red-200 dark:border-red-800">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 p-4 rounded-xl border border-green-200 dark:border-green-800">
          {success}
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">General Information</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Basic details about your institution.</p>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">School Name</label>
            <div className="mt-1 px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-500 dark:text-gray-400">
              {tenant.name}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Subdomain</label>
            <div className="mt-1 px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-500 dark:text-gray-400">
              {tenant.subdomain}.eduos.com
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Contact Email</label>
            <div className="mt-1 px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-500 dark:text-gray-400">
              {tenant.contact_email || 'Not provided'}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Current Plan</label>
            <div className="mt-1 px-3 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-500 dark:text-gray-400 capitalize">
              {tenant.plan_type}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-sm border border-gray-200 dark:border-gray-700 rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Academic Calendar & Scheduling</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Configure your school's working days and attendance style.</p>
        </div>
        
        <div className="p-6 space-y-6">
          {/* Working Days */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Working Days</h3>
            <div className="flex flex-wrap gap-3">
              {DAYS_OF_WEEK.map(day => {
                const isSelected = selectedDays.includes(day.value);
                return (
                  <button
                    key={day.value}
                    onClick={() => toggleDay(day.value)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                      isSelected 
                        ? 'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-800/50' 
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700 dark:hover:bg-gray-750'
                    } border`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              Select the days your institution holds classes. This updates the timetable layout globally.
            </p>
          </div>

          <hr className="border-gray-200 dark:border-gray-700" />

          {/* Attendance Logic */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Attendance Mode</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div 
                onClick={() => setAttendanceType('daily')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  attendanceType === 'daily'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-medium ${attendanceType === 'daily' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Daily Attendance</span>
                  {attendanceType === 'daily' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Attendance is taken once per day per class.</p>
              </div>

              <div 
                onClick={() => setAttendanceType('period')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  attendanceType === 'period'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-medium ${attendanceType === 'period' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Period-wise Attendance</span>
                  {attendanceType === 'period' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Attendance is taken by subject teachers for every period.</p>
              </div>
            </div>
          </div>

          <hr className="border-gray-200 dark:border-gray-700" />

          {/* Grading System Mode */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Transcript Grading System</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div 
                onClick={() => setGradingSystem('percentage')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  gradingSystem === 'percentage'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-medium ${gradingSystem === 'percentage' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Percentage Only</span>
                  {gradingSystem === 'percentage' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Show only marks and percentages on report cards.</p>
              </div>

              <div 
                onClick={() => setGradingSystem('grade')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  gradingSystem === 'grade'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-medium ${gradingSystem === 'grade' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Grades Only</span>
                  {gradingSystem === 'grade' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Show only letter grades (A, B, C...) on report cards.</p>
              </div>

              <div 
                onClick={() => setGradingSystem('both')}
                className={`p-4 rounded-xl border cursor-pointer transition-all ${
                  gradingSystem === 'both'
                    ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                    : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`font-medium ${gradingSystem === 'both' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Hybrid (Both)</span>
                  {gradingSystem === 'both' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">Show both marks/percentages and letter grades.</p>
              </div>
            </div>
          </div>

          <hr className="border-gray-200 dark:border-gray-700" />

          
          <hr className="border-gray-200 dark:border-gray-700" />

          {/* Academic Structure Configuration */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Institution & Academic Structure</h3>
            
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Institution Type</label>
                    <select 
                      value={academicConfig.institution_type || 'school'}
                      onChange={(e) => handleInstitutionTypeChange(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="school">School (Playgroup to 10)</option>
                      <option value="high_school">High School (+2)</option>
                      <option value="bachelor">Bachelor / University</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Academic System</label>
                    <select 
                      value={academicConfig.system_type || 'yearly'}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAcademicConfig((prev: any) => {
                            let preset = prev.active_grades;
                            if (prev.institution_type === 'bachelor') {
                                preset = val === 'semester' ? PRESETS.bachelor_semester : PRESETS.bachelor_yearly;
                            }
                            return { ...prev, system_type: val, active_grades: preset };
                        });
                      }}
                      className="w-full rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-4 py-2.5 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="yearly">Yearly (Standard)</option>
                      <option value="semester">Semester-wise</option>
                    </select>
                  </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Default Sections / Streams</label>
                <input 
                  type="text"
                  value={academicConfig.default_sections || 'A, B'} 
                  onChange={(e) => setAcademicConfig({...academicConfig, default_sections: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-shadow"
                  placeholder="e.g. A, B, C or Science-A, Management-B"
                />
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                  Comma-separated list of typical sections or streams (e.g. "Science-A, Science-B, Management-A"). These are used to automatically generate classes.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Active Grades / Levels</label>
                <div className="flex flex-wrap gap-3">
                  {(academicConfig.institution_type === 'bachelor' 
                      ? (academicConfig.system_type === 'semester' ? PRESETS.bachelor_semester : PRESETS.bachelor_yearly)
                      : (academicConfig.institution_type === 'high_school' ? PRESETS.high_school : PRESETS.school)
                  ).map((grade) => {
                    const isActive = (academicConfig.active_grades || []).includes(grade);
                    return (
                      <button
                        key={grade}
                        type="button"
                        onClick={() => handleGradeToggle(grade)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                          isActive 
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-900/30 dark:border-indigo-800 dark:text-indigo-300' 
                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-gray-750'
                        }`}
                      >
                        {grade}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                  Click to toggle which grades/levels are active in your institution. Only active grades will be generated.
                </p>
              </div>
            </div>
          </div>

          {/* ID Card Configuration */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">ID Card Configuration</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Template Theme</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div 
                    onClick={() => setIdCardTheme('alpha')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      idCardTheme === 'alpha'
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-medium ${idCardTheme === 'alpha' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Alpha Portrait</span>
                      {idCardTheme === 'alpha' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Vertical layout with curved color layers.</p>
                  </div>
                  <div 
                    onClick={() => setIdCardTheme('classic')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      idCardTheme === 'classic'
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-medium ${idCardTheme === 'classic' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Classic Minimal</span>
                      {idCardTheme === 'classic' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Clean, horizontal layout suitable for corporate ID cards.</p>
                  </div>
                  <div 
                    onClick={() => setIdCardTheme('custom')}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      idCardTheme === 'custom'
                        ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10'
                        : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-750'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-medium ${idCardTheme === 'custom' ? 'text-indigo-700 dark:text-indigo-300' : 'text-gray-900 dark:text-white'}`}>Custom Design</span>
                      {idCardTheme === 'custom' && <div className="w-3 h-3 rounded-full bg-indigo-500"></div>}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Upload your own background template image.</p>
                  </div>
                </div>
              </div>

              {idCardTheme === 'custom' && (
                <div className="pt-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Custom Template Background</label>
                  <FileUpload 
                    value={idCardConfig.customBackgroundUrl || ''} 
                    onChange={(url) => setIdCardConfig({...idCardConfig, customBackgroundUrl: url})} 
                    directory="branding"
                    label="Upload Background"
                  />
                  <p className="mt-2 text-xs text-gray-500">
                    Upload an image measuring <strong>320px by 520px</strong>. The system will automatically place the ID card text details centered over this background image.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">School Logo</label>
                  <FileUpload 
                    value={logoUrl} 
                    onChange={setLogoUrl} 
                    directory="branding"
                    label="Upload Logo"
                  />
                  <p className="mt-1 text-[10px] text-gray-500">Transparent PNG recommended. Max 2MB.</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Principal Signature</label>
                  <FileUpload 
                    value={signatureUrl} 
                    onChange={setSignatureUrl} 
                    directory="branding"
                    label="Upload Signature"
                  />
                  <p className="mt-1 text-[10px] text-gray-500">Transparent PNG recommended. Max 2MB.</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100 dark:border-gray-800">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Primary Color</label>
                  <div className="mt-1 flex items-center gap-3">
                    <input 
                      type="color" 
                      value={idCardConfig.primaryColor || '#0056b3'} 
                      onChange={(e) => setIdCardConfig({...idCardConfig, primaryColor: e.target.value})}
                      className="h-10 w-16 p-1 bg-white border border-gray-200 rounded-lg cursor-pointer"
                    />
                    <span className="text-sm font-mono text-gray-500 uppercase">{idCardConfig.primaryColor || '#0056b3'}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Secondary Color</label>
                  <div className="mt-1 flex items-center gap-3">
                    <input 
                      type="color" 
                      value={idCardConfig.secondaryColor || '#f1c40f'} 
                      onChange={(e) => setIdCardConfig({...idCardConfig, secondaryColor: e.target.value})}
                      className="h-10 w-16 p-1 bg-white border border-gray-200 rounded-lg cursor-pointer"
                    />
                    <span className="text-sm font-mono text-gray-500 uppercase">{idCardConfig.secondaryColor || '#f1c40f'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="p-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex justify-end">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-xl transition-colors disabled:opacity-70 flex items-center"
          >
            {isSaving && (
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            )}
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
}
