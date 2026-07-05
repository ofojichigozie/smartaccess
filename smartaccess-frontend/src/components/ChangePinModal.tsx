import { useState, useEffect, useRef } from "react";
import { X, KeyRound, Eye, EyeOff, Loader2 } from "lucide-react";
import { useDoor } from "@/hooks/useDoor";

interface ChangePinModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PinFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
}

const PinField = ({ id, label, value, onChange, disabled }: PinFieldProps) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="modal-field">
      <label htmlFor={id} className="modal-field__label">
        {label}
      </label>
      <div className="modal-field__input-wrap">
        <input
          id={id}
          type={visible ? "text" : "password"}
          inputMode="numeric"
          maxLength={6}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
          disabled={disabled}
          className="modal-field__input"
          placeholder="••••••"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="modal-field__toggle"
          tabIndex={-1}
          aria-label={visible ? "Hide PIN" : "Show PIN"}
        >
          {visible ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>
    </div>
  );
};

export const ChangePinModal = ({ isOpen, onClose }: ChangePinModalProps) => {
  const { isSubmitting, changePin } = useDoor();
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [validationError, setValidationError] = useState("");
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      setValidationError("");
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError("");

    if (newPin.length < 6) {
      setValidationError("New PIN must be exactly 6 digits");
      return;
    }
    if (newPin !== confirmPin) {
      setValidationError("New PINs do not match");
      return;
    }
    if (newPin === currentPin) {
      setValidationError("New PIN must differ from current PIN");
      return;
    }

    const success = await changePin(currentPin, newPin);
    if (success) onClose();
  };

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal__header">
          <div className="modal__title-row">
            <KeyRound size={18} />
            <h2 id="modal-title" className="modal__title">
              Change PIN
            </h2>
          </div>
          <button onClick={onClose} className="modal__close" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal__body">
          <PinField
            id="current-pin"
            label="Current PIN"
            value={currentPin}
            onChange={setCurrentPin}
            disabled={isSubmitting}
          />
          <PinField
            id="new-pin"
            label="New PIN"
            value={newPin}
            onChange={setNewPin}
            disabled={isSubmitting}
          />
          <PinField
            id="confirm-pin"
            label="Confirm New PIN"
            value={confirmPin}
            onChange={setConfirmPin}
            disabled={isSubmitting}
          />

          {validationError && <p className="modal__error">{validationError}</p>}

          <div className="modal__actions">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="btn btn--ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!currentPin || !newPin || !confirmPin || isSubmitting}
              className="btn btn--primary"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={15} className="spin" /> Updating...
                </>
              ) : (
                "Update PIN"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
