import { DoorOpen, DoorClosed, Wifi, WifiOff, Clock } from "lucide-react";
import { DoorState } from "@/types";
import { formatRelativeTime } from "@/utils/format";

interface DoorStatusCardProps {
  doorState: DoorState | null;
  isLoading: boolean;
}

export const DoorStatusCard = ({ doorState, isLoading }: DoorStatusCardProps) => {
  if (isLoading || !doorState) {
    return (
      <div className="status-card status-card--loading">
        <div className="status-card__skeleton" />
      </div>
    );
  }

  const isOpen = doorState.isOpen;

  return (
    <div className={`status-card ${isOpen ? "status-card--open" : "status-card--closed"}`}>
      <div className="status-card__icon-wrap">
        {isOpen ? (
          <DoorOpen size={32} strokeWidth={1.5} />
        ) : (
          <DoorClosed size={32} strokeWidth={1.5} />
        )}
      </div>

      <div className="status-card__body">
        <p className="status-card__label">Door Status</p>
        <p className="status-card__value">{isOpen ? "Open" : "Closed"}</p>
      </div>

      <div className="status-card__meta">
        <span className="status-card__source">
          {doorState.lastSource ? (
            doorState.lastSource === "webapp" ? (
              <>
                <Wifi size={12} /> Web
              </>
            ) : (
              <>
                <WifiOff size={12} /> Hardware
              </>
            )
          ) : null}
        </span>
        <span className="status-card__time">
          <Clock size={12} />
          {formatRelativeTime(doorState.lastUpdated)}
        </span>
      </div>
    </div>
  );
};
