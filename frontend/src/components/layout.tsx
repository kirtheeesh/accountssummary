import { Link, useLocation } from "wouter";
import { useGetStatement, useGetStatementDashboard, getGetStatementDashboardQueryKey, getGetStatementQueryKey } from "@/lib/api-hooks";
import { useState, useRef, useEffect } from "react";
import { Search, X, ChevronRight, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format";

export function Layout({ children, statementId }: { children: React.ReactNode, statementId?: string }) {
  const [location] = useLocation();

  const { data: statement } = useGetStatement(statementId || "", {
    query: {
      enabled: !!statementId,
      queryKey: getGetStatementQueryKey(statementId || "")
    }
  });

  const { data: dashboard } = useGetStatementDashboard(statementId || "", {
    query: { enabled: !!statementId, queryKey: getGetStatementDashboardQueryKey(statementId || "") },
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const results = searchQuery.length >= 2 
    ? (dashboard?.groupedParticulars || [])
        .filter(g => g.displayName.toLowerCase().includes(searchQuery.toLowerCase()) || g.originalParticular.toLowerCase().includes(searchQuery.toLowerCase()))
        .slice(0, 8)
    : [];

  return (
    <div className="min-h-[100dvh] flex flex-col bg-background">
      <header className="h-14 border-b border-border flex items-center px-6 shrink-0 bg-card">
        <div className="font-bold text-foreground tracking-tight mr-8 flex items-center gap-2">
          <div className="w-4 h-4 bg-primary rounded-sm" />
          <span>Statement Summary</span>
        </div>
        
        {statementId && (
          <nav className="flex items-center gap-6 flex-1 text-sm font-medium">
            <Link 
              href={`/statements/${statementId}/dashboard`}
              className={`transition-colors hover:text-primary ${location.endsWith('/dashboard') ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Dashboard
            </Link>
            <Link 
              href={`/statements/${statementId}/report`}
              className={`transition-colors hover:text-primary ${location.endsWith('/report') ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Report
            </Link>
          </nav>
        )}

        {statementId && (
          <div className="flex-1 max-w-sm mx-8 relative" ref={searchRef}>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                className="h-9 pl-8 bg-muted/50 border-none focus-visible:ring-1 focus-visible:ring-primary" 
                placeholder="Search recipient / particular…" 
                value={searchQuery}
                onFocus={() => setShowResults(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {showResults && results.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-md shadow-xl z-50 overflow-hidden">
                <div className="p-2 border-b border-border bg-muted/20 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                  Quick Search Results
                </div>
                {results.map(g => (
                  <Link 
                    key={g.key} 
                    href={`/statements/${statementId}/particular/${encodeURIComponent(g.key)}`}
                    onClick={() => { setShowResults(false); setSearchQuery(""); }}
                    className="flex flex-col p-3 hover:bg-muted/50 transition-colors border-b border-border/40 last:border-0"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-semibold truncate flex-1">{g.displayName}</span>
                      <ChevronRight className="w-3 h-3 text-muted-foreground" />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <div className="flex items-center gap-2">
                        <span className="text-rose-400 flex items-center gap-0.5"><ArrowDownLeft className="w-2.5 h-2.5" />{formatCurrency(g.totalDebit)}</span>
                        <span className="text-teal-400 flex items-center gap-0.5"><ArrowUpRight className="w-2.5 h-2.5" />{formatCurrency(g.totalCredit)}</span>
                      </div>
                      <span className="text-muted-foreground">{g.transactionCount} txns</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center gap-4 text-sm ml-auto shrink-0">
          {statement?.meta?.fileName && (
            <span className="text-muted-foreground px-3 py-1 bg-muted rounded-md font-mono text-xs">
              {statement.meta.fileName}
            </span>
          )}
          <Link href="/" className="text-muted-foreground hover:text-foreground transition-colors">
            Upload New
          </Link>
        </div>
      </header>
      <main className="flex-1 p-6 flex flex-col max-w-[1600px] w-full mx-auto">
        {children}
      </main>
    </div>
  );
}
