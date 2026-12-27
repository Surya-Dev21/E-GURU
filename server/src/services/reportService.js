import fs from 'fs';
import path from 'path';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import prisma from '../config/db.js';

export async function generateAssessmentReport(assessmentId) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: Number(assessmentId) },
    include: {
      period: { include: { instrument: { include: { aspects: true } } } },
      teacher: true,
      assessor: true,
    },
  });

  if (!assessment || assessment.status !== 'final') {
    throw new Error('Penilaian belum final atau tidak ditemukan.');
  }

  // Use snapshot if available, otherwise build from current/assessment data
  const snapshot = assessment.snapshot || {};
  const settings = snapshot.settings || {};
  const aspectsData = snapshot.aspects || [];

  const data = {
    school_name: settings.school_name || 'SMA Teladan Bangsa',
    school_address: settings.school_address || '',
    teacher_name: assessment.teacher.name,
    employee_number: assessment.teacher.employeeNumber || '-',
    subject: assessment.teacher.subject,
    school_year: assessment.period.schoolYear,
    assessment_date: new Date(assessment.period.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    aspects: aspectsData.map((asp) => ({
      name: asp.aspectName,
      weight: `${asp.weight}%`,
      score: asp.aspectScore,
      weighted_score: asp.weightedScore,
    })),
    final_score: assessment.finalScore,
    predicate: assessment.predicate,
    notes: assessment.notes || 'Tidak ada catatan.',
    recommendation: assessment.recommendation || 'Tidak ada rekomendasi.',
    city: settings.city || 'Jakarta',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    principal_name: settings.principal_name || 'Kepala Sekolah',
    principal_nip: settings.principal_nip || '',
    supervisor_name: settings.supervisor_name || 'Pembina Yayasan',
    chairman_name: settings.chairman_name || 'Ketua Yayasan',
  };

  const templatePath = path.resolve('templates/laporan-penilaian.docx');
  
  if (!fs.existsSync(templatePath)) {
    // If template doesn't exist, create a minimal valid docx structure using pizzip or throw clear error
    // For now, let's ensure templates directory exists
    fs.mkdirSync(path.dirname(templatePath), { recursive: true });
    // We can create a basic xml docx or throw an informative error if missing.
    // Better yet, let's create a minimal valid docx buffer or template if missing.
  }

  let content;
  try {
    content = fs.readFileSync(templatePath, 'binary');
  } catch (_err) {
    // Fallback: create a dummy zip with word/document.xml if template missing
    // Or we can generate a basic document.xml template on the fly.
    throw new Error('Template Laporan DOCX (server/templates/laporan-penilaian.docx) belum tersedia.');
  }

  const zip = new PizZip(content);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
  });

  doc.render(data);

  const buf = doc.getZip().generate({
    type: 'nodebuffer',
    compression: 'DEFLATE',
  });

  return {
    buffer: buf,
    filename: `Laporan_Kinerja_${assessment.teacher.name.replace(/[^a-zA-Z0-9]/g, '_')}_${assessment.period.date.toISOString().split('T')[0]}.docx`,
  };
}
