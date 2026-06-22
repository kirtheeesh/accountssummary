import { useState } from "react";
import { useParams, Link } from "wouter";
import {
  useGetStatementDashboard,
  useGetBuckets,
  useUpdateParticularDisplayName,
  useUpdateParticularBucket,
  useCreateBucket,
  getGetStatementDashboardQueryKey,
  getGetBucketsQueryKey,
} from "@/lib/api-hooks";
import type { GroupedParticular } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatNumber } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Pencil,
  Check,
  X,
  Plus,
  FileText,
  TrendingDown,
  TrendingUp,
  BarChart2,
  Wallet,
  Users,
  CreditCard,
  RefreshCw,
  AlertTriangle,
  Search,
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  Minus,
  LayoutDashboard,
  List,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";

const CHART_COLORS = ["#14b8a6","#f43f5e","#a78bfa","#fb923c","#60a5fa","#4ade80","#f59e0b","#ec4899"];

const BUILTIN_BUCKETS = [
  { id: "unassigned", name: "Unassigned" },
  { id: "my-account", name: "My Account" },
  { id: "other-account", name: "Other Account" },
];

type ViewMode = "overview" | "particulars";

function KpiCard({ title, value, colorClass = "", icon: Icon }: {
  title: string; value: string | number; colorClass?: string; icon?: React.ElementType;
}) {
  return (
    <Card className="rounded-sm border-border bg-card">
      <CardHeader className="p-3 pb-1">
        <CardTitle className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider flex items-center gap-1">
          {Icon && <Icon className="w-3 h-3" />}{title}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <div className={`text-base font-semibold tracking-tight font-mono ${colorClass}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

// Mini horizontal bar showing the debit/credit split visually
function DebitCreditBar({ debit, credit }: { debit: number; credit: number }) {
  const total = debit + credit;
  if (total === 0) return null;
  const debitPct = (debit / total) * 100;
  return (
    <div className="flex h-1 w-full rounded-full overflow-hidden gap-px">
      <div className="bg-rose-500/70 rounded-full transition-all" style={{ width: `${debitPct}%` }} />
      <div className="bg-teal-500/70 rounded-full transition-all flex-1" />
    </div>
  );
}

export default function Dashboard() {
  const params = useParams();
  const id = params.id as string;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<ViewMode>("overview");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<"totalDebit" | "totalCredit" | "transactionCount">("totalDebit");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [newBucketDialog, setNewBucketDialog] = useState(false);
  const [newBucketName, setNewBucketName] = useState("");
  const [sidebarSearch, setSidebarSearch] = useState("");
  // UI state to persist across particular detail views
  const [monthFilter, setMonthFilter] = useState<string | "all">("all");
  const [groupRepeats, setGroupRepeats] = useState(true);

  const { data: dashboard, isLoading } = useGetStatementDashboard(id, {
    query: { enabled: !!id, queryKey: getGetStatementDashboardQueryKey(id) },
  });
  const { data: bucketsData } = useGetBuckets(id, {
    query: { enabled: !!id, queryKey: getGetBucketsQueryKey(id) },
  });

  const updateName = useUpdateParticularDisplayName({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetStatementDashboardQueryKey(id) });
        setEditingKey(null);
        toast({ title: "Display name updated" });
      },
    },
  });
  const updateBucket = useUpdateParticularBucket({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetStatementDashboardQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getGetBucketsQueryKey(id) });
      },
    },
  });
  const createBucket = useCreateBucket({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetBucketsQueryKey(id) });
        setNewBucketDialog(false);
        setNewBucketName("");
        toast({ title: "Bucket created" });
      },
    },
  });

  if (isLoading) {
    return (
      <Layout statementId={id}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)}
          </div>
          <div className="flex gap-4 h-[600px]">
            <Skeleton className="w-64 shrink-0" />
            <Skeleton className="flex-1" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!dashboard) {
    return (
      <Layout statementId={id}>
        <div className="flex flex-col items-center justify-center h-64 gap-4">
          <AlertTriangle className="w-10 h-10 text-muted-foreground" />
          <p className="text-muted-foreground">Dashboard data not found.</p>
          <Link href="/"><Button variant="outline">Upload a Statement</Button></Link>
        </div>
      </Layout>
    );
  }

  const { kpi, debitCreditOverview: _dc, topDebitParticulars, topCreditParticulars, dailyTrend, bucketDistribution, groupedParticulars } = dashboard;

  const allBuckets = [
    ...BUILTIN_BUCKETS,
    ...(bucketsData?.filter((b) => !BUILTIN_BUCKETS.find((bb) => bb.id === b.id)) ?? []),
  ];

  const sidebarItems = (groupedParticulars ?? [])
    .filter((g) =>
      !sidebarSearch ||
      g.displayName.toLowerCase().includes(sidebarSearch.toLowerCase()) ||
      g.originalParticular.toLowerCase().includes(sidebarSearch.toLowerCase())
    )
    .sort((a, b) => {
      const mult = sortDir === "desc" ? -1 : 1;
      return (a[sortField] - b[sortField]) * mult;
    });

  const selectedGroup = selectedKey
    ? groupedParticulars?.find((g) => g.key === selectedKey) ?? null
    : null;

  function handleSaveName(key: string) {
    if (!editValue.trim()) return;
    updateName.mutate({ statementId: id, key, data: { displayName: editValue.trim() } });
  }
  function handleBucketChange(key: string, bucketId: string) {
    updateBucket.mutate({ statementId: id, key, data: { bucketId } });
  }
  function toggleSort(field: typeof sortField) {
    if (sortField === field) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else { setSortField(field); setSortDir("desc"); }
  }

  const overviewData = [
    { name: "Debit", value: kpi.totalDebit, fill: "#f43f5e" },
    { name: "Credit", value: kpi.totalCredit, fill: "#14b8a6" },
  ];

  return (
    <Layout statementId={id}>
      <div className="flex flex-col gap-4 h-full">
        {/* KPI Row */}
        <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2 shrink-0">
          <KpiCard title="Total TXNs" value={formatNumber(kpi.totalTransactions)} icon={BarChart2} />
          <KpiCard title="Total Debit" value={formatCurrency(kpi.totalDebit)} colorClass="text-rose-400" icon={TrendingDown} />
          <KpiCard title="Total Credit" value={formatCurrency(kpi.totalCredit)} colorClass="text-teal-400" icon={TrendingUp} />
          <KpiCard title="Net Flow" value={formatCurrency(kpi.netFlow)} colorClass={kpi.netFlow >= 0 ? "text-teal-400" : "text-rose-400"} icon={RefreshCw} />
          <KpiCard title="Opening Bal" value={formatCurrency(kpi.openingBalance)} icon={Wallet} />
          <KpiCard title="Closing Bal" value={formatCurrency(kpi.closingBalance)} icon={Wallet} />
          <KpiCard title="Entities" value={formatNumber(kpi.uniqueParticulars)} icon={Users} />
          <KpiCard title="My Account" value={formatCurrency(kpi.myAccountTotal)} icon={CreditCard} />
          <KpiCard title="Other Accs" value={formatCurrency(kpi.otherAccountsTotal)} icon={FileText} />
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-muted/30 rounded-sm p-0.5 border border-border">
            <button
              onClick={() => setViewMode("overview")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-sm transition-colors ${viewMode === "overview" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <LayoutDashboard className="w-3 h-3" /> Overview
            </button>
            <button
              onClick={() => setViewMode("particulars")}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-sm transition-colors ${viewMode === "particulars" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <List className="w-3 h-3" /> Particulars
            </button>
          </div>
          {viewMode === "particulars" && (
            <>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span>Sort:</span>
                {(["totalDebit","totalCredit","transactionCount"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => toggleSort(f)}
                    className={`px-2 py-1 rounded-sm transition-colors font-mono ${sortField === f ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {f === "totalDebit" ? "Debit" : f === "totalCredit" ? "Credit" : "Count"}
                    {sortField === f && (sortDir === "desc" ? " ↓" : " ↑")}
                  </button>
                ))}
              </div>
              <Button size="sm" variant="outline" className="h-7 text-xs ml-auto gap-1" onClick={() => setNewBucketDialog(true)}>
                <Plus className="w-3 h-3" /> New Bucket
              </Button>
              <Link href={`/statements/${id}/report`}>
                <Button size="sm" className="h-7 text-xs gap-1">
                  <FileText className="w-3 h-3" /> Full Report
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Main Content */}
        {viewMode === "overview" ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Debit vs Credit */}
            <Card className="rounded-sm border-border bg-card">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Debit vs Credit</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={overviewData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `₹${(v/1000).toFixed(0)}k`} />
                    <RechartsTooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontSize: 12 }} />
                    <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                      {overviewData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Bucket Pie */}
            <Card className="rounded-sm border-border bg-card">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Bucket Distribution</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 flex items-center justify-center">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={bucketDistribution.filter((b) => b.transactionCount > 0)} dataKey="transactionCount" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`} labelLine={false} fontSize={10}>
                      {bucketDistribution.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                    </Pie>
                    <RechartsTooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Daily Trend */}
            <Card className="rounded-sm border-border bg-card">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-wider">Daily Trend</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={dailyTrend} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <defs>
                      <linearGradient id="gD" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} /><stop offset="95%" stopColor="#f43f5e" stopOpacity={0} /></linearGradient>
                      <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#14b8a6" stopOpacity={0.3} /><stop offset="95%" stopColor="#14b8a6" stopOpacity={0} /></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(d) => d.slice(5)} />
                    <YAxis tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                    <RechartsTooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontSize: 11 }} />
                    <Area type="monotone" dataKey="debit" stroke="#f43f5e" strokeWidth={1.5} fill="url(#gD)" name="Debit" />
                    <Area type="monotone" dataKey="credit" stroke="#14b8a6" strokeWidth={1.5} fill="url(#gC)" name="Credit" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* All Debits */}
            <Card className="rounded-sm border-border bg-card lg:col-span-1 flex flex-col">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-wider tabular-nums">All Debits ({topDebitParticulars.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 flex-1 min-h-0">
                <ScrollArea className="h-[280px] w-full">
                  <div style={{ height: Math.max(280, topDebitParticulars.length * 32), minWidth: "100%" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={topDebitParticulars} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                        <YAxis type="category" dataKey="label" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} width={80} tickFormatter={(v: string) => v.length > 12 ? v.slice(0, 11) + "…" : v} />
                        <RechartsTooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontSize: 11 }} />
                        <Bar dataKey="debit" fill="#f43f5e" radius={[0, 3, 3, 0]} name="Debit" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* All Credits */}
            <Card className="rounded-sm border-border bg-card lg:col-span-2 flex flex-col">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-xs font-mono text-muted-foreground uppercase tracking-wider tabular-nums">All Credits ({topCreditParticulars.length})</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0 flex-1 min-h-0">
                <ScrollArea className="h-[280px] w-full">
                  <div style={{ height: Math.max(280, topCreditParticulars.length * 32), minWidth: "100%" }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={topCreditParticulars} layout="vertical" margin={{ top: 0, right: 30, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} />
                        <YAxis type="category" dataKey="label" tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} width={120} tickFormatter={(v: string) => v.length > 20 ? v.slice(0, 19) + "…" : v} />
                        <RechartsTooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 4, fontSize: 11 }} />
                        <Bar dataKey="credit" fill="#14b8a6" radius={[0, 3, 3, 0]} name="Credit" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        ) : (
          /* Particulars View: Sidebar + Detail Panel */
          <div className="flex gap-3 min-h-0 flex-1" style={{ height: "calc(100vh - 280px)" }}>
            {/* Sidebar */}
            <div className="w-72 shrink-0 flex flex-col border border-border rounded-sm bg-card overflow-hidden">
              {/* Sidebar search */}
              <div className="p-3 border-b border-border">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                  <Input
                    className="h-7 text-xs pl-6"
                    placeholder="Search particulars…"
                    value={sidebarSearch}
                    onChange={(e) => setSidebarSearch(e.target.value)}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground font-mono mt-2">{sidebarItems.length} particulars</p>
              </div>
              {/* Sidebar list */}
              <div className="overflow-y-auto flex-1">
                {sidebarItems.map((g) => {
                  const isSelected = selectedKey === g.key;
                  const isHighValue = g.bucket === "unassigned" && g.totalDebit > 1000;
                  return (
                    <button
                      key={g.key}
                      onClick={() => setSelectedKey(isSelected ? null : g.key)}
                      className={`w-full text-left px-3 py-2.5 border-b border-border/50 transition-colors group hover:bg-muted/30 ${isSelected ? "bg-primary/10 border-l-2 border-l-primary" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <span className={`text-xs font-medium truncate flex-1 ${isSelected ? "text-primary" : "text-foreground"}`}>
                          {g.displayName.length > 22 ? g.displayName.slice(0, 21) + "…" : g.displayName}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {isHighValue && <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />}
                          <ChevronRight className={`w-3 h-3 text-muted-foreground transition-transform ${isSelected ? "rotate-90 text-primary" : ""}`} />
                        </div>
                      </div>
                      {/* Debit / Credit amounts */}
                      <div className="flex items-center justify-between text-[10px] font-mono mb-1.5">
                        <span className="flex items-center gap-0.5 text-rose-400">
                          <ArrowDownLeft className="w-2.5 h-2.5" />
                          {g.totalDebit > 0 ? formatCurrency(g.totalDebit) : "—"}
                        </span>
                        <span className="flex items-center gap-0.5 text-teal-400">
                          <ArrowUpRight className="w-2.5 h-2.5" />
                          {g.totalCredit > 0 ? formatCurrency(g.totalCredit) : "—"}
                        </span>
                      </div>
                      <DebitCreditBar debit={g.totalDebit} credit={g.totalCredit} />
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[9px] text-muted-foreground font-mono">{g.transactionCount} txn{g.transactionCount !== 1 ? "s" : ""}</span>
                        <Badge variant="outline" className="text-[8px] py-0 px-1 font-mono">{g.bucket}</Badge>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detail Panel */}
            <div className="flex-1 min-w-0 flex flex-col border border-border rounded-sm bg-card overflow-hidden">
              {selectedGroup ? (
                <ParticularDetail
                  group={selectedGroup}
                  allBuckets={allBuckets}
                  statementId={id}
                  monthFilter={monthFilter}
                  onMonthFilterChange={setMonthFilter}
                  groupRepeats={groupRepeats}
                  onGroupRepeatsChange={setGroupRepeats}
                  editingKey={editingKey}
                  editValue={editValue}
                  onStartEdit={(key, currentName) => { setEditingKey(key); setEditValue(currentName); }}
                  onSaveName={handleSaveName}
                  onCancelEdit={() => setEditingKey(null)}
                  onEditValueChange={setEditValue}
                  onBucketChange={handleBucketChange}
                />
              ) : (
                <AllParticularsTable
                  groupedParticulars={sidebarItems}
                  allBuckets={allBuckets}
                  editingKey={editingKey}
                  editValue={editValue}
                  onSelectParticular={setSelectedKey}
                  onStartEdit={(key, currentName) => { setEditingKey(key); setEditValue(currentName); }}
                  onSaveName={handleSaveName}
                  onCancelEdit={() => setEditingKey(null)}
                  onEditValueChange={setEditValue}
                  onBucketChange={handleBucketChange}
                  sortField={sortField}
                  sortDir={sortDir}
                  onToggleSort={toggleSort}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* New Bucket Dialog */}
      <Dialog open={newBucketDialog} onOpenChange={setNewBucketDialog}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle className="text-sm font-mono uppercase tracking-wider">Create New Bucket</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Bucket name (e.g. Rent, Subscriptions)"
            value={newBucketName}
            onChange={(e) => setNewBucketName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newBucketName.trim()) {
                createBucket.mutate({ statementId: id, data: { name: newBucketName.trim() } });
              }
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewBucketDialog(false)}>Cancel</Button>
            <Button disabled={!newBucketName.trim() || createBucket.isPending} onClick={() => createBucket.mutate({ statementId: id, data: { name: newBucketName.trim() } })}>
              Create Bucket
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

// ─── Detail view for a single particular ────────────────────────────────────

function ParticularDetail({
  group,
  allBuckets,
  statementId: _sid,
  monthFilter,
  onMonthFilterChange,
  groupRepeats,
  onGroupRepeatsChange,
  editingKey,
  editValue,
  onStartEdit,
  onSaveName,
  onCancelEdit,
  onEditValueChange,
  onBucketChange,
}: {
  group: GroupedParticular;
  allBuckets: { id: string; name: string }[];
  statementId: string;
  monthFilter: string | "all";
  onMonthFilterChange: (m: string | "all") => void;
  groupRepeats: boolean;
  onGroupRepeatsChange: (v: boolean) => void;
  editingKey: string | null;
  editValue: string;
  onStartEdit: (key: string, name: string) => void;
  onSaveName: (key: string) => void;
  onCancelEdit: () => void;
  onEditValueChange: (v: string) => void;
  onBucketChange: (key: string, bucketId: string) => void;
}) {
  const isEditing = editingKey === group.key;
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // derive months present in transactions (YYYY-MM)
  const months = Array.from(new Set((group.transactions ?? []).map(t => (t.date ? t.date.slice(0,7) : "unknown"))))
    .filter(m => m !== "unknown")
    .sort((a,b) => b.localeCompare(a));

  function toggleExpanded(k: string) {
    setExpandedGroups(prev => ({ ...prev, [k]: !prev[k] }));
  }

  // normalize particulars for grouping key
  function normalize(s: string) {
    return s.replace(/[^a-z0-9]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }

  // Prepare rows with optional grouping of repeated transactions (count >=3)
  const filteredTxns = (group.transactions ?? []).filter(t => {
    if (monthFilter && monthFilter !== "all") {
      return t.date && t.date.slice(0,7) === monthFilter;
    }
    return true;
  });

  type GroupRow = { type: "group"; key: string; count: number; totalDebit: number; totalCredit: number; txns: typeof filteredTxns };
  type TxnRow = { type: "txn"; txn: (typeof filteredTxns)[number] };

  const rows: Array<GroupRow | TxnRow> = [];
  if (groupRepeats) {
    const map = new Map<string, typeof filteredTxns>();
    for (const t of filteredTxns) {
      const k = `${t.debit}_${t.credit}_${normalize(t.particulars || "")}`;
      const arr = map.get(k) ?? [];
      arr.push(t);
      map.set(k, arr);
    }
    // build rows: groups with count>=3 as group rows, others as individual txns
    for (const arr of map.values()) {
      if (arr.length >= 3) {
        const totalDebit = arr.reduce((s,v) => s + (v.debit ?? 0), 0);
        const totalCredit = arr.reduce((s,v) => s + (v.credit ?? 0), 0);
        const key = `${arr[0].id ?? arr[0].refNo ?? Math.random()}` + `_${arr.length}`;
        rows.push({ type: "group", key, count: arr.length, totalDebit, totalCredit, txns: arr });
      } else {
        for (const t of arr) rows.push({ type: "txn", txn: t });
      }
    }
  } else {
    for (const t of filteredTxns) rows.push({ type: "txn", txn: t });
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border bg-muted/10">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            {isEditing ? (
              <div className="flex items-center gap-2">
                <Input value={editValue} onChange={(e) => onEditValueChange(e.target.value)} className="h-7 text-sm w-48"
                  onKeyDown={(e) => { if (e.key === "Enter") onSaveName(group.key); if (e.key === "Escape") onCancelEdit(); }} autoFocus />
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onSaveName(group.key)}><Check className="w-3 h-3 text-teal-400" /></Button>
                <Button size="icon" variant="ghost" className="h-6 w-6" onClick={onCancelEdit}><X className="w-3 h-3" /></Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-foreground truncate">{group.displayName}</h2>
                <Button size="icon" variant="ghost" className="h-5 w-5 shrink-0" onClick={() => onStartEdit(group.key, group.displayName)}>
                  <Pencil className="w-3 h-3" />
                </Button>
              </div>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <p className="text-[10px] text-muted-foreground font-mono truncate max-w-lg mt-0.5 cursor-default">
                  {group.originalParticular}
                </p>
              </TooltipTrigger>
              <TooltipContent className="text-xs max-w-xs break-all">{group.originalParticular}</TooltipContent>
            </Tooltip>
          </div>
          <div className="flex items-center gap-2">
            <Select value={group.bucket} onValueChange={(v) => onBucketChange(group.key, v)}>
              <SelectTrigger className="h-7 text-xs w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {allBuckets.map((b) => <SelectItem key={b.id} value={b.id} className="text-xs">{b.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3">
          <div className="text-[11px] text-muted-foreground font-mono">Filter month:</div>
          <select value={monthFilter} onChange={(e) => onMonthFilterChange(e.target.value as string)} className="text-xs bg-transparent border border-border rounded px-2 py-1">
            <option value="all">All</option>
            {months.map(m => <option key={m} value={m}>{m}</option>)}
          </select>
          <div className="ml-4 text-[11px] text-muted-foreground font-mono">Group repeats:</div>
          <Button size="sm" variant={groupRepeats ? "default" : "outline"} className="h-7 text-xs" onClick={() => onGroupRepeatsChange(!groupRepeats)}>
            {groupRepeats ? "On" : "Off"}
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <div className="bg-rose-950/30 border border-rose-900/40 rounded-sm p-3">
            <div className="flex items-center gap-1 text-[10px] font-mono text-rose-400 uppercase tracking-wider mb-1">
              <ArrowDownLeft className="w-3 h-3" /> Total Debit
            </div>
            <div className="text-lg font-bold font-mono text-rose-400">{formatCurrency(group.totalDebit)}</div>
          </div>
          <div className="bg-teal-950/30 border border-teal-900/40 rounded-sm p-3">
            <div className="flex items-center gap-1 text-[10px] font-mono text-teal-400 uppercase tracking-wider mb-1">
              <ArrowUpRight className="w-3 h-3" /> Total Credit
            </div>
            <div className="text-lg font-bold font-mono text-teal-400">{formatCurrency(group.totalCredit)}</div>
          </div>
          <div className={`${group.netAmount >= 0 ? "bg-teal-950/20 border-teal-900/30" : "bg-rose-950/20 border-rose-900/30"} border rounded-sm p-3`}>
            <div className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              <Minus className="w-3 h-3" /> Net Amount
            </div>
            <div className={`text-lg font-bold font-mono ${group.netAmount >= 0 ? "text-teal-400" : "text-rose-400"}`}>{formatCurrency(group.netAmount)}</div>
          </div>
          <div className="bg-muted/20 border border-border rounded-sm p-3">
            <div className="flex items-center gap-1 text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-1">
              <BarChart2 className="w-3 h-3" /> Transactions
            </div>
            <div className="text-lg font-bold font-mono text-foreground">{group.transactionCount}</div>
            <div className="text-[10px] text-muted-foreground font-mono mt-0.5">{group.firstDate} → {group.lastDate}</div>
          </div>
        </div>
      </div>

      {/* Transaction Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-border bg-muted/60 backdrop-blur-sm">
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Date</th>
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Particular</th>
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Ref No</th>
              <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">
                <span className="flex items-center justify-end gap-1 text-rose-400"><ArrowDownLeft className="w-3 h-3" /> Debit</span>
              </th>
              <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">
                <span className="flex items-center justify-end gap-1 text-teal-400"><ArrowUpRight className="w-3 h-3" /> Credit</span>
              </th>
              <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => {
              if (r.type === "group") {
                const expanded = !!expandedGroups[r.key];
                return (
                  <>
                    <tr key={r.key} className={`border-b border-border/60 transition-colors bg-muted/5`}> 
                      <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">—</td>
                      <td className="p-3">
                        <div className="flex items-center justify-between">
                          <div className="min-w-0">
                            <div className="font-medium">{r.txns[0].particulars} <span className="text-[11px] text-muted-foreground font-mono">(repeated)</span></div>
                            <div className="text-[11px] text-muted-foreground font-mono">{r.count} similar transactions</div>
                          </div>
                          <div className="text-right font-mono">
                            <div className="text-rose-400">{r.totalDebit > 0 ? formatCurrency(r.totalDebit) : "—"}</div>
                            <div className="text-teal-400">{r.totalCredit > 0 ? formatCurrency(r.totalCredit) : "—"}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3 text-muted-foreground text-[10px]">—</td>
                      <td className="p-3 text-right font-mono">{r.totalDebit > 0 ? <span className="inline-flex items-center gap-1 bg-rose-950/40 text-rose-300 px-2 py-0.5 rounded font-semibold"><ArrowDownLeft className="w-3 h-3" />{formatCurrency(r.totalDebit)}</span> : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="p-3 text-right font-mono">{r.totalCredit > 0 ? <span className="inline-flex items-center gap-1 bg-teal-950/40 text-teal-300 px-2 py-0.5 rounded font-semibold"><ArrowUpRight className="w-3 h-3" />{formatCurrency(r.totalCredit)}</span> : <span className="text-muted-foreground/40">—</span>}</td>
                      <td className="p-3 text-right font-mono text-muted-foreground">
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => toggleExpanded(r.key)}>
                          {expanded ? "Collapse" : "Expand"}
                        </Button>
                      </td>
                    </tr>
                    {expanded && r.txns.map((txn, j) => (
                      <tr key={`${r.key}-txn-${txn.id ?? j}`} className={`border-b border-border/60 transition-colors hover:bg-muted/20 ${txn.debit > 0 ? "hover:bg-rose-950/10" : "hover:bg-teal-950/10"}`}>
                        <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">{txn.date || "—"}</td>
                        <td className="p-3 max-w-[220px] pl-8">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="truncate block text-foreground cursor-default">
                                {txn.particulars.length > 35 ? txn.particulars.slice(0, 34) + "…" : txn.particulars}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent className="text-xs max-w-xs break-all">{txn.particulars}</TooltipContent>
                          </Tooltip>
                        </td>
                        <td className="p-3 font-mono text-muted-foreground text-[10px]">{txn.refNo ?? "—"}</td>
                        <td className="p-3 text-right font-mono">
                          {txn.debit > 0 ? (
                            <span className="inline-flex items-center gap-1 bg-rose-950/40 text-rose-300 px-2 py-0.5 rounded font-semibold">
                              <ArrowDownLeft className="w-3 h-3" />{formatCurrency(txn.debit)}
                            </span>
                          ) : <span className="text-muted-foreground/40">—</span>}
                        </td>
                        <td className="p-3 text-right font-mono">
                          {txn.credit > 0 ? (
                            <span className="inline-flex items-center gap-1 bg-teal-950/40 text-teal-300 px-2 py-0.5 rounded font-semibold">
                              <ArrowUpRight className="w-3 h-3" />{formatCurrency(txn.credit)}
                            </span>
                          ) : <span className="text-muted-foreground/40">—</span>}
                        </td>
                        <td className="p-3 text-right font-mono text-muted-foreground">{txn.balance > 0 ? formatCurrency(txn.balance) : "—"}</td>
                      </tr>
                    ))}
                  </>
                );
              }
              // single txn row
              const txn = (r as TxnRow).txn;
              return (
                <tr key={txn.id ?? idx} className={`border-b border-border/60 transition-colors hover:bg-muted/20 ${txn.debit > 0 ? "hover:bg-rose-950/10" : "hover:bg-teal-950/10"}`}>
                  <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">{txn.date || "—"}</td>
                  <td className="p-3 max-w-[220px]">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="truncate block text-foreground cursor-default">
                          {txn.particulars.length > 35 ? txn.particulars.slice(0, 34) + "…" : txn.particulars}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs max-w-xs break-all">{txn.particulars}</TooltipContent>
                    </Tooltip>
                  </td>
                  <td className="p-3 font-mono text-muted-foreground text-[10px]">{txn.refNo ?? "—"}</td>
                  <td className="p-3 text-right font-mono">
                    {txn.debit > 0 ? (
                      <span className="inline-flex items-center gap-1 bg-rose-950/40 text-rose-300 px-2 py-0.5 rounded font-semibold">
                        <ArrowDownLeft className="w-3 h-3" />{formatCurrency(txn.debit)}
                      </span>
                    ) : <span className="text-muted-foreground/40">—</span>}
                  </td>
                  <td className="p-3 text-right font-mono">
                    {txn.credit > 0 ? (
                      <span className="inline-flex items-center gap-1 bg-teal-950/40 text-teal-300 px-2 py-0.5 rounded font-semibold">
                        <ArrowUpRight className="w-3 h-3" />{formatCurrency(txn.credit)}
                      </span>
                    ) : <span className="text-muted-foreground/40">—</span>}
                  </td>
                  <td className="p-3 text-right font-mono text-muted-foreground">{txn.balance > 0 ? formatCurrency(txn.balance) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── All particulars summary table ──────────────────────────────────────────

function AllParticularsTable({
  groupedParticulars,
  allBuckets,
  editingKey,
  editValue,
  onSelectParticular,
  onStartEdit,
  onSaveName,
  onCancelEdit,
  onEditValueChange,
  onBucketChange,
  sortField,
  sortDir,
  onToggleSort,
}: {
  groupedParticulars: GroupedParticular[];
  allBuckets: { id: string; name: string }[];
  editingKey: string | null;
  editValue: string;
  onSelectParticular: (key: string) => void;
  onStartEdit: (key: string, name: string) => void;
  onSaveName: (key: string) => void;
  onCancelEdit: () => void;
  onEditValueChange: (v: string) => void;
  onBucketChange: (key: string, bucketId: string) => void;
  sortField: string;
  sortDir: "asc" | "desc";
  onToggleSort: (f: "totalDebit" | "totalCredit" | "transactionCount") => void;
}) {
  const SortHeader = ({ field, label }: { field: "totalDebit" | "totalCredit" | "transactionCount"; label: string }) => (
    <th
      className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider cursor-pointer hover:text-foreground select-none"
      onClick={() => onToggleSort(field)}
    >
      {label} {sortField === field && (sortDir === "desc" ? "↓" : "↑")}
    </th>
  );

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-border bg-muted/10 flex items-center gap-2">
        <span className="text-xs font-mono text-muted-foreground">Select a particular from the sidebar to see its individual transactions, or view the summary table below.</span>
      </div>
      <div className="flex-1 overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-border bg-muted/60 backdrop-blur-sm">
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Particular</th>
              <SortHeader field="totalDebit" label="Debit" />
              <SortHeader field="totalCredit" label="Credit" />
              <th className="p-3 text-right font-mono text-muted-foreground uppercase tracking-wider">Net</th>
              <SortHeader field="transactionCount" label="Count" />
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Date Range</th>
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Bucket</th>
              <th className="p-3 text-left font-mono text-muted-foreground uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody>
            {groupedParticulars.map((g) => {
              const isHighValue = g.bucket === "unassigned" && g.totalDebit > 1000;
              const isEditing = editingKey === g.key;
              return (
                <tr key={g.key} className={`border-b border-border/60 transition-colors ${isHighValue ? "bg-rose-950/10" : "hover:bg-muted/20"}`}>
                  <td className="p-3 max-w-[200px]">
                    {isEditing ? (
                      <div className="flex items-center gap-1">
                        <Input value={editValue} onChange={(e) => onEditValueChange(e.target.value)} className="h-6 text-xs w-32"
                          onKeyDown={(e) => { if (e.key === "Enter") onSaveName(g.key); if (e.key === "Escape") onCancelEdit(); }} autoFocus />
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => onSaveName(g.key)}><Check className="w-3 h-3 text-teal-400" /></Button>
                        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={onCancelEdit}><X className="w-3 h-3" /></Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        {isHighValue && <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />}
                        <button onClick={() => onSelectParticular(g.key)} className="text-left hover:text-primary transition-colors font-medium truncate max-w-[160px]">
                          {g.displayName}
                        </button>
                      </div>
                    )}
                  </td>
                  {/* Debit — visually separated with rose badge */}
                  <td className="p-3 text-right">
                    {g.totalDebit > 0 ? (
                      <span className="inline-flex items-center gap-0.5 bg-rose-950/40 text-rose-300 font-mono font-semibold px-2 py-0.5 rounded text-[11px]">
                        <ArrowDownLeft className="w-2.5 h-2.5" />{formatCurrency(g.totalDebit)}
                      </span>
                    ) : <span className="text-muted-foreground/40 font-mono">—</span>}
                  </td>
                  {/* Credit — visually separated with teal badge */}
                  <td className="p-3 text-right">
                    {g.totalCredit > 0 ? (
                      <span className="inline-flex items-center gap-0.5 bg-teal-950/40 text-teal-300 font-mono font-semibold px-2 py-0.5 rounded text-[11px]">
                        <ArrowUpRight className="w-2.5 h-2.5" />{formatCurrency(g.totalCredit)}
                      </span>
                    ) : <span className="text-muted-foreground/40 font-mono">—</span>}
                  </td>
                  <td className={`p-3 text-right font-mono text-[11px] font-semibold ${g.netAmount >= 0 ? "text-teal-400" : "text-rose-400"}`}>
                    {formatCurrency(g.netAmount)}
                  </td>
                  <td className="p-3 text-right font-mono text-muted-foreground">{g.transactionCount}</td>
                  <td className="p-3 text-muted-foreground font-mono text-[10px] whitespace-nowrap">
                    {g.firstDate !== g.lastDate ? `${g.firstDate} → ${g.lastDate}` : g.firstDate}
                  </td>
                  <td className="p-3">
                    <Select value={g.bucket} onValueChange={(v) => onBucketChange(g.key, v)}>
                      <SelectTrigger className="h-6 text-[10px] w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {allBuckets.map((b) => <SelectItem key={b.id} value={b.id} className="text-xs">{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onStartEdit(g.key, g.displayName)}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => onSelectParticular(g.key)}>
                        <ChevronRight className="w-3 h-3" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
