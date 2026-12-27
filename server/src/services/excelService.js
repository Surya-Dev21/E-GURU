import ExcelJS from 'exceljs';
import prisma from '../config/db.js';

export async function generateIndividualAssessmentExcel(assessmentId) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: Number(assessmentId) },
    include: {
      period: { include: { instrument: { include: { aspects: true } } } },
      teacher: true,
      assessor: true,
      scores: true,
      aspectNotes: true,
    },
  });

  if (!assessment || assessment.status !== 'final') {
    throw new Error('Penilaian belum final atau tidak ditemukan.');
  }

  const snapshot = assessment.snapshot || {};
  const settings = snapshot.settings || {};
  const aspectsData = snapshot.aspects || [];

  const workbook = new ExcelJS.Workbook();
  workbook.creator = settings.school_name || 'E-GURU';
  const worksheet = workbook.addWorksheet('Laporan Penilaian');

  const titleFont = { name: 'Arial', size: 14, bold: true };
  const subtitleFont = { name: 'Arial', size: 11, bold: true };
  const headerFont = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFF' } };
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E3A8A' } };
  const borderThin = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  };

  worksheet.mergeCells('A1:E1');
  worksheet.getCell('A1').value = (settings.school_name || 'SMA TELADAN BANGSA').toUpperCase();
  worksheet.getCell('A1').font = titleFont;
  worksheet.getCell('A1').alignment = { horizontal: 'center' };

  worksheet.mergeCells('A2:E2');
  worksheet.getCell('A2').value = settings.school_address || '';
  worksheet.getCell('A2').font = { name: 'Arial', size: 9, italic: true };
  worksheet.getCell('A2').alignment = { horizontal: 'center' };

  worksheet.addRow([]);

  worksheet.mergeCells('A4:E4');
  worksheet.getCell('A4').value = 'LAPORAN PENILAIAN KINERJA GURU';
  worksheet.getCell('A4').font = subtitleFont;
  worksheet.getCell('A4').alignment = { horizontal: 'center' };

  worksheet.addRow([]);

  const formattedDate = new Date(assessment.period.date).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const teacherInfo = [
    ['Nama Guru', `: ${assessment.teacher.name}`],
    ['NIP / NIY', `: ${assessment.teacher.employeeNumber || '-'}`],
    ['Mata Pelajaran', `: ${assessment.teacher.subject}`],
    ['Tahun Ajaran / Tanggal', `: ${assessment.period.schoolYear} — ${formattedDate}`],
  ];

  teacherInfo.forEach((info) => {
    const r = worksheet.addRow(info);
    r.getCell(1).font = { name: 'Arial', size: 10, bold: true };
    r.getCell(2).font = { name: 'Arial', size: 10 };
  });

  worksheet.addRow([]);

  const headerRow = worksheet.addRow(['No', 'Aspek Penilaian', 'Bobot', 'Nilai Aspek', 'Nilai Tertimbang']);
  headerRow.eachCell((cell) => {
    cell.font = headerFont;
    cell.fill = headerFill;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = borderThin;
  });

  aspectsData.forEach((asp, idx) => {
    const row = worksheet.addRow([
      idx + 1,
      asp.aspectName,
      `${asp.weight}%`,
      Number(asp.aspectScore).toFixed(2),
      Number(asp.weightedScore).toFixed(2),
    ]);
    row.eachCell((cell, colNum) => {
      cell.border = borderThin;
      cell.font = { name: 'Arial', size: 10 };
      if (colNum === 1 || colNum === 3 || colNum === 4 || colNum === 5) {
        cell.alignment = { horizontal: 'center' };
      }
    });
  });

  const finalScoreRow = worksheet.addRow([
    '',
    'NILAI AKHIR & PREDIKAT',
    '',
    Number(assessment.finalScore).toFixed(2),
    assessment.predicate,
  ]);
  finalScoreRow.eachCell((cell) => {
    cell.border = borderThin;
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.alignment = { horizontal: 'center' };
  });

  worksheet.addRow([]);

  worksheet.addRow(['Catatan Penilaian:']).font = { name: 'Arial', size: 10, bold: true };
  worksheet.addRow([assessment.notes || 'Tidak ada catatan.']).font = { name: 'Arial', size: 10 };
  worksheet.addRow([]);
  worksheet.addRow(['Rekomendasi / Tindak Lanjut:']).font = { name: 'Arial', size: 10, bold: true };
  worksheet.addRow([assessment.recommendation || 'Tidak ada rekomendasi.']).font = { name: 'Arial', size: 10 };

  worksheet.addRow([]);
  worksheet.addRow([]);

  const city = settings.city || 'Jakarta';
  const todayStr = `${city}, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`;
  worksheet.addRow(['', '', '', '', todayStr]).font = { name: 'Arial', size: 10 };

  const sigHeaders = worksheet.addRow([
    'Mengetahui,\nPembina Yayasan',
    '',
    'Disetujui Oleh,\nKetua Yayasan',
    '',
    'Dinilai Oleh,\nKepala Sekolah',
  ]);
  sigHeaders.alignment = { horizontal: 'center', wrapText: true };

  worksheet.addRow([]);
  worksheet.addRow([]);
  worksheet.addRow([]);

  const sigNames = worksheet.addRow([
    settings.supervisor_name || 'H. M. Anwar, Lc., M.A.',
    '',
    settings.chairman_name || 'Ir. H. Rahmat Hidayat',
    '',
    settings.principal_name || 'Dra. Hj. Siti Aminah, M.Pd.',
  ]);
  sigNames.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.alignment = { horizontal: 'center' };
  });

  worksheet.columns = [
    { width: 6 },
    { width: 35 },
    { width: 12 },
    { width: 15 },
    { width: 18 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const safeName = assessment.teacher.name.replace(/[^a-zA-Z0-9]/g, '_');
  const dateStr = assessment.period.date.toISOString().split('T')[0];
  return {
    buffer,
    filename: `Laporan_Kinerja_${safeName}_${dateStr}.xlsx`,
  };
}

export async function generateRecapExcel(periodId) {
  const period = await prisma.period.findUnique({
    where: { id: Number(periodId) },
    include: { instrument: true },
  });

  if (!period) {
    throw new Error('Periode tidak ditemukan.');
  }

  const teachers = await prisma.teacher.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    include: {
      assessments: {
        where: { periodId: Number(periodId) },
      },
    },
  });

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Rekap Nilai Kinerja');

  const titleFont = { name: 'Arial', size: 14, bold: true };
  const headerFont = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFF' } };
  const headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '1E3A8A' } };
  const borderThin = {
    top: { style: 'thin' },
    left: { style: 'thin' },
    bottom: { style: 'thin' },
    right: { style: 'thin' },
  };

  worksheet.mergeCells('A1:G1');
  worksheet.getCell('A1').value = 'REKAPITULASI PENILAIAN KINERJA GURU';
  worksheet.getCell('A1').font = titleFont;
  worksheet.getCell('A1').alignment = { horizontal: 'center' };

  const formattedDate = new Date(period.date).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  worksheet.mergeCells('A2:G2');
  worksheet.getCell('A2').value = `Tahun Ajaran: ${period.schoolYear} — Tanggal Penilaian: ${formattedDate}`;
  worksheet.getCell('A2').font = { name: 'Arial', size: 10, italic: true };
  worksheet.getCell('A2').alignment = { horizontal: 'center' };

  worksheet.addRow([]);

  const headerRow = worksheet.addRow(['No', 'Nama Guru', 'NIP / NIY', 'Mata Pelajaran', 'Status', 'Nilai Akhir', 'Predikat']);
  headerRow.eachCell((cell) => {
    cell.font = headerFont;
    cell.fill = headerFill;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = borderThin;
  });

  teachers.forEach((t, idx) => {
    const assessment = t.assessments[0];
    const score = assessment && assessment.finalScore !== null ? Number(assessment.finalScore).toFixed(2) : '-';
    const predicate = assessment && assessment.predicate ? assessment.predicate : '-';
    const statusText = assessment ? (assessment.status === 'final' ? 'Final' : 'Draf') : 'Belum Dinilai';

    const row = worksheet.addRow([
      idx + 1,
      t.name,
      t.employeeNumber || '-',
      t.subject,
      statusText,
      score,
      predicate,
    ]);

    row.eachCell((cell, colNum) => {
      cell.border = borderThin;
      cell.font = { name: 'Arial', size: 10 };
      if (colNum === 1 || colNum === 3 || colNum === 5 || colNum === 6 || colNum === 7) {
        cell.alignment = { horizontal: 'center' };
      }
    });
  });

  worksheet.columns = [
    { width: 6 },
    { width: 32 },
    { width: 20 },
    { width: 22 },
    { width: 15 },
    { width: 14 },
    { width: 16 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const dateStr = period.date.toISOString().split('T')[0];
  return {
    buffer,
    filename: `Rekap_Penilaian_${period.schoolYear.replace('/', '-')}_${dateStr}.xlsx`,
  };
}
