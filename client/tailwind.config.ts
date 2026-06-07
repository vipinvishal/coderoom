import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans:    ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        display: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        // Editor colors (existing)
        'editor-bg':      '#0f0f0f',
        'panel-bg':       '#1a1a1a',
        'hover-bg':       '#242424',
        'border':         '#2e2e2e',
        'accent':         '#3b82f6',
        'accent-hover':   '#2563eb',
        'text-primary':   '#e5e5e5',
        'text-secondary': '#888888',
        'text-muted':     '#555555',
        // Landing page colors
        'land-bg':        '#020817',
        'land-surface':   '#0f172a',
        'land-border':    'rgba(255,255,255,0.08)',
      },
      animation: {
        'slide-in':    'slideIn 220ms ease-out',
        'fade-up':     'fadeUp 0.6s ease-out forwards',
        'gradient-x':  'gradientX 4s ease infinite',
        'float':       'float 6s ease-in-out infinite',
        'pulse-slow':  'pulse 4s cubic-bezier(0.4,0,0.6,1) infinite',
        'shimmer':     'shimmer 2s linear infinite',
      },
      keyframes: {
        slideIn: {
          from: { opacity: '0', transform: 'translateY(-5px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(24px)' },
          to:   { opacity: '1', transform: 'translateY(0)' },
        },
        gradientX: {
          '0%,100%': { backgroundPosition: '0% 50%' },
          '50%':     { backgroundPosition: '100% 50%' },
        },
        float: {
          '0%,100%': { transform: 'translateY(0px)' },
          '50%':     { transform: 'translateY(-12px)' },
        },
        shimmer: {
          from: { backgroundPosition: '-200% 0' },
          to:   { backgroundPosition: '200% 0' },
        },
      },
      backgroundSize: {
        '300%': '300%',
      },
    },
  },
  plugins: [],
} satisfies Config;
