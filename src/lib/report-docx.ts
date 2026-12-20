import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TabStopType,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import type { AiSummary } from "@/lib/ai-summary";
import { LETTERHEAD_HEIGHT, LETTERHEAD_PNG_BASE64, LETTERHEAD_WIDTH } from "@/lib/assets/letterhead";
import { formatReportDate } from "@/lib/report-columns";
import type { ReportData } from "@/lib/report-data";

const FONT = "Times New Roman";
// US Letter, 0.75" side margins -> 10080 DXA of usable width, same page as the department's sample.
const COLS = [500, 1500, 3500, 1500, 1500, 1580];
const TABLE_WIDTH = COLS.reduce((a, b) => a + b, 0);
const LINE = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const BORDERS = { top: LINE, bottom: LINE, left: LINE, right: LINE };

function run(text: string, opts: { bold?: boolean; size?: number; italics?: boolean } = {}) {
  return new TextRun({ text, font: FONT, size: opts.size ?? 22, bold: opts.bold, italics: opts.italics });
}

function cell(
  width: number,
  paragraphs: Paragraph[],
  opts: { columnSpan?: number; rowSpan?: number; center?: boolean } = {},
) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: BORDERS,
    columnSpan: opts.columnSpan,
    rowSpan: opts.rowSpan,
    verticalAlign: opts.center ? VerticalAlign.CENTER : VerticalAlign.TOP,
    margins: { top: 40, bottom: 40, left: 80, right: 80 },
    children: paragraphs,
  });
}

function head(text: string, width: number, opts: { columnSpan?: number; rowSpan?: number } = {}) {
  return cell(
    width,
    [new Paragraph({ alignment: AlignmentType.CENTER, children: [run(text, { bold: true, size: 20 })] })],
    { ...opts, center: true },
  );
}

function lines(texts: string[]): Paragraph[] {
  if (texts.length === 0) return [new Paragraph({ children: [run("", { size: 20 })] })];
  return texts.map(
    (t) => new Paragraph({ spacing: { after: 40 }, children: [run(t, { size: 20 })] }),
  );
}

export async function renderReportDocx(data: ReportData, summary: AiSummary | null): Promise<Buffer> {
  const logo = Buffer.from(LETTERHEAD_PNG_BASE64, "base64");
  const logoWidth = 470;
  const logoHeight = Math.round((logoWidth * LETTERHEAD_HEIGHT) / LETTERHEAD_WIDTH);

  const headerRows = [
    new TableRow({
      tableHeader: true,
      children: [
        head("S. NO", COLS[0], { rowSpan: 2 }),
        head("NAME OF THE FACULTY", COLS[1], { rowSpan: 2 }),
        head("WORK DONE", COLS[2] + COLS[3] + COLS[4] + COLS[5], { columnSpan: 4 }),
      ],
    }),
    new TableRow({
      tableHeader: true,
      children: [
        head("Academic", COLS[2]),
        head("Fees Follow up", COLS[3]),
        head("Admission", COLS[4]),
        head("Research work", COLS[5]),
      ],
    }),
  ];

  const bodyRows = data.rows.map(
    (r, i) =>
      new TableRow({
        cantSplit: true,
        children: [
          cell(COLS[0], [new Paragraph({ children: [run(`${i + 1}.`, { size: 20 })] })]),
          cell(COLS[1], [new Paragraph({ children: [run(r.name, { size: 20 })] })]),
          cell(COLS[2], lines(r.columns.academic)),
          cell(COLS[3], lines(r.columns.fees)),
          cell(COLS[4], lines(r.columns.admission)),
          cell(COLS[5], lines(r.columns.research)),
        ],
      }),
  );

  const reported = data.submittedCount + data.onLeaveCount;
  const summaryParas: Paragraph[] = [
    new Paragraph({
      spacing: { before: 240, after: 60 },
      children: [run("SUMMARY: ", { bold: true }), ...(data.feesLine ? [run(`Fees follow up: ${data.feesLine}`)] : [])],
    }),
    new Paragraph({
      spacing: { after: 60 },
      children: [run("Academic Work: ", { bold: true }), run(data.academicWork)],
    }),
  ];
  if (data.admissionWork) {
    summaryParas.push(
      new Paragraph({ spacing: { after: 60 }, children: [run("Admission Work: ", { bold: true }), run(data.admissionWork)] }),
    );
  }
  if (data.researchWork) {
    summaryParas.push(
      new Paragraph({ spacing: { after: 60 }, children: [run("Research Work: ", { bold: true }), run(data.researchWork)] }),
    );
  }
  if (summary?.overview) {
    summaryParas.push(
      new Paragraph({ spacing: { after: 60 }, children: [run("Overview: ", { bold: true }), run(summary.overview)] }),
    );
  }
  summaryParas.push(
    new Paragraph({
      spacing: { after: 60 },
      children: [
        run("Reported: ", { bold: true }),
        run(`${reported} of ${data.totalPeople}${data.onLeaveCount ? ` (${data.onLeaveCount} on leave)` : ""}.`),
      ],
    }),
  );
  if (data.notSubmitted.length > 0) {
    summaryParas.push(
      new Paragraph({
        spacing: { after: 60 },
        children: [run("Not submitted: ", { bold: true }), run(data.notSubmitted.map((n) => n.name).join(", "))],
      }),
    );
  }

  const doc = new Document({
    title: `Daily Work Report ${formatReportDate(data.date)}`,
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: 12240, height: 15840 },
            margin: { top: 720, bottom: 720, left: 1080, right: 1080 },
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new ImageRun({
                type: "png",
                data: logo,
                transformation: { width: logoWidth, height: logoHeight },
                altText: { title: "College letterhead", description: "College letterhead", name: "letterhead" },
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [run(data.department.toUpperCase(), { bold: true, size: 24 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [run("DAILY WORK REPORT", { bold: true, size: 24 })],
          }),
          new Paragraph({
            spacing: { before: 120, after: 120 },
            children: [run(`Date: ${formatReportDate(data.date)}`, { bold: true })],
          }),
          new Table({
            width: { size: TABLE_WIDTH, type: WidthType.DXA },
            columnWidths: COLS,
            rows: [...headerRows, ...bodyRows],
          }),
          ...summaryParas,
          new Paragraph({
            tabStops: [{ type: TabStopType.RIGHT, position: TABLE_WIDTH }],
            spacing: { before: 900 },
            children: [run(`HOD/${data.departmentShort}`, { bold: true }), run("\tPrincipal", { bold: true })],
          }),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
