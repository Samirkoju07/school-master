'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Paintbrush, Upload, Loader2, Save } from 'lucide-react';

export default function BrandingSettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [brandData, setBrandData] = useState({
    school_name: '',
    primary_color: '#4f46e5',
    logo_url: '',
    favicon_url: '',
    id_card_theme: 'modern',
    signature_url: '',
    paper_design_settings: {
      header_text: '',
      sub_header_text: '',
      primary_color: '#000000',
      font_family: 'serif',
      page_size: 'A4',
      question_gap: 'normal',
      show_logo: true
    }
  });

  useEffect(() => {
    const fetchBranding = async () => {
      try {
        const res = await api.get('/branding');
        if (res.data) {
          setBrandData({
            school_name: res.data.school_name || '',
            primary_color: res.data.primary_color || '#4f46e5',
            logo_url: res.data.logo_url || '',
            favicon_url: res.data.favicon_url || '',
            id_card_theme: res.data.id_card_theme || 'modern',
            signature_url: res.data.signature_url || '',
            paper_design_settings: res.data.paper_design_settings || {
              header_text: '',
              sub_header_text: '',
              primary_color: '#000000',
              font_family: 'serif',
              page_size: 'A4',
              question_gap: 'normal',
              show_logo: true
            }
          });
        }
      } catch (error) {
        console.error('Error fetching branding:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchBranding();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setBrandData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.patch('/branding', brandData);
      alert('Branding updated successfully! Refresh to see changes across the platform.');
    } catch (error) {
      console.error('Error updating branding:', error);
      alert('Failed to update branding settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-pink-100 dark:bg-pink-900/50 rounded-xl">
            <Paintbrush className="h-6 w-6 text-pink-600 dark:text-pink-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">White-Label Branding</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Customize the look and feel of your EduOS instance.
            </p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-colors disabled:opacity-50"
        >
          {isSaving ? <Loader2 className="animate-spin -ml-1 mr-2 h-5 w-5" /> : <Save className="-ml-1 mr-2 h-5 w-5" />}
          Save Changes
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="p-6 space-y-8">
          
          {/* General info */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">General</h3>
            <div className="max-w-md">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School / Organization Name</label>
              <input
                type="text"
                name="school_name"
                value={brandData.school_name}
                onChange={handleChange}
                placeholder="e.g. Springfield Elementary"
                className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
              />
              <p className="mt-1 text-xs text-gray-500">This will be displayed in the sidebar and login screen.</p>
            </div>
          </div>

          <hr className="border-gray-100 dark:border-gray-700" />

          {/* Theme Colors */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Theme Colors</h3>
            <div className="flex items-start gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Primary Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    name="primary_color"
                    value={brandData.primary_color}
                    onChange={handleChange}
                    className="h-10 w-10 p-0 border-0 rounded-lg overflow-hidden cursor-pointer"
                  />
                  <input
                    type="text"
                    name="primary_color"
                    value={brandData.primary_color}
                    onChange={handleChange}
                    className="block w-28 rounded-lg border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-1.5 text-sm uppercase"
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500 max-w-xs">Used for primary buttons, active links, and highlights.</p>
              </div>
              
              <div className="flex-1 bg-gray-50 dark:bg-gray-900 p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                <p className="text-xs font-medium text-gray-500 mb-3 uppercase">Preview</p>
                <div className="space-x-3">
                  <button
                    className="px-4 py-2 text-sm font-medium text-white rounded-lg transition-opacity hover:opacity-90 shadow-sm"
                    style={{ backgroundColor: brandData.primary_color }}
                  >
                    Primary Button
                  </button>
                  <span className="text-sm font-medium" style={{ color: brandData.primary_color }}>
                    Active Text Link
                  </span>
                </div>
              </div>
            </div>
          </div>

          <hr className="border-gray-100 dark:border-gray-700" />

          {/* Logos */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Logos & Assets</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Main Logo URL</label>
                <input
                  type="text"
                  name="logo_url"
                  value={brandData.logo_url}
                  onChange={handleChange}
                  placeholder="https://example.com/logo.png"
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm mb-3"
                />
                
                <div className="h-32 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900/50">
                  {brandData.logo_url ? (
                    <img src={brandData.logo_url} alt="Logo preview" className="max-h-20 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <div className="text-center text-gray-400">
                      <Upload className="mx-auto h-8 w-8 mb-2 opacity-50" />
                      <span className="text-xs">No logo provided</span>
                    </div>
                  )}
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Favicon URL</label>
                <input
                  type="text"
                  name="favicon_url"
                  value={brandData.favicon_url}
                  onChange={handleChange}
                  placeholder="https://example.com/favicon.ico"
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm mb-3"
                />
                
                <div className="h-32 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900/50">
                  {brandData.favicon_url ? (
                    <img src={brandData.favicon_url} alt="Favicon preview" className="h-10 w-10 object-contain" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <div className="text-center text-gray-400">
                      <Upload className="mx-auto h-8 w-8 mb-2 opacity-50" />
                      <span className="text-xs">No favicon provided</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            
          </div>

          <hr className="border-gray-100 dark:border-gray-700" />

          {/* Global Document & Paper Settings */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Global Document & Paper Settings</h3>
            <p className="text-sm text-gray-500 mb-6">Configure the default layout for question papers, certificates, and printable documents.</p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Default Header Text</label>
                <input 
                  type="text" 
                  value={brandData.paper_design_settings.header_text || ''} 
                  onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, header_text: e.target.value}})}
                  placeholder="Leave blank for School Name"
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Default Subtitle/Address</label>
                <input 
                  type="text" 
                  value={brandData.paper_design_settings.sub_header_text || ''} 
                  onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, sub_header_text: e.target.value}})}
                  placeholder="e.g. 123 Main St, City"
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center mt-6">
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={brandData.paper_design_settings.show_logo} 
                    onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, show_logo: e.target.checked}})}
                    className="rounded text-indigo-600 focus:ring-indigo-500"
                  />
                  Show Logo on Documents
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Default Page Size</label>
                <select 
                  value={brandData.paper_design_settings.page_size} 
                  onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, page_size: e.target.value}})}
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="A4">A4</option>
                  <option value="A5">A5 (Small Paper)</option>
                  <option value="Letter">Letter</option>
                  <option value="Legal">Legal</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Default Question Spacing</label>
                <select 
                  value={brandData.paper_design_settings.question_gap} 
                  onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, question_gap: e.target.value}})}
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                >
                  <option value="compact">Compact (Save Paper)</option>
                  <option value="normal">Normal</option>
                  <option value="relaxed">Relaxed (Write on paper)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Document Theme Color</label>
                <div className="flex gap-2">
                  <input 
                    type="color" 
                    value={brandData.paper_design_settings.primary_color} 
                    onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, primary_color: e.target.value}})}
                    className="h-9 w-14 rounded-xl border border-gray-300 dark:border-gray-700 p-0.5 cursor-pointer bg-white"
                  />
                  <select 
                    value={brandData.paper_design_settings.font_family} 
                    onChange={e => setBrandData({...brandData, paper_design_settings: {...brandData.paper_design_settings, font_family: e.target.value}})}
                    className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm focus:ring-indigo-500 focus:border-indigo-500"
                  >
                    <option value="serif">Serif (Classic)</option>
                    <option value="sans">Sans-Serif (Modern)</option>
                    <option value="mono">Monospace (Code)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <hr className="border-gray-100 dark:border-gray-700" />

          {/* Student ID Card Settings */}
          <div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Student ID Card Settings</h3>
            <p className="text-sm text-gray-500 mb-6">Configure the design theme and authorization signature for student ID cards.</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">ID Card Theme</label>
                <div className="grid grid-cols-2 gap-3">
                  {['modern', 'classic', 'abstract', 'minimal'].map(theme => (
                    <label key={theme} className={`cursor-pointer flex items-center justify-center px-4 py-3 border-2 rounded-xl text-sm font-semibold capitalize transition-all ${brandData.id_card_theme === theme ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-200 hover:border-indigo-300'}`}>
                      <input 
                        type="radio" 
                        name="id_card_theme" 
                        value={theme}
                        checked={brandData.id_card_theme === theme}
                        onChange={handleChange}
                        className="sr-only" 
                      />
                      {theme}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Authorized Signature URL</label>
                <input
                  type="text"
                  name="signature_url"
                  value={brandData.signature_url || ''}
                  onChange={handleChange}
                  placeholder="https://example.com/signature.png"
                  className="block w-full rounded-xl border border-gray-300 dark:border-gray-700 dark:bg-gray-900 px-3 py-2 text-sm mb-3"
                />
                
                <div className="h-24 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900/50">
                  {brandData.signature_url ? (
                    <img src={brandData.signature_url} alt="Signature preview" className="max-h-16 object-contain mix-blend-multiply dark:mix-blend-normal" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <div className="text-center text-gray-400">
                      <span className="text-xs">No signature provided</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
