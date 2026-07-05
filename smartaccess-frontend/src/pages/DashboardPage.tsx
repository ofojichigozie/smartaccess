import { useState } from "react";
import { ShieldCheck, LogOut, KeyRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useDoor } from "@/hooks/useDoor";
import { useLogs } from "@/hooks/useLogs";
import { DoorStatusCard } from "@/components/DoorStatusCard";
import { PinInputForm } from "@/components/PinInputForm";
import { AccessLogsTable } from "@/components/AccessLogsTable";
import { ChangePinModal } from "@/components/ChangePinModal";

export const DashboardPage = () => {
  const { user, logout } = useAuth();
  const { doorState, isLoadingState, isSubmitting, openDoor } = useDoor();
  const {
    logs,
    pagination,
    isLoading: isLoadingLogs,
    filters,
    currentPage,
    setFilters,
    setCurrentPage,
    refetch,
  } = useLogs();

  const [changePinOpen, setChangePinOpen] = useState(false);

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="topbar__brand">
          <ShieldCheck size={22} strokeWidth={1.5} />
          <span>SmartAccess</span>
        </div>

        <div className="topbar__actions">
          <button onClick={() => setChangePinOpen(true)} className="btn btn--outline btn--sm">
            <KeyRound size={14} />
            Change PIN
          </button>

          <div className="topbar__user">
            <span className="topbar__avatar">{user?.name?.charAt(0).toUpperCase()}</span>
            <span className="topbar__name">{user?.name}</span>
          </div>

          <button onClick={logout} className="btn btn--ghost btn--sm" aria-label="Log out">
            <LogOut size={15} />
          </button>
        </div>
      </header>

      <main className="dashboard__main">
        <div className="dashboard__top">
          <DoorStatusCard doorState={doorState} isLoading={isLoadingState} />

          <div className="dashboard__pin-wrap">
            <PinInputForm
              onSubmit={async (pin) => {
                const success = await openDoor(pin);
                if (success) refetch();
                return success;
              }}
              isSubmitting={isSubmitting}
              disabled={doorState?.isOpen === true}
              label={doorState?.isOpen ? "Door is currently open" : "Enter PIN to open door"}
            />
          </div>
        </div>

        <AccessLogsTable
          logs={logs}
          pagination={pagination}
          isLoading={isLoadingLogs}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onRefresh={refetch}
          onFilterSource={(source) => setFilters({ ...filters, source: source || undefined })}
          onFilterStatus={(status) => setFilters({ ...filters, status: status || undefined })}
          activeSourceFilter={filters.source || ""}
          activeStatusFilter={filters.status || ""}
        />
      </main>

      <ChangePinModal isOpen={changePinOpen} onClose={() => setChangePinOpen(false)} />
    </div>
  );
};
