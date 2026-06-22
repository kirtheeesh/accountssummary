export interface NormalizedTransaction {
  id: string;
  date: string;
  particulars: string;
  normalizedParticular: string;
  refNo: string | null;
  transactionType: string | null;
  debit: number;
  credit: number;
  balance: number;
}

export interface GroupedParticular {
  key: string;
  originalParticular: string;
  displayName: string;
  suggestedName: string | null;
  totalDebit: number;
  totalCredit: number;
  netAmount: number;
  transactionCount: number;
  firstDate: string;
  lastDate: string;
  latestBalance: number;
  bucket: string;
  transactions: NormalizedTransaction[];
}

export interface Bucket {
  id: string;
  name: string;
  totalDebit: number;
  totalCredit: number;
  netAmount: number;
  groupCount: number;
  transactionCount: number;
}

export interface KpiCards {
  totalTransactions: number;
  totalDebit: number;
  totalCredit: number;
  netFlow: number;
  openingBalance: number;
  closingBalance: number;
  uniqueParticulars: number;
  myAccountTotal: number;
  otherAccountsTotal: number;
}

export interface ChartDataPoint {
  label: string;
  debit: number;
  credit: number;
}

export interface DailyTrendPoint {
  date: string;
  debit: number;
  credit: number;
  net: number;
}

export interface Insight {
  type: string;
  title: string;
  description: string;
  value: string | null;
}

export interface StatementMeta {
  id: string;
  fileName: string;
  uploadedAt: string;
  rowCount: number;
  dateRange: { from: string; to: string };
}

export interface Statement {
  meta: StatementMeta;
  transactions: NormalizedTransaction[];
}

export interface Dashboard {
  kpi: KpiCards;
  debitCreditOverview: ChartDataPoint[];
  topDebitParticulars: ChartDataPoint[];
  topCreditParticulars: ChartDataPoint[];
  dailyTrend: DailyTrendPoint[];
  bucketDistribution: Bucket[];
  groupedParticulars: GroupedParticular[];
}

export interface Report {
  statementId: string;
  kpi: KpiCards;
  groupedParticulars: GroupedParticular[];
  buckets: Bucket[];
  insights: Insight[];
  topDebit: GroupedParticular[];
  topCredit: GroupedParticular[];
  dailyTrend: DailyTrendPoint[];
}
