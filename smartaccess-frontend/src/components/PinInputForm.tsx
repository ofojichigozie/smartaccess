import { useState, useRef, useEffect } from "react";
import { KeyRound, Delete, Loader2 } from "lucide-react";

interface PinInputFormProps {
  onSubmit: (pin: string) => Promise<boolean>;
  isSubmitting: boolean;
  disabled?: boolean;
  label?: string;
}

const PIN_LENGTH = 6;

export const PinInputForm = ({
  onSubmit,
  isSubmitting,
  disabled = false,
  label = "Enter PIN to open door",
}: PinInputFormProps) => {
  const [pin, setPin] = useState<string[]>(Array(PIN_LENGTH).fill(""));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const digit = value.slice(-1);
    const updated = [...pin];
    updated[index] = digit;
    setPin(updated);
    if (digit && index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !pin[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, PIN_LENGTH);
    if (pasted.length === PIN_LENGTH) {
      setPin(pasted.split(""));
      inputRefs.current[PIN_LENGTH - 1]?.focus();
    }
    e.preventDefault();
  };

  const clearPin = () => {
    setPin(Array(PIN_LENGTH).fill(""));
    inputRefs.current[0]?.focus();
  };

  const handleSubmit = async () => {
    const fullPin = pin.join("");
    if (fullPin.length < PIN_LENGTH || isSubmitting || disabled) return;
    const success = await onSubmit(fullPin);
    if (success) clearPin();
    else {
      clearPin();
    }
  };

  const isComplete = pin.every((d) => d !== "");

  return (
    <div className="pin-form">
      <div className="pin-form__header">
        <KeyRound size={18} />
        <span>{label}</span>
      </div>

      <div className="pin-form__inputs" onPaste={handlePaste}>
        {pin.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              inputRefs.current[i] = el;
            }}
            type="password"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleChange(i, e.target.value)}
            onKeyDown={(e) => handleKeyDown(i, e)}
            disabled={isSubmitting || disabled}
            className={`pin-form__cell ${digit ? "pin-form__cell--filled" : ""}`}
            aria-label={`PIN digit ${i + 1}`}
          />
        ))}
      </div>

      <div className="pin-form__actions">
        <button
          type="button"
          onClick={clearPin}
          disabled={isSubmitting || pin.every((d) => !d)}
          className="pin-form__clear"
          aria-label="Clear PIN"
        >
          <Delete size={16} />
          Clear
        </button>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={!isComplete || isSubmitting || disabled}
          className="pin-form__submit"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={16} className="spin" /> Verifying...
            </>
          ) : (
            "Open Door"
          )}
        </button>
      </div>
    </div>
  );
};
