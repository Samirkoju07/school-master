'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Search, Loader2, UserX, Printer, Users, GraduationCap, LayoutTemplate } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function IDCardsHubPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'students' | 'teachers'>('students');
  const [data, setData] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      if (activeTab === 'students') {
        const [res, classesRes] = await Promise.all([
          api.get('/org/students'),
          api.get('/org/classes')
        ]);
        setData(res.data);
        setClasses(classesRes.data);
      } else {
        const res = await api.get('/org/staff');
        setData(res.data);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredData = data.filter((item) =>
    item.first_name.toLowerCase().includes(search.toLowerCase()) ||
    item.last_name.toLowerCase().includes(search.toLowerCase()) ||
    (item.admission_number || item.employee_id || '').includes(search)
  );

  const className = (class_id: string) =>
    classes.find((c) => c.id === class_id)?.name || '—';

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">ID Cards Hub</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            Generate and print ID cards for your organization.
          </p>
        </div>
        <button
          onClick={() => router.push('/settings')}
          className="inline-flex items-center justify-center rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-4 py-2.5 text-sm font-semibold text-gray-700 dark:text-gray-300 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-750 transition-colors"
        >
          <LayoutTemplate className="-ml-1 mr-2 h-5 w-5 text-indigo-500" />
          Customize ID Card Template
        </button>
      </div>

      <div className="bg-white dark:bg-gray-800 shadow-sm rounded-2xl border border-gray-100 dark:border-gray-700 overflow-hidden flex flex-col h-[calc(100vh-180px)]">
        
        {/* Tabs */}
        <div className="flex items-center gap-6 px-6 border-b border-gray-100 dark:border-gray-700 overflow-x-auto pt-2">
          <button
            onClick={() => setActiveTab('students')}
            className={`whitespace-nowrap pb-4 pt-2 px-2 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'students'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            <Users className="w-4 h-4" />
            Students
          </button>
          <button
            onClick={() => setActiveTab('teachers')}
            className={`whitespace-nowrap pb-4 pt-2 px-2 border-b-2 font-medium text-sm transition-colors flex items-center gap-2 ${
              activeTab === 'teachers'
                ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Teachers & Staff
          </button>
        </div>

        {/* Toolbar */}
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="block w-full rounded-xl border-0 py-2.5 pl-10 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 sm:text-sm dark:bg-gray-900 dark:text-white dark:ring-gray-700"
              placeholder={`Search ${activeTab}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-y-auto flex-1 bg-gray-50 dark:bg-gray-900/20 p-4 sm:p-6">
          {isLoading ? (
            <div className="flex justify-center items-center h-40">
              <Loader2 className="animate-spin h-8 w-8 text-indigo-600" />
            </div>
          ) : filteredData.length === 0 ? (
            <div className="text-center py-12">
              <UserX className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-600" />
              <h3 className="mt-2 text-sm font-semibold text-gray-900 dark:text-white">No {activeTab} found</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Try adjusting your search query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredData.map((person) => (
                <div key={person.id} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-center gap-4 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
                  <div className="h-12 w-12 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-700 flex-shrink-0">
                    {person.photo_url ? (
                      <img src={person.photo_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-gray-400 font-bold text-lg">
                        {person.first_name[0]}{person.last_name[0]}
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                      {person.first_name} {person.last_name}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                      {activeTab === 'students' 
                        ? `Class: ${className(person.class_id)} | Roll: ${person.roll_number}`
                        : `Emp ID: ${person.employee_id || 'N/A'}`
                      }
                    </p>
                  </div>
                  <Link
                    href={`/id-cards/preview?type=${activeTab}&id=${person.id}`}
                    className="p-2 rounded-lg bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:text-indigo-400 dark:hover:bg-indigo-900/50 transition-colors flex-shrink-0"
                    title="Generate ID Card"
                  >
                    <Printer className="w-5 h-5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
