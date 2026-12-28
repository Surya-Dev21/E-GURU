import fs from 'fs';
import path from 'path';
import PizZip from 'pizzip';
import { resolveTemplatePath } from './reportService.js';

export function ensureTemplateExists() {
  const templatePath = resolveTemplatePath();
  if (fs.existsSync(templatePath)) return;

  try {
    fs.mkdirSync(path.dirname(templatePath), { recursive: true });
  } catch {
    return;
  }

  const zip = new PizZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);

  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);

  zip.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`);

  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p><w:r><w:t>KOP SURAT: {school_name}</w:t></w:r></w:p>
    <w:p><w:r><w:t>LAPORAN PENILAIAN KINERJA GURU</w:t></w:r></w:p>
    <w:p><w:r><w:t>Nama Guru: {teacher_name}</w:t></w:r></w:p>
    <w:p><w:r><w:t>NIP/NIY: {employee_number}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Mata Pelajaran: {subject}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Tahun Ajaran / Tanggal: {school_year} - {assessment_date}</w:t></w:r></w:p>
    <w:p><w:r><w:t>--- ASPEK PENILAIAN ---</w:t></w:r></w:p>
    <w:p><w:r><w:t>{#aspects}{name} | Bobot: {weight} | Skor Aspek: {score} | Terbobot: {weighted_score}
{/aspects}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Nilai Akhir: {final_score}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Predikat: {predicate}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Catatan: {notes}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Rekomendasi: {recommendation}</w:t></w:r></w:p>
    <w:p><w:r><w:t>{city}, {date}</w:t></w:r></w:p>
    <w:p><w:r><w:t>Mengetahui/Menandatangani:
1. Kepala Sekolah: {principal_name}
2. Pembina Yayasan: {supervisor_name}
3. Ketua Yayasan: {chairman_name}</w:t></w:r></w:p>
  </w:body>
</w:document>`);

  const buf = zip.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
  try {
    fs.writeFileSync(templatePath, buf);
  } catch {
    // Read-only filesystem (e.g. serverless): report generation will surface a clear error.
  }
}
