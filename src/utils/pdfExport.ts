import { jsPDF } from 'jspdf';
import type { ComplianceAnalysisRecord } from '../types/lexforge.ts';
import { LEXFORGE_DISCLAIMER } from '../types/lexforge.ts';

export function exportCompliancePdf(analysis: ComplianceAnalysisRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - margin * 2;
  let y = 50;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 50;
    }
  };

  const addWrappedText = (text: string, fontSize: number, color: [number, number, number], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    const lineHeight = fontSize * 1.38;
    for (const line of lines) {
      ensureSpace(lineHeight + 4);
      doc.text(line, margin, y);
      y += lineHeight;
    }
  };

  // Header Banner
  doc.setFillColor(10, 17, 34);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text('LEXFORGE', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(147, 197, 253);
  doc.text('Cross-Jurisdictional Regulatory Compliance Engineering Specification', margin, 54);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Verification Status: ${analysis.verificationMode.toUpperCase()}  |  Risk Level: ${analysis.riskLevel.toUpperCase()}  |  Generated: ${new Date().toISOString().slice(0, 10)}`,
    margin,
    71
  );

  y = 114;

  addWrappedText(analysis.productFeature, 15, [15, 23, 42], true);
  y += 4;
  addWrappedText(
    `Industry: ${analysis.industry}  |  Jurisdictions: ${analysis.jurisdictions.join(', ')}  |  Conflicts Detected: ${analysis.conflictCount}`,
    10,
    [71, 85, 105]
  );
  y += 10;

  if (analysis.verificationMode === 'demo_simulation') {
    addWrappedText(
      'NOTICE: This report was generated in DEMO SIMULATION MODE for evaluation purposes. Simulated results are not verified legal conclusions.',
      10,
      [180, 83, 9],
      true
    );
    y += 8;
  } else if (analysis.verificationMode === 'insufficient_evidence') {
    addWrappedText(
      'INSUFFICIENT LEGAL EVIDENCE – NO VERIFIED CONCLUSION GENERATED.',
      10,
      [185, 28, 28],
      true
    );
    y += 8;
  }

  addWrappedText('Executive Summary', 12, [30, 58, 138], true);
  y += 4;
  addWrappedText(analysis.resultPayload.executiveSummary, 10, [30, 41, 59]);
  y += 12;

  addWrappedText('Formal Conflict Matrix & Evidence Traceability', 12, [30, 58, 138], true);
  y += 6;

  for (const conflict of analysis.resultPayload.conflicts) {
    ensureSpace(80);
    addWrappedText(
      `${conflict.conflictId} — ${conflict.nature} (${conflict.severity}) | ${conflict.sideA.jurisdiction} vs. ${conflict.sideB.jurisdiction}`,
      10.5,
      [15, 23, 42],
      true
    );
    y += 2;
    addWrappedText(
      `[A] ${conflict.sideA.legislationTitle} (${conflict.sideA.section}) — "${conflict.sideA.exactQuotation}"`,
      9,
      [51, 65, 85]
    );
    addWrappedText(
      `[B] ${conflict.sideB.legislationTitle} (${conflict.sideB.section}) — "${conflict.sideB.exactQuotation}"`,
      9,
      [51, 65, 85]
    );
    addWrappedText(`Conflict Analysis: ${conflict.explanation}`, 9.5, [30, 41, 59]);
    addWrappedText(`Technical Workaround: ${conflict.recommendedWorkaround}`, 9.5, [29, 78, 216]);
    y += 10;
  }

  addWrappedText('Compliance Specification & Policy Controls', 12, [30, 58, 138], true);
  y += 6;
  for (const sec of analysis.resultPayload.policySections) {
    ensureSpace(50);
    addWrappedText(sec.heading, 10.5, [15, 23, 42], true);
    y += 2;
    addWrappedText(sec.content, 9.5, [30, 41, 59]);
    y += 8;
  }

  addWrappedText('Mandatory Rights Protection (Legal Rights Guardian)', 12, [30, 58, 138], true);
  y += 4;
  for (const chk of analysis.resultPayload.rightsGuardian.checks) {
    addWrappedText(`• ${chk.rightName} [${chk.status.toUpperCase()}]: ${chk.details}`, 9.5, [30, 41, 59]);
  }
  y += 12;

  ensureSpace(45);
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  addWrappedText(`DISCLAIMER: ${LEXFORGE_DISCLAIMER}`, 8.5, [100, 116, 139], true);

  const safeName = analysis.productFeature
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40);
  doc.save(`lexforge-spec-${safeName || 'report'}.pdf`);
}
