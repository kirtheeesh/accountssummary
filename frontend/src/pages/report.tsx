import { useParams, Link } from "wouter";
import {
  useGetStatementReport,
  getGetStatementReportQueryKey,
} from "@/lib/api-hooks";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNumber, formatDate } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Download,
  FileText,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  Activity,
  Repeat,
  Tag,
  BarChart2,
  Wallet,
  Users,
  CreditCard,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

const INSIGHT_ICONS: Record<string, React.ElementType> = {
  "top-debit": TrendingDown,
  "top-credit": TrendingUp,
  "most-frequent": Repeat,
  "uncategorized": AlertTriangle,
  "high-debit-day": TrendingDown,
  "high-credit-day": TrendingUp,
  "upi-summary": Activity,
  "repeated-amount": RefreshCw,
};

const INSIGHT_COLORS: Record<string, string> = {
  "top-debit": "text-rose-400 bg-rose-900/20 border-rose-900/40",
  "top-credit": "text-teal-400 bg-teal-900/20 border-teal-900/40",
  "most-frequent": "text-violet-400 bg-violet-900/20 border-violet-900/40",
  "uncategorized": "text-amber-400 bg-amber-900/20 border-amber-900/40",
  "high-debit-day": "text-rose-400 bg-rose-900/20 border-rose-900/40",
  "high-credit-day": "text-teal-400 bg-teal-900/20 border-teal-900/40",
  "upi-summary": "text-sky-400 bg-sky-900/20 border-sky-900/40",
  "repeated-amount": "text-orange-400 bg-orange-900/20 border-orange-900/40",
};

function KpiCard({
  title,
  value,
  colorClass = "",
  icon: Icon,
}: {
  title: string;
  value: string | number;
  colorClass?: string;
  icon?: React.ElementType;
}) {
  return (
    <Card className="rounded-sm border-border bg-card">
      <CardHeader className="p-3 pb-1">
        <CardTitle className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1">
          {Icon && <Icon className="w-3 h-3" />}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className={`text-base font-semibold tracking-tight font-mono ${colorClass}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

export default function Report() {
  const params = useParams();
  const id = params.id as string;

  const { data: report, isLoading } = useGetStatementReport(id, {
    query: { enabled: !!id, queryKey: getGetStatementReportQueryKey(id) },
  });

  const downloadPDF = async () => {
    const reportElement = document.getElementById("report-root");
    if (!reportElement) return;

    try {
      const imgData = await toPng(reportElement, {
        quality: 1.0,
        backgroundColor: "#030712",
        skipFonts: true,
      });
      
      const img = new Image();
      img.src = imgData;
      await new Promise((resolve) => (img.onload = resolve));

      const pdf = new jsPDF({
        orientation: img.width > img.height ? "landscape" : "portrait",
        unit: "px",
        format: [img.width, img.height],
      });
      
      pdf.addImage(imgData, "PNG", 0, 0, img.width, img.height);
      const safeFileName = (report?.statementId || "report").slice(0, 8);
      pdf.save(`statement_report_${safeFileName}.pdf`);
    } catch (err) {
      console.error("PDF Generation Error:", err);
    }
  };

  const downloadSectionPDF = async (elementId: string, title: string) => {
    const reportElement = document.getElementById(elementId);
    if (!reportElement) return;

    try {
      const imgData = await toPng(reportElement, {
        quality: 1.0,
        backgroundColor: "#030712",
        skipFonts: true,
      });

      const img = new Image();
      img.src = imgData;
      await new Promise((resolve) => (img.onload = resolve));
      
      const pdf = new jsPDF({
        orientation: img.width > img.height ? "landscape" : "portrait",
        unit: "px",
        format: [img.width, img.height],
      });
      
      pdf.addImage(imgData, "PNG", 0, 0, img.width, img.height);
      pdf.save(`${title.toLowerCase().replace(/\s+/g, '_')}.pdf`);
    } catch (err) {
      console.error("PDF Generation Error:", err);
    }
  };

  if (isLoading) {
    return (
      <Layout statementId={id}>
        <div className="space-y-6">
          <Skeleton className="h-10 w-full" />
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-9 gap-3">
            {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)}
          </div>
          <Skeleton className="h-[300px] w-full" />
          <Skeleton className="h-[300px] w-full" />
        </div>
      </Layout>
    );
  }

  if (!report) {
    return (
      <Layout statementId={id}>
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <AlertTriangle className="w-10 h-10 text-muted-foreground" />
          <p className="text-muted-foreground">Report not found.</p>
          <Link href="/">
            <Button variant="outline">Upload a Statement</Button>
          </Link>
        </div>
      </Layout>
    );
  }

  const { kpi, groupedParticulars, buckets, insights, topDebit, topCredit, dailyTrend } = report;

  return (
    <Layout statementId={id}>
      <div className="space-y-6" id="report-root">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Link href={`/statements/${id}/dashboard`}>
              <Button variant="ghost" size="sm" className="text-xs gap-1">
                <ArrowLeft className="w-3 h-3" /> Dashboard
              </Button>
            </Link>
            <h1 className="text-base font-mono font-bold uppercase tracking-wider">Full Report</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="text-xs gap-1 h-7 border-rose-500/50 text-rose-400 hover:bg-rose-500/10" onClick={downloadPDF}>
              <Download className="w-3 h-3" /> Download PDF
            </Button>
            <a href={`/api/statements/${id}/export/csv`} download>
              <Button size="sm" variant="outline" className="text-xs gap-1 h-7">
                <FileText className="w-3 h-3" /> Download CSV
              </Button>
            </a>
            <a href={`/api/statements/${id}/export/excel`} download>
              <Button size="sm" variant="default" className="text-xs gap-1 h-7">
                <Download className="w-3 h-3" /> Download Excel
              </Button>
            </a>
          </div>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-9 gap-3">
          <KpiCard title="Total TXNs" value={formatNumber(kpi.totalTransactions)} icon={BarChart2} />
          <KpiCard title="Total Debit" value={formatCurrency(kpi.totalDebit)} colorClass="text-rose-400" icon={TrendingDown} />
          <KpiCard title="Total Credit" value={formatCurrency(kpi.totalCredit)} colorClass="text-teal-400" icon={TrendingUp} />
          <KpiCard title="Net Flow" value={formatCurrency(kpi.netFlow)} colorClass={kpi.netFlow >= 0 ? "text-teal-400" : "text-rose-400"} icon={RefreshCw} />
          <KpiCard title="Opening Bal" value={formatCurrency(kpi.openingBalance)} icon={Wallet} />
          <KpiCard title="Closing Bal" value={formatCurrency(kpi.closingBalance)} icon={Wallet} />
          <KpiCard title="Unique Entities" value={formatNumber(kpi.uniqueParticulars)} icon={Users} />
          <KpiCard title="My Account" value={formatCurrency(kpi.myAccountTotal)} icon={CreditCard} />
          <KpiCard title="Other Accounts" value={formatCurrency(kpi.otherAccountsTotal)} icon={FileText} />
        </div>

        {/* Insights */}
        {insights.length > 0 && (
          <div>
            <h2 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Smart Insights</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {insights.map((ins, i) => {
                const Icon = INSIGHT_ICONS[ins.type] ?? Tag;
                const colorClass = INSIGHT_COLORS[ins.type] ?? "text-foreground bg-muted/20 border-border";
                return (
                  <div key={i} className={`border rounded-sm p-4 ${colorClass}`}>
                    <div className="flex items-start gap-2">
                      <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider">{ins.title}</p>
                        <p className="text-[11px] mt-1 text-foreground/70 leading-relaxed">{ins.description}</p>
                        {ins.value && <p className="text-sm font-mono font-bold mt-1">{ins.value}</p>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Bucket Summary */}
        <div>
          <h2 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">Bucket Summary</h2>
          <div className="overflow-x-auto rounded-sm border border-border">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Bucket</th>
                  <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Total Debit</th>
                  <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Total Credit</th>
                  <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Net Amount</th>
                  <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Groups</th>
                  <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Transactions</th>
                </tr>
              </thead>
              <tbody>
                {buckets.map((b) => (
                  <tr key={b.id} className="border-b border-border hover:bg-muted/20 transition-colors">
                    <td className="p-3 font-medium">{b.name}</td>
                    <td className="p-3 text-right font-mono text-rose-400">{b.totalDebit > 0 ? formatCurrency(b.totalDebit) : "—"}</td>
                    <td className="p-3 text-right font-mono text-teal-400">{b.totalCredit > 0 ? formatCurrency(b.totalCredit) : "—"}</td>
                    <td className={`p-3 text-right font-mono ${b.netAmount >= 0 ? "text-teal-400" : "text-rose-400"}`}>{formatCurrency(b.netAmount)}</td>
                    <td className="p-3 text-right font-mono text-muted-foreground">{b.groupCount}</td>
                    <td className="p-3 text-right font-mono text-muted-foreground">{b.transactionCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Debit & Credit side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div id="debit-groups-section">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-mono text-muted-foreground uppercase tracking-wider">All Debit Groups ({topDebit.length})</h2>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" title="Download Section PDF" className="h-6 w-6 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10" onClick={() => downloadSectionPDF("debit-groups-section", "All_Debit_Groups")}>
                  <FileText className="w-3.5 h-3.5" />
                </Button>
                <a href={`/api/statements/${id}/export/excel?type=debit`} download title="Download Section Excel">
                  <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted">
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                </a>
              </div>
            </div>
            <div className="rounded-sm border border-border overflow-hidden">
              <ScrollArea className="h-[400px]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-card z-10">
                    <tr className="border-b border-border bg-muted/40">
                      <th className="p-2 text-left font-mono text-muted-foreground uppercase tracking-wider">#</th>
                      <th className="p-2 text-left font-mono text-muted-foreground uppercase tracking-wider">Particular</th>
                      <th className="p-2 text-right font-mono text-muted-foreground uppercase tracking-wider">Total Debit</th>
                      <th className="p-2 text-right font-mono text-muted-foreground uppercase tracking-wider">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topDebit.map((g, i) => (
                      <tr key={g.key} className="border-b border-border hover:bg-muted/20 transition-colors">
                        <td className="p-2 text-muted-foreground font-mono">{i + 1}</td>
                        <td className="p-2 max-w-[160px]">
                          <div className="truncate font-medium" title={g.originalParticular}>{g.displayName}</div>
                          <div className="truncate text-[10px] text-muted-foreground font-mono">{g.originalParticular.slice(0, 40)}{g.originalParticular.length > 40 ? "…" : ""}</div>
                        </td>
                        <td className="p-2 text-right font-mono text-rose-400 font-semibold">{formatCurrency(g.totalDebit)}</td>
                        <td className="p-2 text-right font-mono text-muted-foreground">{g.transactionCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </div>
          </div>

          <div id="credit-groups-section">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-mono text-muted-foreground uppercase tracking-wider">All Credit Groups ({topCredit.length})</h2>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" title="Download Section PDF" className="h-6 w-6 text-teal-400 hover:text-teal-300 hover:bg-teal-500/10" onClick={() => downloadSectionPDF("credit-groups-section", "All_Credit_Groups")}>
                  <FileText className="w-3.5 h-3.5" />
                </Button>
                <a href={`/api/statements/${id}/export/excel?type=credit`} download title="Download Section Excel">
                  <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-foreground hover:bg-muted">
                    <Download className="w-3.5 h-3.5" />
                  </Button>
                </a>
              </div>
            </div>
            <div className="rounded-sm border border-border overflow-hidden">
              <ScrollArea className="h-[400px]">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-card z-10">
                    <tr className="border-b border-border bg-muted/40">
                      <th className="p-2 text-left font-mono text-muted-foreground uppercase tracking-wider">#</th>
                      <th className="p-2 text-left font-mono text-muted-foreground uppercase tracking-wider">Particular</th>
                      <th className="p-2 text-right font-mono text-muted-foreground uppercase tracking-wider">Total Credit</th>
                      <th className="p-2 text-right font-mono text-muted-foreground uppercase tracking-wider">Count</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topCredit.map((g, i) => (
                      <tr key={g.key} className="border-b border-border hover:bg-muted/20 transition-colors">
                        <td className="p-2 text-muted-foreground font-mono">{i + 1}</td>
                        <td className="p-2 max-w-[160px]">
                          <div className="truncate font-medium" title={g.originalParticular}>{g.displayName}</div>
                          <div className="truncate text-[10px] text-muted-foreground font-mono">{g.originalParticular.slice(0, 40)}{g.originalParticular.length > 40 ? "…" : ""}</div>
                        </td>
                        <td className="p-2 text-right font-mono text-teal-400 font-semibold">{formatCurrency(g.totalCredit)}</td>
                        <td className="p-2 text-right font-mono text-muted-foreground">{g.transactionCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </div>
          </div>
        </div>

        {/* Daily Trend Chart */}
        <Card className="rounded-sm border-border bg-card">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Daily Transaction Trend</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <ResponsiveContainer width="100%" height={250}>
              <AreaChart data={dailyTrend} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="repDebit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="repCredit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(d) => d.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                <RechartsTooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontSize: 11 }} />
                <Area type="monotone" dataKey="debit" stroke="#f43f5e" strokeWidth={2} fill="url(#repDebit)" name="Debit" />
                <Area type="monotone" dataKey="credit" stroke="#14b8a6" strokeWidth={2} fill="url(#repCredit)" name="Credit" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Full Grouped Particulars Table */}
        <div>
          <h2 className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-3">
            All Grouped Particulars ({groupedParticulars.length})
          </h2>
          <div className="rounded-sm border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Display Name</th>
                    <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Original</th>
                    <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Debit</th>
                    <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Credit</th>
                    <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Net</th>
                    <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Count</th>
                    <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Date Range</th>
                    <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Bucket</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedParticulars.map((g) => {
                    const isHighValue = g.bucket === "unassigned" && g.totalDebit > 1000;
                    return (
                      <tr
                        key={g.key}
                        className={`border-b border-border transition-colors ${isHighValue ? "bg-rose-950/20" : "hover:bg-muted/20"}`}
                      >
                        <td className="p-3 font-medium max-w-[160px]">
                          <div className="flex items-center gap-1">
                            {isHighValue && <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />}
                            <span className="truncate">{g.displayName}</span>
                          </div>
                        </td>
                        <td className="p-3 text-muted-foreground max-w-[180px]">
                          <span className="truncate block font-mono text-[10px]" title={g.originalParticular}>
                            {g.originalParticular.slice(0, 45)}{g.originalParticular.length > 45 ? "…" : ""}
                          </span>
                        </td>
                        <td className="p-3 text-right font-mono text-rose-400">{g.totalDebit > 0 ? formatCurrency(g.totalDebit) : "—"}</td>
                        <td className="p-3 text-right font-mono text-teal-400">{g.totalCredit > 0 ? formatCurrency(g.totalCredit) : "—"}</td>
                        <td className={`p-3 text-right font-mono ${g.netAmount >= 0 ? "text-teal-400" : "text-rose-400"}`}>
                          {formatCurrency(g.netAmount)}
                        </td>
                        <td className="p-3 text-right font-mono text-muted-foreground">{g.transactionCount}</td>
                        <td className="p-3 font-mono text-[10px] text-muted-foreground">
                          {g.firstDate !== g.lastDate ? `${g.firstDate} → ${g.lastDate}` : g.firstDate}
                        </td>
                        <td className="p-3">
                          <Badge variant="outline" className="text-[10px] font-mono">
                            {g.bucket}
                          </Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
