import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";

/**
 * The api-client package deliberately does NOT import any app's Zustand
 * authStore directly (that would couple a shared package to one app's state
 * management choice). Instead each app wires its own store in via this
 * config object — dependency inversion, single source of truth stays in
 * packages/types + each app's authStore.
 */
export interface HttpClientConfig {
  baseURL: string;
  getAccessToken: () => string | null;
  getRefreshToken: () => string | null;
  /** Called with the new access/refresh token pair after a successful silent refresh. */
  onTokenRefreshed: (accessToken: string, refreshToken: string) => void;
  /** Called when refresh itself fails — the app should force a logout/redirect to login. */
  onAuthFailure: () => void;
}

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

/**
 * Creates one axios instance per app, per architecture doc §5:
 * - Request interceptor attaches `Authorization: Bearer <token>`.
 * - Response interceptor catches 401, attempts ONE silent refresh via the
 *   refresh token, retries the original request once, then force-logs-out
 *   on repeated failure.
 */
export function createHttpClient(config: HttpClientConfig): AxiosInstance {
  const client = axios.create({
    baseURL: config.baseURL,
    timeout: 10_000,
  });

  client.interceptors.request.use((requestConfig) => {
    const token = config.getAccessToken();
    if (token) {
      requestConfig.headers.set("Authorization", `Bearer ${token}`);
    }
    return requestConfig;
  });

  // Prevents a stampede of parallel refresh calls if several requests 401 at once.
  let refreshInFlight: Promise<string | null> | null = null;

  async function refreshAccessToken(): Promise<string | null> {
    const refreshToken = config.getRefreshToken();
    if (!refreshToken) return null;

    if (!refreshInFlight) {
      refreshInFlight = axios
        .post<{ accessToken: string; refreshToken: string }>(
          `${config.baseURL}/api/v1/auth/refresh`,
          { refreshToken },
        )
        .then((res) => {
          config.onTokenRefreshed(res.data.accessToken, res.data.refreshToken);
          return res.data.accessToken;
        })
        .catch(() => null)
        .finally(() => {
          refreshInFlight = null;
        });
    }

    return refreshInFlight;
  }

  client.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as
        RetriableRequestConfig | undefined;

      if (
        error.response?.status !== 401 ||
        !originalRequest ||
        originalRequest._retried
      ) {
        if (error.response?.status === 401) {
          config.onAuthFailure();
        }
        return Promise.reject(error);
      }

      originalRequest._retried = true;
      const newToken = await refreshAccessToken();

      if (!newToken) {
        config.onAuthFailure();
        return Promise.reject(error);
      }

      originalRequest.headers.set("Authorization", `Bearer ${newToken}`);
      return client(originalRequest);
    },
  );

  return client;
}
