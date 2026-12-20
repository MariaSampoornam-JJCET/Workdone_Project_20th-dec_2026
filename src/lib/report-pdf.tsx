import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { AiSummary } from "@/lib/ai-summary";
import type { ReportData } from "@/lib/report-data";

const s = StyleSheet.create({
  page: { padding: 28, fontSize: 9, fontFamily: "Helvetica" },
  title: { fontSize: 14, fontWeight: 700, marginBottom: 2 },
  sub: { fontSize: 10, color: "#475569", marginBottom: 10 },
  summaryLine: { fontSize: 10, marginBottom: 8, fontWeight: 700 },
  box: { borderWidth: 1, borderColor: "#cbd5e1", padding: 6, marginBottom: 8 },
  head: { flexDirection: "row", backgroundColor: "#e2e8f0", fontWeight: 700 },
  row: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#e2e8f0" },
  cName: { width: "20%", padding: 4 },
  cClasses: { width: "50%", padding: 4 },
  cOthers: { width: "30%", padding: 4 },
  h2: { fontSize: 11, fontWeight: 700, marginTop: 8, marginBottom: 4 },
});

function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    weekday: "long",
    timeZone: "UTC",
  });
}

function ReportDocument({ data, summary }: { data: ReportData; summary: AiSummary | null }) {
  const summaryByUser = new Map(summary?.perFaculty.map((p) => [p.userId, p.summary]));
  return (
    <Document title={`Work Done Report ${data.date}`}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <Text style={s.title}>{data.department}</Text>
        <Text style={s.sub}>Daily Work Done Report – {formatDate(data.date)}</Text>
        <Text style={s.summaryLine}>
          {data.submittedCount + data.onLeaveCount} of {data.totalPeople} reported
          {data.onLeaveCount ? ` (${data.onLeaveCount} on leave)` : ""}
        </Text>

        {summary && (
          <View style={s.box}>
            <Text style={{ fontWeight: 700, marginBottom: 2 }}>Summary</Text>
            <Text>{summary.overview}</Text>
          </View>
        )}

        <View style={s.head}>
          <Text style={s.cName}>Faculty</Text>
          <Text style={s.cClasses}>Hour-wise classes</Text>
          <Text style={s.cOthers}>Other works</Text>
        </View>
        {data.rows.map((r) => (
          <View key={r.userId} style={s.row} wrap={false}>
            <View style={s.cName}>
              <Text>{r.name}</Text>
              {r.designation ? <Text style={{ color: "#64748b" }}>{r.designation}</Text> : null}
            </View>
            <View style={s.cClasses}>
              {r.onLeave ? (
                <Text>On leave / no classes</Text>
              ) : r.periods.length === 0 ? (
                <Text>–</Text>
              ) : (
                r.periods.map((p) => (
                  <Text key={p.hour}>
                    {p.hour}. {p.classLabel} – {p.subjectLabel}: {p.activity}
                  </Text>
                ))
              )}
              {summaryByUser.get(r.userId) ? (
                <Text style={{ color: "#475569", marginTop: 3 }}>{summaryByUser.get(r.userId)}</Text>
              ) : null}
            </View>
            <View style={s.cOthers}>
              {r.others.length === 0 ? (
                <Text>–</Text>
              ) : (
                r.others.map((o) => (
                  <Text key={o.category}>
                    {o.category}
                    {o.details ? `: ${o.details}` : ""}
                  </Text>
                ))
              )}
            </View>
          </View>
        ))}

        <Text style={s.h2}>Not submitted ({data.notSubmitted.length})</Text>
        <Text>
          {data.notSubmitted.length ? data.notSubmitted.map((n) => n.name).join(", ") : "None – everyone has reported."}
        </Text>
      </Page>
    </Document>
  );
}

export async function renderReportPdf(data: ReportData, summary: AiSummary | null): Promise<Buffer> {
  return renderToBuffer(<ReportDocument data={data} summary={summary} />);
}
