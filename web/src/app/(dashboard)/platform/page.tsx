'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import {
  Building2,
  ShieldCheck,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Sliders,
  Users,
  GraduationCap,
  School,
  Layers,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Shield,
  Activity,
  Check,
  RefreshCw,
  Lock,
} from 'lucide-react';

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError<{ detail?: unknown }>(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (detail !== undefined) return JSON.stringify(detail);
  }
  return fallback;
}

interface SchoolItem {
  id: string;
  name: string;
  subdomain: string;
  contact_email: string | null;
  city: string | null;
  is_active: boolean;
  is_suspended: boolean;
  plan_name: string | null;
  plan_tier: string | null;
  subscription_status: string | null;
  feature_count: number;
  created_at: string;
}

interface PlanItem {
  id: string;
  code: string;
  name: string;
  tier: string;
  description: string | null;
  features: string[];
  is_active: boolean;
  created_at: string;
}

interface PlatformStats {
  total_schools: number;
  active_schools: number;
  suspended_schools: number;
  total_users: number;
  total_students: number;
  total_classes: number;
  plans: { id: string; name: string; tier: string; school_count: number }[];
}

export default function PlatformPage() {
  const { user } = useAuthStore();
  const logout = useAuthStore((state) => state.logout);
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'schools' | 'plans' | 'create'>('schools');

  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [schools, setSchools] = useState<SchoolItem[]>([]);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [allFeatures, setAllFeatures] = useState<string[]>([]);
  const [featurePresets, setFeaturePresets] = useState<Record<string, string[]>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Manage Features Modal State
  const [selectedSchool, setSelectedSchool] = useState<any | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editPlanId, setEditPlanId] = useState('');
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  // Create School Form State
  const [schoolForm, setSchoolForm] = useState({
    school_name: '',
    contact_email: '',
    contact_phone: '',
    address: '',
    city: '',
    country: 'Nepal',
    timezone: 'Asia/Kathmandu',
    admin_first_name: '',
    admin_last_name: '',
    admin_email: '',
    admin_password: '',
    plan_id: '',
  });

  const [createdResult, setCreatedResult] = useState<any | null>(null);

  const handleAuthorizationError = (error: unknown) => {
    if (!axios.isAxiosError(error)) return false;

    const status = error.response?.status;
    if (status !== 401 && status !== 403) return false;

    logout();
    router.replace('/login');
    return true;
  };

  // Fetch initial data
  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, schoolsRes, plansRes, featuresRes] = await Promise.all([
        api.get('/platform/stats'),
        api.get('/platform/schools'),
        api.get('/platform/plans'),
        api.get('/platform/features'),
      ]);
      setStats(statsRes.data);
      setSchools(schoolsRes.data);
      setPlans(plansRes.data);
      setAllFeatures(featuresRes.data.features || []);
      setFeaturePresets(featuresRes.data.presets || {});
      if (plansRes.data.length > 0 && !schoolForm.plan_id) {
        setSchoolForm((prev) => ({ ...prev, plan_id: plansRes.data[0].id }));
      }
    } catch (err: any) {
      if (!handleAuthorizationError(err)) {
        console.error(err);
        setMessage({
          type: 'error',
          text: err?.response?.data?.detail || 'Failed to load platform data.',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSeedDefaultPlans = async () => {
    setActionLoading(true);
    setMessage(null);
    try {
      await api.post('/platform/plans/seed-defaults');
      await fetchData();
      setMessage({ type: 'success', text: 'Default subscription plans are ready. You can now provision a school.' });
    } catch (err: unknown) {
      if (!handleAuthorizationError(err)) {
        setMessage({
          type: 'error',
          text: getApiErrorMessage(err, 'Failed to create default subscription plans.'),
        });
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Handle school creation
  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolForm.plan_id) {
      setMessage({ type: 'error', text: 'Select a subscription plan before provisioning a school.' });
      return;
    }
    setActionLoading(true);
    setMessage(null);
    setCreatedResult(null);

    try {
      const res = await api.post('/platform/schools', schoolForm);
      setCreatedResult(res.data);
      setMessage({
        type: 'success',
        text: `School "${res.data.school_name}" created successfully with ${res.data.plan_name} plan!`,
      });
      // Reset form
      setSchoolForm({
        school_name: '',
        contact_email: '',
        contact_phone: '',
        address: '',
        city: '',
        country: 'Nepal',
        timezone: 'Asia/Kathmandu',
        admin_first_name: '',
        admin_last_name: '',
        admin_email: '',
        admin_password: '',
        plan_id: plans[0]?.id || '',
      });
      fetchData();
    } catch (err: unknown) {
      if (!handleAuthorizationError(err)) {
        setMessage({
          type: 'error',
          text: getApiErrorMessage(err, 'Failed to create school.'),
        });
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Open manage modal
  const openManageModal = async (school: SchoolItem) => {
    setActionLoading(true);
    try {
      const res = await api.get(`/platform/schools/${school.id}`);
      setSelectedSchool(res.data);
      setEditPlanId(res.data.plan?.id || plans[0]?.id || '');
      const initialOverrides: Record<string, boolean> = {};
      (res.data.feature_overrides || []).forEach((o: any) => {
        initialOverrides[o.feature_key] = o.is_enabled;
      });
      setOverrides(initialOverrides);
      setModalOpen(true);
    } catch (err: any) {
      if (!handleAuthorizationError(err)) {
        alert('Could not fetch school details.');
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Save subscription & feature overrides
  const handleSaveSubscription = async () => {
    if (!selectedSchool) return;
    setActionLoading(true);
    try {
      await api.put(`/platform/schools/${selectedSchool.id}/subscription`, {
        plan_id: editPlanId,
        feature_overrides: overrides,
      });
      setMessage({ type: 'success', text: `Subscription and features updated for ${selectedSchool.name}!` });
      setModalOpen(false);
      fetchData();
    } catch (err: any) {
      if (!handleAuthorizationError(err)) {
        alert(err?.response?.data?.detail || 'Failed to update subscription.');
      }
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle school suspension
  const handleToggleSuspend = async (school: SchoolItem) => {
    const isSuspending = !school.is_suspended;
    const confirmText = isSuspending
      ? `Are you sure you want to suspend "${school.name}"? All users from this school will lose access.`
      : `Reactivate "${school.name}"?`;
    if (!confirm(confirmText)) return;

    try {
      const endpoint = isSuspending
        ? `/platform/schools/${school.id}/suspend`
        : `/platform/schools/${school.id}/reactivate`;
      await api.patch(endpoint);
      fetchData();
    } catch (err: any) {
      if (!handleAuthorizationError(err)) {
        alert(err?.response?.data?.detail || 'Failed to update school status.');
      }
    }
  };

  const filteredSchools = schools.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.subdomain.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.contact_email && s.contact_email.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 dark:border-gray-800 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-tr from-indigo-600 to-violet-600 rounded-xl text-white shadow-md shadow-indigo-500/20">
              <Building2 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                SaaS Super-Admin Console
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  Platform Control
                </span>
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Manage schools, provision client workspaces, control packages, and assign feature entitlements.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setActiveTab('create');
              setMessage(null);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md hover:from-indigo-700 hover:to-violet-700 transition"
          >
            <Plus className="w-4 h-4" />
            Provision New School
          </button>
          <button
            onClick={fetchData}
            title="Refresh"
            className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Global alert message */}
      {message && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 border ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
          )}
          <span className="text-sm font-medium">{message.text}</span>
          <button
            onClick={() => setMessage(null)}
            className="ml-auto text-xs underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
          <div className="p-5 bg-white dark:bg-gray-800/80 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Total Schools
              </span>
              <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg text-indigo-600 dark:text-indigo-400">
                <Building2 className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-3">{stats.total_schools}</p>
            <div className="flex items-center gap-2 mt-2 text-xs text-gray-500">
              <span className="text-emerald-600 font-semibold">{stats.active_schools} active</span>
              <span>•</span>
              <span className="text-rose-600 font-semibold">{stats.suspended_schools} suspended</span>
            </div>
          </div>

          <div className="p-5 bg-white dark:bg-gray-800/80 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Active Client Schools
              </span>
              <div className="p-2 bg-emerald-50 dark:bg-emerald-950/50 rounded-lg text-emerald-600 dark:text-emerald-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-3">
              {stats.active_schools}
            </p>
            <p className="text-xs text-gray-500 mt-2">Serving operational schools</p>
          </div>

          <div className="p-5 bg-white dark:bg-gray-800/80 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Global Platform Users
              </span>
              <div className="p-2 bg-violet-50 dark:bg-violet-950/50 rounded-lg text-violet-600 dark:text-violet-400">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-3">{stats.total_users}</p>
            <p className="text-xs text-gray-500 mt-2">Admins, Teachers, Students, Staff</p>
          </div>

          <div className="p-5 bg-white dark:bg-gray-800/80 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Total Students
              </span>
              <div className="p-2 bg-blue-50 dark:bg-blue-950/50 rounded-lg text-blue-600 dark:text-blue-400">
                <GraduationCap className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-3">{stats.total_students}</p>
            <p className="text-xs text-gray-500 mt-2">Across all schools</p>
          </div>

          <div className="p-5 bg-white dark:bg-gray-800/80 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Total Classes
              </span>
              <div className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg text-indigo-600 dark:text-indigo-400">
                <School className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-3">{stats.total_classes}</p>
            <p className="text-xs text-gray-500 mt-2">Across all schools</p>
          </div>

          <div className="p-5 bg-white dark:bg-gray-800/80 rounded-2xl border border-gray-100 dark:border-gray-800 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Packages Active
              </span>
              <div className="p-2 bg-amber-50 dark:bg-amber-950/50 rounded-lg text-amber-600 dark:text-amber-400">
                <Layers className="w-5 h-5" />
              </div>
            </div>
            <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-3">{plans.length}</p>
            <div className="flex gap-1.5 mt-2 flex-wrap">
              {plans.map((p) => (
                <span
                  key={p.code}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300"
                >
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800">
        <button
          onClick={() => setActiveTab('schools')}
          className={`pb-4 px-4 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
            activeTab === 'schools'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          <Building2 className="w-4 h-4" />
          School Workspaces ({schools.length})
        </button>

        <button
          onClick={() => setActiveTab('create')}
          className={`pb-4 px-4 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
            activeTab === 'create'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          <Plus className="w-4 h-4" />
          Provision School
        </button>

        <button
          onClick={() => setActiveTab('plans')}
          className={`pb-4 px-4 text-sm font-semibold border-b-2 transition flex items-center gap-2 ${
            activeTab === 'plans'
              ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
          }`}
        >
          <Layers className="w-4 h-4" />
          Subscription Plans & Features ({plans.length})
        </button>
      </div>

      {/* Tab 1: School Directory */}
      {activeTab === 'schools' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by school or domain..."
                className="w-full pl-9 pr-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <span className="text-xs text-gray-500">
              Showing {filteredSchools.length} of {schools.length} schools
            </span>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900/60 border-b border-gray-200 dark:border-gray-700 text-xs uppercase font-semibold text-gray-500">
                  <tr>
                    <th className="py-3.5 px-4">School & Subdomain</th>
                    <th className="py-3.5 px-4">Subscription Plan</th>
                    <th className="py-3.5 px-4">Active Features</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-4">Onboarded</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700/60">
                  {filteredSchools.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-500">
                        No schools found matching your search.
                      </td>
                    </tr>
                  ) : (
                    filteredSchools.map((s) => (
                      <tr key={s.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-750/30 transition">
                        <td className="py-4 px-4">
                          <div>
                            <span className="font-semibold text-gray-900 dark:text-white block">{s.name}</span>
                            <span className="text-xs text-indigo-600 dark:text-indigo-400 font-mono">
                              {s.subdomain}.eduos.com
                            </span>
                            {s.contact_email && (
                              <span className="text-xs text-gray-400 block mt-0.5">{s.contact_email}</span>
                            )}
                          </div>
                        </td>

                        <td className="py-4 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                              s.plan_tier === 'premium'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                                : s.plan_tier === 'standard'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-800'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300'
                            }`}
                          >
                            {s.plan_name || 'Basic'}
                          </span>
                        </td>

                        <td className="py-4 px-4">
                          <span className="text-xs font-medium bg-gray-100 dark:bg-gray-700 px-2.5 py-1 rounded-lg text-gray-700 dark:text-gray-300">
                            {s.feature_count} modules enabled
                          </span>
                        </td>

                        <td className="py-4 px-4">
                          {s.is_suspended ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                              <XCircle className="w-3.5 h-3.5" /> Suspended
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Active
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-4 text-xs text-gray-500">
                          {new Date(s.created_at).toLocaleDateString()}
                        </td>

                        <td className="py-4 px-4 text-right space-x-2">
                          <button
                            onClick={() => openManageModal(s)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 transition border border-indigo-200 dark:border-indigo-800"
                          >
                            <Sliders className="w-3.5 h-3.5" /> Manage Features
                          </button>

                          <button
                            onClick={() => handleToggleSuspend(s)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                              s.is_suspended
                                ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 border border-emerald-200'
                                : 'bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200'
                            }`}
                          >
                            {s.is_suspended ? 'Reactivate' : 'Suspend'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Provision School */}
      {activeTab === 'create' && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 sm:p-8 max-w-3xl">
          <div className="border-b border-gray-200 dark:border-gray-700 pb-4 mb-6">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">Provision New Client School</h2>
            <p className="text-sm text-gray-500 mt-1">
              Creates a dedicated tenant schema, sets up the school admin credentials, and provisions selected modules.
            </p>
          </div>

          {createdResult && (
            <div className="mb-6 p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold">
                <CheckCircle2 className="w-5 h-5" />
                School Provisioned Successfully!
              </div>
              <div className="text-xs space-y-1 text-emerald-900 dark:text-emerald-200 font-mono">
                <p>• School: {createdResult.school_name}</p>
                <p>• Subdomain: {createdResult.subdomain}.eduos.com</p>
                <p>• Admin Email: {createdResult.admin_email}</p>
                <p>• Plan: {createdResult.plan_name}</p>
                <p>• Modules Provisioned: {createdResult.features?.length || 0}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleCreateSchool} className="space-y-6">
            {/* School Info */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">School Profile</h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    School Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={schoolForm.school_name}
                    onChange={(e) => setSchoolForm({ ...schoolForm, school_name: e.target.value })}
                    placeholder="e.g. Kathmandu International Academy"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    School Contact Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={schoolForm.contact_email}
                    onChange={(e) => setSchoolForm({ ...schoolForm, contact_email: e.target.value })}
                    placeholder="info@school.edu.np"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    City / Location
                  </label>
                  <input
                    type="text"
                    value={schoolForm.city}
                    onChange={(e) => setSchoolForm({ ...schoolForm, city: e.target.value })}
                    placeholder="e.g. Lalitpur"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={schoolForm.contact_phone}
                    onChange={(e) => setSchoolForm({ ...schoolForm, contact_phone: e.target.value })}
                    placeholder="e.g. +977 1 5520000"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Admin User Account */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
                Initial School Admin User
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Admin First Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={schoolForm.admin_first_name}
                    onChange={(e) => setSchoolForm({ ...schoolForm, admin_first_name: e.target.value })}
                    placeholder="Principal / Admin"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Admin Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={schoolForm.admin_last_name}
                    onChange={(e) => setSchoolForm({ ...schoolForm, admin_last_name: e.target.value })}
                    placeholder="Sharma"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Admin Login Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={schoolForm.admin_email}
                    onChange={(e) => setSchoolForm({ ...schoolForm, admin_email: e.target.value })}
                    placeholder="admin@school.edu.np"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Initial Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={schoolForm.admin_password}
                    onChange={(e) => setSchoolForm({ ...schoolForm, admin_password: e.target.value })}
                    placeholder="Min 8 characters"
                    className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Select Subscription Plan */}
            <div className="space-y-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-400">
                Choose Subscription Plan
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {plans.length === 0 ? (
                  <div className="sm:col-span-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                    <p className="text-sm text-amber-900 dark:text-amber-200">
                      No subscription plans exist yet. Create the default plans before provisioning a school.
                    </p>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={handleSeedDefaultPlans}
                      className="mt-3 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {actionLoading ? 'Creating plans...' : 'Create default plans'}
                    </button>
                  </div>
                ) : (
                  plans.map((p) => {
                    const isSelected = schoolForm.plan_id === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSchoolForm({ ...schoolForm, plan_id: p.id })}
                        className={`p-4 rounded-xl border-2 cursor-pointer transition relative ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        {isSelected && (
                          <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 absolute top-3 right-3" />
                        )}
                        <h4 className="font-bold text-gray-900 dark:text-white capitalize">{p.name}</h4>
                        <p className="text-xs text-gray-500 mt-1">{p.description || `${p.features.length} modules`}</p>
                        <div className="mt-3 text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                          {p.features.length} features included
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                disabled={actionLoading || plans.length === 0 || !schoolForm.plan_id}
                className="px-6 py-3 rounded-xl font-semibold text-sm bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 transition"
              >
                {actionLoading
                  ? 'Provisioning School Workspace...'
                  : plans.length === 0
                    ? 'Create a plan to continue'
                    : 'Complete School Provisioning'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 3: Plans & Packages */}
      {activeTab === 'plans' && (
        <div className="space-y-6">
          {plans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center dark:border-gray-700 dark:bg-gray-800">
              <p className="text-sm text-gray-600 dark:text-gray-300">No subscription plans have been created yet.</p>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleSeedDefaultPlans}
                className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {actionLoading ? 'Creating plans...' : 'Create default plans'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 flex flex-col justify-between shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-xs font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      Tier: {plan.tier}
                    </span>
                    <span className="text-xs text-gray-400">{plan.features.length} modules</span>
                  </div>

                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">{plan.name} Package</h3>
                  <p className="text-xs text-gray-500 mt-1">{plan.description}</p>

                  <div className="mt-6 border-t border-gray-100 dark:border-gray-700 pt-4 space-y-2 max-h-72 overflow-y-auto pr-1">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">
                      Included Modules:
                    </span>
                    {allFeatures.map((feat) => {
                      const hasFeature = plan.features.includes(feat);
                      return (
                        <div
                          key={feat}
                          className={`flex items-center gap-2 text-xs py-1 px-2 rounded-lg ${
                            hasFeature
                              ? 'text-gray-900 dark:text-white font-medium bg-emerald-50/50 dark:bg-emerald-950/20'
                              : 'text-gray-400 line-through opacity-60'
                          }`}
                        >
                          {hasFeature ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-gray-300 flex-shrink-0" />
                          )}
                          <span className="capitalize">{feat.replace(/_/g, ' ')}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
            </div>
          )}
        </div>
      )}

      {/* Feature Customization Modal */}
      {modalOpen && selectedSchool && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-gray-200 dark:border-gray-700 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-700">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Manage Features & Plan: {selectedSchool.name}
                </h3>
                <p className="text-xs text-gray-500 font-mono mt-0.5">{selectedSchool.subdomain}.eduos.com</p>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto py-6 space-y-6 flex-1 pr-2">
              {/* Plan Picker */}
              <div>
                <label className="block text-xs font-semibold uppercase text-gray-500 mb-2">
                  Change Base Plan
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {plans.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setEditPlanId(p.id);
                        // Reset overrides when changing plan
                        setOverrides({});
                      }}
                      className={`p-3 rounded-xl border-2 text-left transition ${
                        editPlanId === p.id
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-bold'
                          : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      <div className="text-sm">{p.name}</div>
                      <div className="text-[10px] text-gray-500 font-normal">{p.features.length} features</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Individual Feature Toggles */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold uppercase text-gray-500">
                    Individual Module Overrides
                  </label>
                  <span className="text-[11px] text-gray-400">Toggle specific features ON or OFF for this school</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto p-2 border border-gray-100 dark:border-gray-700 rounded-xl">
                  {allFeatures.map((feat) => {
                    const selectedPlanObj = plans.find((p) => p.id === editPlanId);
                    const inBasePlan = selectedPlanObj?.features.includes(feat) ?? false;
                    const hasOverride = overrides[feat] !== undefined;
                    const isEnabled = hasOverride ? overrides[feat] : inBasePlan;

                    return (
                      <div
                        key={feat}
                        onClick={() => {
                          // Toggle override
                          setOverrides((prev) => ({
                            ...prev,
                            [feat]: !isEnabled,
                          }));
                        }}
                        className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition ${
                          isEnabled
                            ? 'bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800'
                            : 'bg-gray-50 dark:bg-gray-900/40 border-gray-200 dark:border-gray-800 opacity-60'
                        }`}
                      >
                        <div className="text-xs">
                          <span className="font-semibold capitalize block text-gray-900 dark:text-white">
                            {feat.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[10px] text-gray-500">
                            {hasOverride ? (
                              <span className="text-violet-600 font-bold">Custom Override</span>
                            ) : inBasePlan ? (
                              'Included in Plan'
                            ) : (
                              'Not in Plan'
                            )}
                          </span>
                        </div>

                        <div
                          className={`w-9 h-5 rounded-full transition-colors flex items-center px-0.5 ${
                            isEnabled ? 'bg-indigo-600 justify-end' : 'bg-gray-300 dark:bg-gray-600 justify-start'
                          }`}
                        >
                          <div className="w-4 h-4 rounded-full bg-white shadow-sm" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleSaveSubscription}
                className="px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md disabled:opacity-50"
              >
                {actionLoading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
