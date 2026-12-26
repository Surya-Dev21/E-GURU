# Issue: Peningkatan UI/UX Halaman Login (Login Page Enhancement)

## 🎯 Tujuan (Objective)
Meningkatkan kualitas antarmuka dan pengalaman pengguna (UI/UX) pada halaman login `client/src/pages/LoginPage.jsx` agar lebih profesional, mudah diakses (accessible), interaktif, dan sesuai dengan standar panduan desain **`ui-ux-pro-max`**.

---

## 📋 Ruang Lingkup Peningkatan (Scope of Work)

1. **Visual & Layout Enhancement**:
   - Memastikan hierarki tipografi menggunakan font *Inter* dengan rentang ketebalan yang konsisten (regular 400 & semi-bold/bold 600).
   - Memperhalus tata letak *split screen* (desktop) dengan ilustrasi/branding informatif di panel kiri dan form kartu modern di panel kanan.
   - Mengoptimalkan responsivitas di berbagai ukuran layar (mobile 375px hingga desktop wide).

2. **Interaksi & Micro-interactions**:
   - Menambahkan status visual interaktif yang jelas pada *input focus* dan *hover states*.
   - Menyempurnakan animasi transisi tombol muat (*loading state*) dengan ikon spinner yang halus.
   - Memastikan tombol *show/hide password* berfungsi optimal dengan label aksesibilitas (`aria-label`).

3. **Aksesibilitas (Accessibility & WCAG)**:
   - Memastikan kontras warna teks dan latar belakang memenuhi standar WCAG (minimal 4.5:1 untuk teks normal).
   - Memastikan target sentuh (*touch targets*) minimal 44x44 pt/px untuk kemudahan navigasi perangkat sentuh.
   - Menyertakan atribut `role="alert"` pada pesan galat (*error banner*) agar dapat dibaca dengan baik oleh *screen reader*.

---

## 🛠️ Panduan Eksekusi untuk Junior Programmer / AI Model (@ui-ux-pro-max)

Sebelum menulis kode atau melakukan modifikasi pada `client/src/pages/LoginPage.jsx`, ikuti langkah-langkah berikut:

1. **Jalankan Pencarian Skill (Opsional / Referensi)**:
   Gunakan skill `ui-ux-pro-max` jika diperlukan referensi tambahan:
   ```bash
   python search.py "saas login minimal authentication" --domain style
   python search.py "accessible form validation error" --domain ux
   ```

2. **Periksa File Terkait**:
   - `client/src/pages/LoginPage.jsx`
   - `client/src/index.css` (untuk memastikan ketersediaan utility class seperti `input-base`, `btn-primary`, dll.)

3. **Poin Pemeriksaan Sebelum Selesai (Pre-Delivery Checklist)**:
   - [ ] Tidak menggunakan emoji sebagai ikon struktural (menggunakan SVG vektor).
   - [ ] Kontras warna teks memenuhi standar minimal 4.5:1 (Light & Dark mode ready jika relevan).
   - [ ] Tombol dan elemen interaktif memiliki ukuran minimal 44x44 px.
   - [ ] Fokus keyboard terlihat jelas (`focus:ring-2` atau `focus:ring-4`).
   - [ ] Pesan galat tampil informatif dan mudah dipahami.

---

*Catatan: Jika ada instruksi atau spesifikasi di atas yang belum jelas, silakan tanyakan kepada Senior Developer sebelum melanjutkan implementasi.*
