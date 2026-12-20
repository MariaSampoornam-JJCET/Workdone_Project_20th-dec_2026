import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { AiSummary } from "@/lib/ai-summary";
import { LETTERHEAD_HEIGHT, LETTERHEAD_PNG_BASE64, LETTERHEAD_WIDTH } from "@/lib/assets/letterhead";
import { formatReportDate } from "@/lib/report-columns";
import type { ReportData } from "@/lib/report-data";

// Never break words with hyphens (names and class labels must stay readable).
Font.registerHyphenationCallback((word) => [word]);

// Same layout as the Word report (and the department's sample): letterhead, title,
// S.NO / Name / Work done (Academic, Fees follow up, Research work), summary, signatures.
const B = { borderWidth: 0.75, borderColor: "#000" };
const s = StyleSheet.create({
  page: { paddingVertical: 34, paddingHorizontal: 40, fontSize: 9.5, fontFamily: "Times-Roman" },
  logo: { alignSelf: "center", marginBottom: 6 },
  center: { textAlign: "center", fontFamily: "Times-Bold", fontSize: 12 },
  date: { fontFamily: "Times-Bold", fontSize: 11, marginTop: 8, marginBottom: 6 },
  table: { borderTopWidth: 0.75, borderLeftWidth: 0.75, borderColor: "#000" },
  row: { flexDirection: "row" },
  cell: { ...B, borderTopWidth: 0, borderLeftWidth: 0, padding: 3 },
  hd: { fontFamily: "Times-Bold", textAlign: "center", fontSize: 9 },
  cSno: { width: "5%" },
  cName: { width: "15%" },
  cAcad: { width: "35%" },
  cFees: { width: "15%" },
  cAdm: { width: "15%" },
  cRes: { width: "15%" },
  sum: { marginTop: 12 },
  sumLine: { marginBottom: 4 },
  bold: { fontFamily: "Times-Bold" },
  sign: { marginTop: 56, flexDirection: "row", justifyContent: "space-between", fontFamily: "Times-Bold", fontSize: 11 },
});

function ReportDocument({ data, summary }: { data: ReportData; summary: AiSummary | null }) {
  const reported = data.submittedCount + data.onLeaveCount;
  const logoWidth = 360;
  const logoHeight = (logoWidth * LETTERHEAD_HEIGHT) / LETTERHEAD_WIDTH;
  return (
    <Document title={`Daily Work Report ${formatReportDate(data.date)}`}>
      <Page size="A4" style={s.page}>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image, not an HTML img */}
        <Image
          style={{ ...s.logo, width: logoWidth, height: logoHeight }}
          src={`data:image/png;base64,${LETTERHEAD_PNG_BASE64}`}
        />
        <Text style={s.center}>{data.department.toUpperCase()}</Text>
        <Text style={s.center}>DAILY WORK REPORT</Text>
        <Text style={s.date}>Date: {formatReportDate(data.date)}</Text>

        <View style={s.table}>
          <View style={s.row}>
            <View style={[s.cell, s.cSno, { justifyContent: "center" }]}><Text style={s.hd}>S. NO</Text></View>
            <View style={[s.cell, s.cName, { justifyContent: "center" }]}><Text style={s.hd}>NAME OF THE FACULTY</Text></View>
            <View style={{ width: "80%" }}>
              <View style={[s.cell, { borderBottomWidth: 0.75 }]}><Text style={s.hd}>WORK DONE</Text></View>
              <View style={s.row}>
                <View style={[s.cell, { width: "43.75%" }]}><Text style={s.hd}>Academic</Text></View>
                <View style={[s.cell, { width: "18.75%" }]}><Text style={s.hd}>Fees Follow up</Text></View>
                <View style={[s.cell, { width: "18.75%" }]}><Text style={s.hd}>Admission</Text></View>
                <View style={[s.cell, { width: "18.75%" }]}><Text style={s.hd}>Research work</Text></View>
              </View>
            </View>
          </View>
          {data.rows.map((r, i) => (
            <View key={r.userId} style={s.row} wrap={false}>
              <View style={[s.cell, s.cSno]}><Text>{i + 1}.</Text></View>
              <View style={[s.cell, s.cName]}><Text>{r.name}</Text></View>
              <View style={[s.cell, s.cAcad]}>
                {r.columns.academic.map((t, k) => <Text key={k}>{t}</Text>)}
              </View>
              <View style={[s.cell, s.cFees]}>
                {r.columns.fees.map((t, k) => <Text key={k}>{t}</Text>)}
              </View>
              <View style={[s.cell, s.cAdm]}>
                {r.columns.admission.map((t, k) => <Text key={k}>{t}</Text>)}
              </View>
              <View style={[s.cell, s.cRes]}>
                {r.columns.research.map((t, k) => <Text key={k}>{t}</Text>)}
              </View>
            </View>
          ))}
        </View>

        <View style={s.sum} wrap={false}>
          <Text style={s.sumLine}>
            <Text style={s.bold}>SUMMARY: </Text>
            {data.feesLine ? `Fees follow up: ${data.feesLine}` : ""}
          </Text>
          <Text style={s.sumLine}>
            <Text style={s.bold}>Academic Work: </Text>
            {data.academicWork}
          </Text>
          {data.admissionWork ? (
            <Text style={s.sumLine}>
              <Text style={s.bold}>Admission Work: </Text>
              {data.admissionWork}
            </Text>
          ) : null}
          {data.researchWork ? (
            <Text style={s.sumLine}>
              <Text style={s.bold}>Research Work: </Text>
              {data.researchWork}
            </Text>
          ) : null}
          {summary?.overview ? (
            <Text style={s.sumLine}>
              <Text style={s.bold}>Overview: </Text>
              {summary.overview}
            </Text>
          ) : null}
          <Text style={s.sumLine}>
            <Text style={s.bold}>Reported: </Text>
            {reported} of {data.totalPeople}
            {data.onLeaveCount ? ` (${data.onLeaveCount} on leave)` : ""}.
          </Text>
          {data.notSubmitted.length > 0 ? (
            <Text style={s.sumLine}>
              <Text style={s.bold}>Not submitted: </Text>
              {data.notSubmitted.map((n) => n.name).join(", ")}
            </Text>
          ) : null}
        </View>

        <View style={s.sign} wrap={false}>
          <Text>HOD/{data.departmentShort}</Text>
          <Text>Principal</Text>
        </View>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(data: ReportData, summary: AiSummary | null): Promise<Buffer> {
  return renderToBuffer(<ReportDocument data={data} summary={summary} />);
}
