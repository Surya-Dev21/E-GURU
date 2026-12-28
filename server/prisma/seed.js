import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const force = process.argv.includes('--force') || process.env.SEED_FORCE === 'true';

  const [userCount, settingCount, teacherCount, assessmentCount] = await Promise.all([
    prisma.user.count(),
    prisma.setting.count(),
    prisma.teacher.count(),
    prisma.assessment.count(),
  ]);

  const hasData = userCount > 0 || settingCount > 0 || teacherCount > 0 || assessmentCount > 0;

  if (hasData && !force) {
    console.error(
      'Seed dibatalkan: database sudah berisi data.\n' +
        `Ditemukan: ${userCount} user, ${settingCount} pengaturan, ${teacherCount} guru, ${assessmentCount} penilaian.\n` +
        'Seed ini akan MENGHAPUS semua data. Jika benar-benar ingin reset total, jalankan ulang dengan:\n' +
        '  node prisma/seed.js --force\n' +
        'atau set SEED_FORCE=true (hanya untuk database lokal/dev kosong).'
    );
    process.exit(1);
  }

  console.log(force ? 'Seeding database (FORCE: reset total)...' : 'Seeding database (database kosong)...');

  // Clean existing data in correct order (hanya saat DB kosong atau --force)
  await prisma.auditLog.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.assessmentScore.deleteMany();
  await prisma.assessmentAspectNote.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.period.deleteMany();
  await prisma.indicator.deleteMany();
  await prisma.aspect.deleteMany();
  await prisma.instrument.deleteMany();
  await prisma.teacher.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  const hashedPassword = await bcrypt.hash('password123', 10);

  // Users
  const adminUser = await prisma.user.create({
    data: {
      name: 'Administrator',
      username: 'admin',
      password: hashedPassword,
      isAdmin: true,
      isPrincipal: false,
    },
  });

  const principalUser = await prisma.user.create({
    data: {
      name: 'Dra. Hj. Siti Aminah, M.Pd.',
      username: 'kepala',
      password: hashedPassword,
      isAdmin: false,
      isPrincipal: true,
    },
  });

  const adminPrincipalUser = await prisma.user.create({
    data: {
      name: 'Dr. H. Budi Santoso, M.Pd.',
      username: 'admin_kepala',
      password: hashedPassword,
      isAdmin: true,
      isPrincipal: true,
    },
  });

  // Settings
  await prisma.setting.createMany({
    data: [
      { key: 'school_name', value: 'SMA Teladan Bangsa' },
      { key: 'school_address', value: 'Jl. Pendidikan No. 123, Jakarta Selatan' },
      { key: 'city', value: 'Jakarta Selatan' },
      { key: 'principal_name', value: 'Dra. Hj. Siti Aminah, M.Pd.' },
      { key: 'principal_nip', value: '196805121992032001' },
      { key: 'supervisor_name', value: 'H. M. Anwar, Lc., M.A.' }, // Pembina Yayasan
      { key: 'chairman_name', value: 'Ir. H. Rahmat Hidayat' }, // Ketua Yayasan
    ],
  });

  // 36 Teachers (fake data)
  const subjects = ['Matematika', 'Bahasa Indonesia', 'Bahasa Inggris', 'Fisika', 'Kimia', 'Biologi', 'Sejarah', 'Ekonomi', 'Geografi', 'Seni Budaya', 'PJOK', 'Pendidikan Agama'];
  const statuses = ['Sertifikasi', 'Honorer', 'ASN', 'Non-ASN'];
  
  const teacherList = [];
  for (let i = 1; i <= 36; i++) {
    const padded = String(i).padStart(3, '0');
    teacherList.log = teacherList.push({
      name: `Guru Teladan ${i}, S.Pd.`,
      employeeNumber: `198501${padded}2010${padded.slice(0, 1)}`,
      subject: subjects[(i - 1) % subjects.length],
      employmentStatus: statuses[(i - 1) % statuses.length],
      isActive: true,
    });
  }
  await prisma.teacher.createMany({ data: teacherList });

  // Default Instrument with Aspects & Indicators
  const instrument = await prisma.instrument.create({
    data: {
      name: 'Instrumen Penilaian Kinerja Guru Standar v1',
      version: 1,
      status: 'active',
      predicateThresholds: {
        sangatBaik: 87.50,
        baik: 62.50,
        cukup: 37.50,
      },
      aspects: {
        create: [
          {
            name: 'Kedisiplinan',
            weight: 20,
            sortOrder: 1,
            indicators: {
              create: [
                { name: 'Kehadiran di sekolah tepat waktu', rubric: { 1: 'Hadir terlambat > 15 menit sering', 2: 'Hadir terlambat 5-15 menit kadang', 3: 'Hadir tepat waktu hampir selalu', 4: 'Selalu hadir tepat waktu dan disiplin' }, sortOrder: 1 },
                { name: 'Ketepatan waktu masuk dan keluar kelas', rubric: { 1: 'Sering terlambat masuk/keluar kelas', 2: 'Kadang terlambat masuk/keluar kelas', 3: 'Tepat waktu sesuai jadwal', 4: 'Sangat disiplin waktu pembelajaran' }, sortOrder: 2 },
                { name: 'Kepatuhan terhadap tata tertib sekolah', rubric: { 1: 'Kurang patuh pada tata tertib', 2: 'Cukup patuh pada tata tertib', 3: 'Patuh pada tata tertib sekolah', 4: 'Sangat teladan dalam kepatuhan tata tertib' }, sortOrder: 3 },
              ],
            },
          },
          {
            name: 'Keteladanan',
            weight: 20,
            sortOrder: 2,
            indicators: {
              create: [
                { name: 'Tutur kata dan sikap yang santun', rubric: { 1: 'Kurang santun dalam berkomunikasi', 2: 'Cukup santun', 3: 'Santun dan komunikatif', 4: 'Sangat santun dan menginspirasi' }, sortOrder: 1 },
                { name: 'Kerapian dalam berpakaian dan berpenampilan', rubric: { 1: 'Kurang rapi / tidak sesuai ketentuan', 2: 'Cukup rapi sesuai ketentuan standar', 3: 'Rapi dan profesional', 4: 'Sangat rapi, bersih, dan berwibawa' }, sortOrder: 2 },
                { name: 'Menjadi teladan bagi siswa dan rekan sejawat', rubric: { 1: 'Belum menjadi teladan', 2: 'Cukup menjadi teladan', 3: 'Menjadi teladan yang baik', 4: 'Teladan utama di lingkungan sekolah' }, sortOrder: 3 },
              ],
            },
          },
          {
            name: 'Kepedulian Lingkungan',
            weight: 15,
            sortOrder: 3,
            indicators: {
              create: [
                { name: 'Kebersihan dan kenyamanan ruang kelas/kerja', rubric: { 1: 'Kurang peduli kebersihan ruang', 2: 'Cukup menjaga kebersihan', 3: 'Peduli dan menjaga kebersihan ruang', 4: 'Sangat aktif menjaga kebersihan dan estetika' }, sortOrder: 1 },
                { name: 'Mengajak siswa peduli lingkungan sekolah', rubric: { 1: 'Tidak pernah mengajak siswa peduli lingkungan', 2: 'Kadang mengingatkan siswa', 3: 'Aktif mengajak siswa peduli lingkungan', 4: 'Sangat konsisten membimbing siswa peduli lingkungan' }, sortOrder: 2 },
                { name: 'Penghematan energi listrik dan air', rubric: { 1: 'Kurang peduli penghematan energi', 2: 'Cukup hemat', 3: 'Hemat dalam penggunaan listrik dan air', 4: 'Pelopor penghematan energi di sekolah' }, sortOrder: 3 },
              ],
            },
          },
          {
            name: 'Loyalitas dan Tanggung Jawab',
            weight: 20,
            sortOrder: 4,
            indicators: {
              create: [
                { name: 'Penyelesaian tugas kedinasan tepat waktu', rubric: { 1: 'Sering terlambat menyelesaikan tugas', 2: 'Cukup tepat waktu', 3: 'Menyelesaikan tugas tepat waktu', 4: 'Selalu tepat waktu dan berkualitas tinggi' }, sortOrder: 1 },
                { name: 'Keikutsertaan dalam kegiatan sekolah (upacara, rapat, dll)', rubric: { 1: 'Sering absen kegiatan sekolah', 2: 'Mengikuti sebagian kegiatan', 3: 'Aktif mengikuti kegiatan sekolah', 4: 'Selalu hadir dan berpartisipasi aktif' }, sortOrder: 2 },
                { name: 'Amanah dalam tugas tambahan yang diberikan', rubric: { 1: 'Kurang bertanggung jawab pada tugas tambahan', 2: 'Cukup menjalankan tugas tambahan', 3: 'Bertanggung jawab penuh', 4: 'Sangat amanah dan berdedikasi tinggi' }, sortOrder: 3 },
              ],
            },
          },
          {
            name: 'Profesionalisme',
            weight: 25,
            sortOrder: 5,
            indicators: {
              create: [
                { name: 'Kelengkapan perangkat pembelajaran (RPP/Modul Ajar, Silabus)', rubric: { 1: 'Tidak lengkap perangkat ajar', 2: 'Perangkat ajar kurang lengkap', 3: 'Perangkat ajar lengkap dan sistematis', 4: 'Perangkat ajar sangat lengkap, inovatif, dan mutakhir' }, sortOrder: 1 },
                { name: 'Penguasaan materi pelajaran dan metode pembelajaran', rubric: { 1: 'Penguasaan materi/metode kurang', 2: 'Cukup menguasai materi/metode', 3: 'Menguasai materi dan metode dengan baik', 4: 'Penguasaan sangat mendalam dan metode interaktif' }, sortOrder: 2 },
                { name: 'Pengembangan diri (pelatihan, seminar, karya ilmiah)', rubric: { 1: 'Tidak pernah ikut pengembangan diri', 2: 'Jarang ikut pengembangan diri', 3: 'Aktif mengikuti pengembangan diri', 4: 'Sangat aktif dan menghasilkan karya/inovasi' }, sortOrder: 3 },
              ],
            },
          },
        ],
      },
    },
  });

  // Active Period
  await prisma.period.create({
    data: {
      schoolYear: '2026/2027',
      date: new Date('2026-03-30'),
      instrumentId: instrument.id,
      status: 'open',
    },
  });

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
