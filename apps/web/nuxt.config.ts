// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  modules: ['@nuxt/ui', '@nuxtjs/i18n'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'FlarePush - Push Notification Admin Panel',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Geist:wght@300;400;500;600;700;800&family=Geist+Mono:wght@400;500;600;700&display=swap',
        },
      ],
    },
  },
  runtimeConfig: {
    public: {
      apiBase: process.env.API_BASE_URL || 'http://localhost:3001',
    },
  },

  i18n: {
    // English is the default and stays the fallback. Ukrainian is an
    // operator-selectable option, not a rewrite of the existing UI.
    defaultLocale: 'en',

    // No /uk/... URL prefix. Keeps routes, bookmarks and the Playwright suite
    // identical across locales; the choice lives in a cookie instead.
    strategy: 'no_prefix',

    // Do not infer the locale from Accept-Language. An operator's browser being
    // Ukrainian must not silently switch the panel out from under them, and it
    // keeps SSR deterministic for tests.
    //
    // Consequence: the module never reads its own locale cookie (its detector is
    // gated on this flag), so the choice is persisted by
    // src/shared/lib/locale-preference.ts instead.
    detectBrowserLanguage: false,

    locales: [
      {
        code: 'en',
        language: 'en-US',
        name: 'English',
        file: 'en.json',
      },
      {
        code: 'uk',
        language: 'uk-UA',
        name: 'Українська',
        file: 'uk.json',
      },
    ],

    experimental: {
      // Load both locales' messages during SSR and ship them to the client.
      //
      // Without this, messages load lazily per-locale. Because we set the locale
      // from a cookie after the i18n plugin has already run (see
      // locale-preference.ts), the server would render the default locale's text
      // and only correct it after hydration — a visible flash of English and a
      // hydration mismatch. Preloading makes both locales available up front, so
      // the cookie is honoured on the very first paint.
      //
      // This costs payload size, which is only acceptable because the locale set
      // is small and fixed: ~215 keys per locale, both always needed.
      preload: true,
    },
  },

  devtools: { enabled: false },
});
