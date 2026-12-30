/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          canvas: '#F8FAFC',
          card: '#FFFFFF',
          subtle: '#F1F5F9',
          border: '#E2E8F0',
        },
        ink: {
          primary: '#0F172A',
          secondary: '#475569',
          muted: '#64748B',
        },
        accent: {
          DEFAULT: '#0F766E',
          hover: '#115E59',
          soft: '#F0FDFA',
          border: '#99F6E4',
        },
        indel: {
          header: '#0F172A',
          sidebar: '#FFFFFF',
          bg: '#F8FAFC',
          teal: '#0F766E',
          blueCard: '#1D4ED8',
          purpleCard: '#4338CA',
          emeraldCard: '#0F766E',
          supportCard: '#DC2626',
          btnPrimary: '#0F172A',
          statusActive: '#0D9488',
          actionDoc: '#0D9488',
          actionEdit: '#0284C7',
          actionView: '#D97706',
          actionDelete: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        'card': '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.02)',
        'card-hover': '0 4px 12px -2px rgba(15, 23, 42, 0.06), 0 2px 4px -2px rgba(15, 23, 42, 0.03)',
        'popover': '0 10px 28px -6px rgba(15, 23, 42, 0.12), 0 4px 10px -4px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
}
