import { ofetch, type $Fetch } from 'ofetch';

let apiFetchInstance: $Fetch | null = null;

export function getApiClient(): $Fetch {
  if (!apiFetchInstance) {
    const config = useRuntimeConfig();
    const baseURL = (config.public.apiBase as string) || 'http://localhost:3001';

    apiFetchInstance = ofetch.create({
      baseURL,
      onRequest({ options }) {
        const token = useCookie<string | null>('auth_token').value;
        if (token) {
          const headers = new Headers(options.headers);
          headers.set('Authorization', `Bearer ${token}`);
          options.headers = headers;
        }
      },
    });
  }
  return apiFetchInstance;
}

export const apiFetch = <T>(url: string, options: Parameters<$Fetch>[1] = {}) => {
  return getApiClient()(url, options) as Promise<T>;
};
