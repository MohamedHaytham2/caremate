// تقرير PDF حقيقي: بنصوّر ورقة التقرير زي ما هي (عشان العربي يطلع صح) وبنحطها في ملف PDF
// بصفحات A4، مع هيدر وفوتر من عندنا واسم ملف نضيف. مفيش نافذة طباعة.
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export async function makeReportPdf(el, { period, date }) {
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 26;
  const headerH = 34;
  const footerH = 18;
  const usableW = pageW - margin * 2;
  const usableH = pageH - margin * 2 - headerH - footerH;
  const pxPerPt = canvas.width / usableW;
  const slicePx = Math.max(200, Math.floor(usableH * pxPerPt));

  let y = 0;
  let page = 0;
  while (y < canvas.height) {
    const h = Math.min(slicePx, canvas.height - y);
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = h;
    const ctx = slice.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, slice.width, h);
    ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
    const img = slice.toDataURL('image/jpeg', 0.92);

    if (page > 0) pdf.addPage();
    pdf.setFillColor(13, 148, 136);
    pdf.rect(0, 0, pageW, 5, 'F');
    pdf.setFontSize(11);
    pdf.setTextColor(15, 23, 42);
    pdf.text('CareMate - Health Report', margin, margin + 6);
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`${period}   |   ${date}`, margin, margin + 18);
    pdf.addImage(img, 'JPEG', margin, margin + headerH, usableW, h / pxPerPt, undefined, 'FAST');
    pdf.setFontSize(8);
    pdf.setTextColor(148, 163, 184);
    pdf.text(`CareMate  ${page + 1}`, pageW - margin, pageH - margin + 4, { align: 'right' });
    y += h;
    page += 1;
  }
  return { blob: pdf.output('blob'), pages: page };
}

export function savePdf(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
