'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { UploadCloud, Loader2, X, Image as ImageIcon } from 'lucide-react';

interface FileUploadProps {
  value: string;
  onChange: (url: string) => void;
  directory?: string;
  label?: string;
}

export function FileUpload({ value, onChange, directory = 'general', label = 'Upload Image' }: FileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError('');

    const formData = new FormData();
    formData.append('file', file);
    formData.append('directory', directory);

    try {
      const res = await api.post('/media/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      onChange(res.data.url);
    } catch (err: any) {
      console.error(err);
      setError('Failed to upload file.');
    } finally {
      setIsUploading(false);
      // Reset file input
      e.target.value = '';
    }
  };

  return (
    <div className="w-full">
      {value ? (
        <div className="relative inline-block border rounded-xl overflow-hidden bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-700">
          <img src={value} alt="Uploaded" className="h-24 w-24 object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 shadow-sm"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      ) : (
        <label className="flex flex-col items-center justify-center w-24 h-24 border-2 border-dashed rounded-xl cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors border-gray-300 dark:border-gray-700">
          <div className="flex flex-col items-center justify-center pt-2 pb-2">
            {isUploading ? (
              <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
            ) : (
              <UploadCloud className="w-6 h-6 text-gray-400 mb-1" />
            )}
            <p className="text-[10px] text-gray-500 text-center font-medium px-1">
              {isUploading ? 'Uploading...' : label}
            </p>
          </div>
          <input
            type="file"
            className="hidden"
            accept="image/png, image/jpeg, image/jpg, image/webp"
            onChange={handleFileChange}
            disabled={isUploading}
          />
        </label>
      )}
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}
