import { useState, useEffect, useCallback } from "react";
import { DoorState } from "@/types";
import { doorService } from "@/services/doorService";
import { getSocket } from "@/lib/socket";
import { notify } from "@/utils/notification";

interface UseDoorReturn {
  doorState: DoorState | null;
  isLoadingState: boolean;
  isSubmitting: boolean;
  openDoor: (pin: string) => Promise<boolean>;
  closeDoor: () => Promise<void>;
  changePin: (currentPin: string, newPin: string) => Promise<boolean>;
}

export const useDoor = (): UseDoorReturn => {
  const [doorState, setDoorState] = useState<DoorState | null>(null);
  const [isLoadingState, setIsLoadingState] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    doorService
      .getState()
      .then(setDoorState)
      .catch(() => notify.error("Failed to fetch door state"))
      .finally(() => setIsLoadingState(false));

    const socket = getSocket();

    const handleStateUpdate = (state: DoorState) => {
      setDoorState(state);
    };

    socket.on("door:state", handleStateUpdate);
    return () => {
      socket.off("door:state", handleStateUpdate);
    };
  }, []);

  const openDoor = useCallback(async (pin: string): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      const newState = await doorService.openDoor(pin);
      setDoorState(newState);
      notify.success("Door opened successfully");
      return true;
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to open door";
      notify.error(message);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const closeDoor = useCallback(async (): Promise<void> => {
    setIsSubmitting(true);
    try {
      const newState = await doorService.closeDoor();
      setDoorState(newState);
      notify.success("Door closed");
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to close door";
      notify.error(message);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const changePin = useCallback(async (currentPin: string, newPin: string): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      await doorService.changePin(currentPin, newPin);
      notify.success("PIN updated successfully");
      return true;
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Failed to update PIN";
      notify.error(message);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  return { doorState, isLoadingState, isSubmitting, openDoor, closeDoor, changePin };
};
