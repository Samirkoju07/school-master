import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/lib/api';

export interface User {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  tenant_id: string | null;
  is_active: boolean;
  is_verified: boolean;
  is_superadmin?: boolean;
  role?: string | null;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  setUser: (user: User) => void;
  setAuthenticated: (status: boolean) => void;
  logout: () => void;
  fetchUser: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      setUser: (user) => set({ user, isAuthenticated: true }),
      setAuthenticated: (status) => set({ isAuthenticated: status }),
      logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('tenant_id');
        set({ user: null, isAuthenticated: false });
      },
      fetchUser: async () => {
        try {
          set({ isLoading: true });
          const response = await api.get('/auth/me');
          set({ user: response.data, isAuthenticated: true });
        } catch (error) {
          // api interceptor handles the 401 redirect
          set({ user: null, isAuthenticated: false });
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage', // saves user profile in localStorage so we don't have to fetch it on every reload
    }
  )
);
