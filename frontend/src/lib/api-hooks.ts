import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";

export const useListStatements = () => useQuery({
  queryKey: ['statements'],
  queryFn: api.getStatements
});

export const useGetStatement = (id: string) => useQuery({
  queryKey: ['statements', id],
  queryFn: () => api.getStatement(id),
  enabled: !!id
});

export const useGetStatementDashboard = (id: string) => useQuery({
  queryKey: ['dashboard', id],
  queryFn: () => api.getDashboard(id),
  enabled: !!id
});

export const useGetBuckets = (id: string) => useQuery({
  queryKey: ['buckets', id],
  queryFn: () => api.getBuckets(id),
  enabled: !!id
});

export const useUpdateParticularDisplayName = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ statementId, key, data }: { statementId: string, key: string, data: { displayName: string } }) => 
      api.updateDisplayName(statementId, key, data.displayName),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', variables.statementId] });
    }
  });
};

export const useUpdateParticularBucket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ statementId, key, data }: { statementId: string, key: string, data: { bucketId: string } }) => 
      api.updateBucket(statementId, key, data.bucketId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard', variables.statementId] });
      queryClient.invalidateQueries({ queryKey: ['buckets', variables.statementId] });
    }
  });
};

export const useCreateBucket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ statementId, data }: { statementId: string, data: { name: string } }) => 
      api.createBucket(statementId, data.name),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['buckets', variables.statementId] });
    }
  });
};

export const useUploadStatement = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => api.uploadStatement(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['statements'] });
    }
  });
};

export const useGetStatementReport = (id: string) => useQuery({
  queryKey: ['report', id],
  queryFn: () => api.getReport(id),
  enabled: !!id
});

// Mock Query Key functions to avoid errors in components that use them
export const getGetStatementDashboardQueryKey = (id: string) => ['dashboard', id];
export const getGetBucketsQueryKey = (id: string) => ['buckets', id];
export const getGetStatementReportQueryKey = (id: string) => ['report', id];
export const getListStatementsQueryKey = () => ['statements'];
export const getGetStatementQueryKey = (id: string) => ['statements', id];
