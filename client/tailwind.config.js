/** @type {import('tailwindcss').Config} */
export default {
  // Hapus/komentari baris di bawah jika ingin dark mode otomatis mengikuti sistem OS
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#1E3A5F', // --color-primary
          dark: '#152A45',
          light: '#2C5282',
          hover: '#2563EB',   // --color-primary-hover
        },
        surface: {
          DEFAULT: '#FFFFFF', // --color-card
          bg: '#F8FAFC',      // --color-background (Slate 50)
          border: '#E2E8F0',  // --color-border (Slate 200)
          muted: '#F1F5F9',   // Latar rubrik form penilaian
        },
        content: {
          main: '#0F172A',    // --color-text-main (Slate 900)
          muted: '#64748B',   // --color-text-muted (Slate 500)
        },
        status: {
          success: '#16A34A', // --color-success
          warning: '#D97706', // --color-warning
          danger: '#DC2626',  // --color-danger
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};