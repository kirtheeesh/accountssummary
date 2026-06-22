import { useState } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useGetStatementDashboard, getGetStatementDashboardQueryKey } from "@/lib/api-hooks";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import * as XLSX from "xlsx";
import { 
  ArrowLeft, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Calendar,
  Hash,
  FileText,
  TrendingUp,
  List,
  Search,
  Download
} from "lucide-react";

export default function ParticularDetailPage() {
  const [location] = useLocation();
  const params = useParams<{ id: string }>();
  const id = params.id;
  
  // Robust extraction: get everything after '/particular/'
  const urlParts = location.split('/particular/');
  const rawKey = urlParts[1] || "";
  const decodedKey = decodeURIComponent(rawKey);

  const [monthFilter, setMonthFilter] = useState<string>("all");

  const { data: dashboard, isLoading } = useGetStatementDashboard(id, {
    query: { enabled: !!id, queryKey: getGetStatementDashboardQueryKey(id) },
  });

  if (isLoading) {
    return (
      <Layout statementId={id}>
        <div className="space-y-6 text-center py-20">
          <Skeleton className="h-8 w-64 mx-auto mb-4" />
          <Skeleton className="h-4 w-96 mx-auto" />
        </div>
      </Layout>
    );
  }

  // Robust finding logic: Try exact key, try decoded key, then try matching by displayName
  let group = dashboard?.groupedParticulars.find((g) => g.key === rawKey || g.key === decodedKey);
  
  if (!group && dashboard) {
    // Fallback: search by displayName (case insensitive)
    group = dashboard.groupedParticulars.find(g => 
      g.displayName.toLowerCase() === decodedKey.toLowerCase() || 
      g.displayName.toLowerCase() === rawKey.toLowerCase() ||
      decodedKey.toLowerCase().includes(g.displayName.toLowerCase())
    );
  }

  if (!group) {
    return (
      <Layout statementId={id}>
        <div className="flex flex-col items-center justify-center min-h-[400px] gap-6 text-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center">
            <Search className="w-8 h-8 text-muted-foreground/40" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold">Particular not found</h2>
            <p className="text-sm text-muted-foreground max-w-sm">
              We couldn't find a recipient matching this key. It might be due to special characters or a session timeout.
            </p>
          </div>
          <div className="bg-muted p-3 rounded font-mono text-[10px] text-muted-foreground break-all max-w-md">
            DEBUG_KEY: {rawKey || "EMPTY"}
          </div>
          <Link href={`/statements/${id}/dashboard`}><Button><ArrowLeft className="w-4 h-4 mr-2" /> Back to Dashboard</Button></Link>
        </div>
      </Layout>
    );
  }

  const transactions = group.transactions || [];
  const months = Array.from(new Set(transactions.map(t => t.date?.slice(0, 7)).filter(Boolean))).sort().reverse();
  const filtered = transactions.filter(t => monthFilter === "all" || (t.date && t.date.slice(0, 7) === monthFilter));

  const avgDebit = group.totalDebit / (transactions.filter(t => t.debit > 0).length || 1);
  const avgCredit = group.totalCredit / (transactions.filter(t => t.credit > 0).length || 1);
  const maxTxn = Math.max(...transactions.map(t => Math.max(t.debit, t.credit)));

  const description = `This record shows ${group.transactionCount} transaction${group.transactionCount !== 1 ? "s" : ""} between ${group.firstDate} and ${group.lastDate}. ${group.totalDebit > 0 ? `You have sent a total of ${formatCurrency(group.totalDebit)}.` : ""} ${group.totalCredit > 0 ? `You have received ${formatCurrency(group.totalCredit)}.` : ""}`;

  const downloadExcel = () => {
    // 1. Create Summary Data
    const summaryData = [
      ["FINANCIAL SUMMARY REPORT"],
      ["Recipient:", group.displayName],
      ["Bucket:", group.bucket],
      ["Period:", `${group.firstDate} to ${group.lastDate}`],
      ["Total Paid Out:", group.totalDebit],
      ["Total Received:", group.totalCredit],
      ["Net Impact:", group.netAmount],
      ["Transaction Count:", group.transactionCount],
      [],
      ["DETAILED TRANSACTION LOG"]
    ];

    // 2. Transformed Table Data
    const tableHeaders = ["Date", "Description", "Type", "Reference", "Paid Out (DR)", "Received (CR)", "Balance"];
    const rowData = filtered.map(t => [
      t.date || "",
      t.particulars || "",
      t.transactionType || "Transfer",
      t.refNo || "",
      t.debit || 0,
      t.credit || 0,
      t.balance || 0
    ]);

    // 3. Combine everything
    const ws = XLSX.utils.aoa_to_sheet([...summaryData, tableHeaders, ...rowData]);

    // 4. Set Column Widths
    const wscols = [
      {wch: 12}, // Date
      {wch: 50}, // Description
      {wch: 15}, // Type
      {wch: 20}, // Reference
      {wch: 15}, // Paid Out
      {wch: 15}, // Received
      {wch: 15}, // Balance
    ];
    ws["!cols"] = wscols;

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "History");
    XLSX.writeFile(wb, `${group.displayName.slice(0, 30)}_Report.xlsx`);
  };

  return (
    <Layout statementId={id}>
      <div className="space-y-6">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Link href={`/statements/${id}/dashboard`}>
                <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-muted">
                  <ArrowLeft className="w-4 h-4" />
                </Button>
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">{group.displayName}</h1>
              <Badge className="bg-primary/10 text-primary hover:bg-primary/20 border-none font-mono py-0.5 px-2">{group.bucket}</Badge>
            </div>
            <Button onClick={downloadExcel} variant="outline" size="sm" className="h-8 font-mono text-[10px] gap-2 border-primary/20 hover:bg-primary/5">
              <Download className="w-3 h-3" /> EXPORT EXCEL
            </Button>
          </div>
          <p className="text-muted-foreground font-mono text-xs ml-11 max-w-3xl leading-relaxed">
            {group.originalParticular}
          </p>
        </div>

        {/* Story Summary Card */}
        <div className="bg-primary/5 border border-primary/20 rounded-sm p-4 flex items-center gap-4">
          <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <p className="text-sm text-foreground/90 leading-snug">
            {description}
          </p>
        </div>

        {/* Extended KPI Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-sm p-5 shadow-sm relative group hover:border-rose-500/30 transition-colors">
            <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.2em] mb-2">Total Paid Out</div>
            <div className="text-2xl font-bold font-mono text-rose-400">{formatCurrency(group.totalDebit)}</div>
            <div className="flex items-center gap-1.5 mt-2 text-[10px] text-muted-foreground font-mono">
              <span className="text-rose-400/80">Avg {formatCurrency(avgDebit)}</span>
              <span>•</span>
              <span>{transactions.filter(t => t.debit > 0).length} txns</span>
            </div>
            <ArrowDownLeft className="absolute bottom-4 right-4 w-6 h-6 opacity-5 text-rose-400" />
          </div>

          <div className="bg-card border border-border rounded-sm p-5 shadow-sm relative group hover:border-teal-500/30 transition-colors">
            <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.2em] mb-2">Total Received</div>
            <div className="text-2xl font-bold font-mono text-teal-400">{formatCurrency(group.totalCredit)}</div>
            <div className="flex items-center gap-1.5 mt-2 text-[10px] text-muted-foreground font-mono">
              <span className="text-teal-400/80">Avg {formatCurrency(avgCredit)}</span>
              <span>•</span>
              <span>{transactions.filter(t => t.credit > 0).length} txns</span>
            </div>
            <ArrowUpRight className="absolute bottom-4 right-4 w-6 h-6 opacity-5 text-teal-400" />
          </div>

          <div className="bg-card border border-border rounded-sm p-5 shadow-sm">
            <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.2em] mb-2">Peak Transaction</div>
            <div className="text-2xl font-bold font-mono text-foreground">{formatCurrency(maxTxn)}</div>
            <div className="text-[10px] text-muted-foreground mt-2 font-mono flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-primary" /> Highest single value
            </div>
          </div>

          <div className={`bg-card border rounded-sm p-5 shadow-sm ${group.netAmount >= 0 ? "border-teal-500/20" : "border-rose-500/20"}`}>
            <div className="text-[10px] font-mono text-muted-foreground uppercase tracking-[0.2em] mb-2">Wallet Impact</div>
            <div className={`text-2xl font-bold font-mono ${group.netAmount >= 0 ? "text-teal-400" : "text-rose-400"}`}>
              {group.netAmount > 0 ? "+" : ""}{formatCurrency(group.netAmount)}
            </div>
            <div className="text-[10px] text-muted-foreground mt-2 font-mono">
              Net balance change
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-border pb-2 pt-4">
          <h2 className="text-sm font-bold font-mono uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <List className="w-4 h-4" /> Transaction History
          </h2>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground font-mono">Filter by Month:</span>
            <select 
              className="bg-card border border-border text-xs rounded px-2 py-1 h-8 font-mono outline-none focus:ring-1 focus:ring-primary"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="all">All Months</option>
              {months.map(m => <option key={m} value={m as string}>{m}</option>)}
            </select>
          </div>
        </div>

        {/* Transaction Table */}
        <div className="rounded-sm border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-border bg-muted/40 font-mono text-[10px] uppercase tracking-tighter text-muted-foreground">
                  <th className="px-6 py-4 font-medium">Date</th>
                  <th className="px-6 py-4 font-medium">Transaction Description</th>
                  <th className="px-6 py-4 font-medium text-right text-rose-400">Paid Out</th>
                  <th className="px-6 py-4 font-medium text-right text-teal-400">Received</th>
                  <th className="px-6 py-4 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filtered.map((t, i) => (
                  <tr key={t.id || i} className="group hover:bg-muted/30 transition-colors">
                    <td className="px-6 py-4 font-mono text-muted-foreground whitespace-nowrap">{t.date || "—"}</td>
                    <td className="px-6 py-4 min-w-[350px]">
                      <div className="font-medium text-foreground group-hover:text-primary transition-colors">{t.particulars}</div>
                      <div className="flex items-center gap-3 mt-1 opacity-50 font-mono text-[9px]">
                        <span className="bg-muted px-1 rounded uppercase">{t.transactionType || "Transfer"}</span>
                        <span>REF: {t.refNo || "—"}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right font-mono">
                      {t.debit > 0 ? (
                        <span className="text-rose-400 font-bold bg-rose-500/10 px-2 py-1 rounded-sm">{formatCurrency(t.debit)}</span>
                      ) : "—"}
                    </td>
                    <td className="px-6 py-4 text-right font-mono">
                      {t.credit > 0 ? (
                        <span className="text-teal-400 font-bold bg-teal-500/10 px-2 py-1 rounded-sm">{formatCurrency(t.credit)}</span>
                      ) : "—"}
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-medium text-muted-foreground/80">{formatCurrency(t.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-16 text-center text-muted-foreground font-mono text-xs flex flex-col items-center gap-3">
              <Search className="w-8 h-8 opacity-20" />
              There are no transactions for the selected month.
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
