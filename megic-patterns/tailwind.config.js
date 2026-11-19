export default {content: [
  './index.html',
  './src/**/*.{js,ts,jsx,tsx}'
],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        primary: {
          50: '#EEF8FA',
          100: '#D4EEF2',
          200: '#A9DCE5',
          300: '#72C2D1',
          400: '#38A2B6',
          500: '#14879C',
          600: '#0E7285',
          700: '#0B5C6C',
          800: '#0C4B58',
          900: '#0D3E49',
        },
        ink: {
          900: '#0F1E2B',
          800: '#1E2E3D',
          700: '#334454',
          600: '#4A5A6A',
          500: '#5D6C7B',
          400: '#8795A3',
          300: '#B4BEC8',
        },
        canvas: '#F4F7FA',
        line: '#E2E8EE',
        'line-strong': '#CBD5DF',
        pending: { bg: '#FEF3C7', fg: '#92400E', dot: '#F59E0B' },
        confirmed: { bg: '#DBEAFE', fg: '#1E40AF', dot: '#3B82F6' },
        completed: { bg: '#DCFCE7', fg: '#166534', dot: '#22C55E' },
        cancelled: { bg: '#FEE2E2', fg: '#991B1B', dot: '#EF4444' },
        noshow: { bg: '#EEF1F4', fg: '#475569', dot: '#94A3B8' },
        danger: { 50: '#FEF2F2', 600: '#DC2626', 700: '#B91C1C' },
        success: { 50: '#F0FDF4', 600: '#16A34A', 700: '#15803D' },
        warning: { 50: '#FFFBEB', 600: '#D97706', 700: '#B45309' },
      },
      borderRadius: {
        card: '12px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(15,30,43,0.04), 0 2px 8px -2px rgba(15,30,43,0.06)',
        pop: '0 16px 40px -12px rgba(15,30,43,0.22), 0 2px 6px rgba(15,30,43,0.06)',
      },
    },
  },
};
