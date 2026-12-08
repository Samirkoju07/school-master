import axios, { type InternalAxiosRequestConfig } from 'axios';

const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    return '/api/v1';
  }

  return process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1';
};

const baseURL = getBaseUrl();
let refreshRequest: Promise<string> | null = null;

interface TokenResponse {
  access_token: string;
  refresh_token: string;
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  authRetry?: boolean;
}

function clearAuthentication() {
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('tenant_id');
}

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach token and tenant_id
api.interceptors.request.use((config) => {
  // In Next.js we check if we are in the browser
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token');
    const tenantId = localStorage.getItem('tenant_id');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (tenantId) {
      config.headers['X-Tenant-ID'] = tenantId;
    }
  }
  return config;
});

// Response interceptor to handle 401s globally
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status !== 401 || typeof window === 'undefined') {
      return Promise.reject(error);
    }

    const requestConfig = error.config as RetryableRequestConfig | undefined;
    const requestUrl = requestConfig?.url ?? '';
    if (requestUrl.includes('/auth/login')) return Promise.reject(error);

    const redirectToLogin = () => {
      clearAuthentication();
      window.location.replace('/login');
    };

    if (
      requestUrl.includes('/auth/refresh') ||
      !requestConfig ||
      requestConfig.authRetry
    ) {
      redirectToLogin();
      return Promise.reject(error);
    }

    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      redirectToLogin();
      return Promise.reject(error);
    }

    requestConfig.authRetry = true;
    try {
      if (!refreshRequest) {
        refreshRequest = axios
          .post<TokenResponse>(`${baseURL}/auth/refresh`, { refresh_token: refreshToken })
          .then(({ data }) => {
            localStorage.setItem('token', data.access_token);
            localStorage.setItem('refresh_token', data.refresh_token);
            return data.access_token;
          })
          .finally(() => {
            refreshRequest = null;
          });
      }

      await refreshRequest;
      return api.request(requestConfig);
    } catch (refreshError) {
      if (axios.isAxiosError(refreshError) && refreshError.response?.status === 401) {
        redirectToLogin();
      }
      return Promise.reject(refreshError);
    }
  }
);
