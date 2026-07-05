import { useState, useEffect, useCallback } from "react";
import { AccessLog, Pagination } from "@/types";
import { doorService } from "@/services/doorService";
import { notify } from "@/utils/notification";

interface LogFilters {
  source?: string;
  status?: string;
}

interface UseLogsReturn {
  logs: AccessLog[];
  pagination: Pagination | null;
  isLoading: boolean;
  filters: LogFilters;
  currentPage: number;
  setFilters: (filters: LogFilters) => void;
  setCurrentPage: (page: number) => void;
  refetch: () => void;
}

export const useLogs = (): UseLogsReturn => {
  const [logs, setLogs] = useState<AccessLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState<LogFilters>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const refetch = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useEffect(() => {
    setIsLoading(true);
    doorService
      .getLogs({ page: currentPage, limit: 10, ...filters })
      .then((result) => {
        setLogs(result.logs);
        setPagination(result.pagination);
      })
      .catch(() => notify.error("Failed to fetch access logs"))
      .finally(() => setIsLoading(false));
  }, [currentPage, filters, refreshKey]);

  const handleSetFilters = useCallback((newFilters: LogFilters) => {
    setFilters(newFilters);
    setCurrentPage(1);
  }, []);

  return {
    logs,
    pagination,
    isLoading,
    filters,
    currentPage,
    setFilters: handleSetFilters,
    setCurrentPage,
    refetch,
  };
};
