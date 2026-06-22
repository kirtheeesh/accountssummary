import { useState, useRef } from "react";
import { useLocation, Link } from "wouter";
import { UploadCloud, FileSpreadsheet, ArrowRight, Loader2, AlertCircle } from "lucide-react";
import { useListStatements, getListStatementsQueryKey, useUploadStatement } from "@/lib/api-hooks";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uploadMutation = useUploadStatement();

  const { data: statements } = useListStatements();

  // Normalize statements to an array for safe rendering. The API client should
  // return an array, but in case the server returns an object or unexpected
  // shape, avoid calling .map on a non-array and surface helpful debug info.
  const statementList = Array.isArray(statements)
    ? statements
    : Array.isArray((statements as any)?.data)
    ? (statements as any).data
    : [];
  if (statements && !Array.isArray(statements)) {
    // keep a console trace so the runtime overlay shows the unexpected payload
    // and the developer can inspect it in the browser console.
    // eslint-disable-next-line no-console
    console.warn("Unexpected statements response shape:", statements);
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileSelection(e.target.files[0]);
    }
  };

  const handleFileSelection = (file: File) => {
    if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      setSelectedFile(file);
    } else {
      toast({ title: "Invalid file type", description: "Please upload an Excel (.xlsx or .xls) file.", variant: "destructive" });
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setUploadError(null);
    uploadMutation.mutate(selectedFile, {
      onSuccess: (json) => {
        toast({ title: "Upload successful", description: `${json.rowCount} transactions loaded.` });
        setLocation(`/statements/${json.id}/dashboard`);
      },
      onError: (error: any) => {
        setUploadError(error.message || "Could not process statement.");
      }
    });
  };

  return (
    <Layout>
      <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full space-y-12 py-12">
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">Statement Intelligence</h1>
          <p className="text-muted-foreground text-lg">Upload raw bank statements to generate structured financial insights.</p>
        </div>

        <Card className="w-full">
          <CardContent className="p-8">
            <div 
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors cursor-pointer ${
                dragActive ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              }`}
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => !selectedFile && fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".xlsx,.xls" 
                onChange={handleFileChange}
              />
              
              {!selectedFile ? (
                <div className="space-y-4">
                  <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto">
                    <UploadCloud className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-lg font-medium">Drag & drop your statement here</p>
                    <p className="text-sm text-muted-foreground mt-1">or click to browse files (.xlsx, .xls)</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="w-16 h-16 bg-primary/20 text-primary rounded-full flex items-center justify-center mx-auto">
                    <FileSpreadsheet className="w-8 h-8" />
                  </div>
                  <div>
                    <p className="text-lg font-medium">{selectedFile.name}</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  {uploadError && (
                    <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/30 rounded-md p-3 text-left">
                      <AlertCircle className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                      <p className="text-sm text-destructive">{uploadError}</p>
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-4">
                    <Button variant="outline" onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setUploadError(null); }}>
                      Cancel
                    </Button>
                    <Button 
                      onClick={(e) => { e.stopPropagation(); void handleUpload(); }}
                      disabled={uploadMutation.isPending}
                    >
                      {uploadMutation.isPending ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
                      ) : (
                        <><UploadCloud className="w-4 h-4 mr-2" /> Analyze Statement</>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {statementList && statementList.length > 0 && (
          <div className="w-full space-y-4">
            <h2 className="text-xl font-semibold border-b border-border pb-2">Recent Statements</h2>
            <div className="grid gap-3">
              {statementList.map(stmt => (
                <Link key={stmt.id} href={`/statements/${stmt.id}/dashboard`}>
                  <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
                    <CardContent className="p-4 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <FileSpreadsheet className="w-8 h-8 text-primary" />
                        <div>
                          <p className="font-medium">{stmt.fileName}</p>
                          <div className="flex gap-4 text-xs text-muted-foreground mt-1">
                            <span>Uploaded {formatDate(stmt.uploadedAt)}</span>
                            <span>{stmt.rowCount} rows</span>
                            {stmt.dateRange && (
                              <span>{formatDate(stmt.dateRange.from)} - {formatDate(stmt.dateRange.to)}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-5 h-5 text-muted-foreground" />
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
