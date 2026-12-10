export default defineAppConfig({
  ui: {
    colors: {
      primary: 'indigo',
      neutral: 'zinc',
    },
    card: {
      slots: {
        root: 'rounded-xl',
      },
      variants: {
        variant: {
          outline: { root: 'bg-elevated ring ring-default divide-y divide-default' },
        },
      },
    },
    button: {
      slots: {
        base: 'cursor-pointer transition-colors duration-150',
      },
    },
    // Form controls fill their field; toolbar filters override with w-48 etc.
    input: { slots: { root: 'w-full' } },
    textarea: { slots: { root: 'w-full' } },
    select: { slots: { base: 'w-full' } },
    selectMenu: { slots: { base: 'w-full' } },
    badge: {
      slots: {
        base: 'font-medium',
      },
    },
    table: {
      slots: {
        th: 'text-xs font-medium text-muted',
      },
    },
  },
});
