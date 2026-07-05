import {
  RefreshCw,
  Monitor,
  Cpu,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Filter,
} from "lucide-react";
import { AccessLog, Pagination } from "@/types";
import { formatDateTime } from "@/utils/format";

interface AccessLogsTableProps {
  logs: AccessLog[];
  pagination: Pagination | null;
  isLoading: boolean;
  currentPage: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onFilterSource: (source: string) => void;
  onFilterStatus: (status: string) => void;
  activeSourceFilter?: string;
  activeStatusFilter?: string;
}

export const AccessLogsTable = ({
  logs,
  pagination,
  isLoading,
  currentPage,
  onPageChange,
  onRefresh,
  onFilterSource,
  onFilterStatus,
  activeSourceFilter,
  activeStatusFilter,
}: AccessLogsTableProps) => {
  return (
    <div className="logs-card">
      <div className="logs-card__header">
        <div className="logs-card__title-row">
          <h2 className="logs-card__title">Access Logs</h2>
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="logs-card__refresh"
            aria-label="Refresh logs"
          >
            <RefreshCw size={15} className={isLoading ? "spin" : ""} />
          </button>
        </div>

        <div className="logs-card__filters">
          <Filter size={13} />
          <div className="logs-card__filter-group">
            {["", "webapp", "hardware"].map((val) => (
              <button
                key={val}
                onClick={() => onFilterSource(val)}
                className={`filter-chip ${activeSourceFilter === val ? "filter-chip--active" : ""}`}
              >
                {val === "" ? "All sources" : val}
              </button>
            ))}
          </div>
          <div className="logs-card__filter-group">
            {["", "success", "failed"].map((val) => (
              <button
                key={val}
                onClick={() => onFilterStatus(val)}
                className={`filter-chip ${activeStatusFilter === val ? "filter-chip--active" : ""}`}
              >
                {val === "" ? "All" : val}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="logs-table-wrap">
        {isLoading ? (
          <div className="logs-table__loading">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="logs-table__skeleton-row" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="logs-table__empty">
            <XCircle size={32} strokeWidth={1} />
            <p>No access logs found</p>
          </div>
        ) : (
          <table className="logs-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Source</th>
                <th>Triggered by</th>
                <th>IP Address</th>
                <th>Note</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log._id}>
                  <td>
                    <span className={`status-badge status-badge--${log.status}`}>
                      {log.status === "success" ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <XCircle size={12} />
                      )}
                      {log.status}
                    </span>
                  </td>
                  <td>
                    <span className="source-badge">
                      {log.source === "webapp" ? <Monitor size={12} /> : <Cpu size={12} />}
                      {log.source}
                    </span>
                  </td>
                  <td className="logs-table__user">
                    {log.triggeredBy ? (
                      <span title={log.triggeredBy.email}>{log.triggeredBy.name}</span>
                    ) : (
                      <span className="logs-table__muted">—</span>
                    )}
                  </td>
                  <td className="logs-table__mono">{log.ipAddress || "—"}</td>
                  <td className="logs-table__muted">{log.note || "—"}</td>
                  <td className="logs-table__mono logs-table__time">
                    {formatDateTime(log.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="logs-card__pagination">
          <span className="pagination__info">
            {(currentPage - 1) * 10 + 1}–{Math.min(currentPage * 10, pagination.total)} of{" "}
            {pagination.total}
          </span>
          <div className="pagination__controls">
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="pagination__btn"
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="pagination__page">
              {currentPage} / {pagination.totalPages}
            </span>
            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === pagination.totalPages}
              className="pagination__btn"
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
