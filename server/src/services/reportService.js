import fs from 'fs';
import path from 'path';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import prisma from '../config/db.js';
import { TEMPLATE_DOCX_BASE64 } from './templateDocx.js';

export function resolveTemplatePath() {
  const candidates = [
    path.resolve('server/templates/laporan-penilaian.docx'),
    path.resolve('templates/laporan-penilaian.docx'),
  ];
  return candidates.find((p) => fs.existsSync(p)) || candidates[0];
}

export async function generateAssessmentReport(assessmentId) {
  const assessment = await prisma.assessment.findUnique({
    where: { id: Number(assessmentId) },
    include: {
      period: { include: { instrument: { include: { aspects: { orderBy: { sortOrder: 'asc' } } } } } },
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
  const teacher = snapshot.teacher || assessment.teacher;
  const formattedDate = new Date(assessment.period.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const data = {
    foundation_name: settings.foundation_name || '',
    school_name: settings.school_name || 'SMA Teladan Bangsa',
    school_address: settings.school_address || '',
    school_contact: settings.school_contact || '',
    npsn: settings.npsn || '',
    document_number: settings.document_number || '-',
    teacher_name: teacher.name,
    employee_number: teacher.employeeNumber || '-',
    position: teacher.position || 'Guru',
    employment_status: teacher.employmentStatus || '-',
    subject: teacher.subject,
    school_year: assessment.period.schoolYear,
    semester: settings.semester || '-',
    assessment_date: formattedDate,
    assessor_name: snapshot.assessorName || assessment.assessor?.name || settings.principal_name || '-',
    assessor_position: settings.assessor_position || 'Kepala Sekolah',
    aspects: aspectsData.map((asp, idx) => ({
      no: idx + 1,
      name: asp.aspectName,
      weight: `${asp.weight}%`,
      score: asp.aspectScore,
      weighted_score: asp.weightedScore,
    })),
    total_weight: `${aspectsData.reduce((sum, asp) => sum + Number(asp.weight || 0), 0)}%`,
    final_score: assessment.finalScore,
    predicate: assessment.predicate,
    strengths: assessment.notes || '-',
    improvements: assessment.recommendation || '-',
    notes: assessment.notes || 'Tidak ada catatan.',
    recommendation: assessment.recommendation || 'Tidak ada rekomendasi.',
    teacher_response: settings.teacher_response || '-',
    city: settings.city || 'Jakarta',
    date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
    principal_name: settings.principal_name || 'Kepala Sekolah',
    principal_nip: settings.principal_nip || '',
    supervisor_name: settings.supervisor_name || 'Pembina Yayasan',
    chairman_name: settings.chairman_name || 'Ketua Yayasan',
  };

  let content;
  try {
    const templatePath = resolveTemplatePath();
    content = fs.existsSync(templatePath)
      ? fs.readFileSync(templatePath)
      : Buffer.from(TEMPLATE_DOCX_BASE64, 'base64');
  } catch {
    content = Buffer.from(TEMPLATE_DOCX_BASE64, 'base64');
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
