import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, PageBreak } from 'docx';

const ALIGN = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED };
const HEAD = { h1: HeadingLevel.HEADING_1, h2: HeadingLevel.HEADING_2, h3: HeadingLevel.HEADING_3 };

/**
 * Bangun DOCX dari daftar halaman berisi paragraf:
 * pages: [[{ kind:'p'|'h1'|'h2'|'h3', text, align, bold, italic, size (pt) }]]
 */
export async function buildDocx(pages, { title = 'Dokumen', bodySize = 11 } = {}) {
    const children = [];
    pages.forEach((paras, pi) => {
        paras.forEach((p, i) => {
            const isHead = p.kind && p.kind !== 'p';
            // Pertahankan tab sebagai pemisah kolom sederhana
            const parts = p.text.split('\t');
            const runs = [];
            parts.forEach((part, k) => {
                runs.push(
                    new TextRun({
                        text: part,
                        bold: !isHead && p.bold ? true : undefined,
                        italics: p.italic || undefined,
                        size: !isHead && p.size ? Math.round(Math.min(72, Math.max(6, p.size)) * 2) : undefined,
                    }),
                );
                if (k < parts.length - 1) runs.push(new TextRun({ text: '\t' }));
            });
            children.push(
                new Paragraph({
                    heading: HEAD[p.kind],
                    alignment: ALIGN[p.align] || undefined,
                    spacing: { after: 120 },
                    pageBreakBefore: pi > 0 && i === 0 ? true : undefined,
                    children: runs,
                }),
            );
        });
        if (!paras.length && pi > 0) children.push(new Paragraph({ children: [new PageBreak()] }));
    });
    if (!children.length) children.push(new Paragraph({ children: [new TextRun('')] }));

    const doc = new Document({
        title,
        creator: 'TheSolutionID-Tools',
        styles: {
            default: {
                document: { run: { font: 'Calibri', size: Math.round(bodySize * 2) } },
            },
        },
        sections: [{ properties: {}, children }],
    });
    return Packer.toBlob(doc);
}
