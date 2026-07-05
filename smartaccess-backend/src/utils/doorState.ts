import { DoorState, AccessSource } from "../types";

class DoorStateManager {
  private static instance: DoorStateManager;

  private state: DoorState = {
    isOpen: false,
    lastUpdated: new Date(),
    lastSource: null,
  };

  private constructor() {}

  static getInstance(): DoorStateManager {
    if (!DoorStateManager.instance) {
      DoorStateManager.instance = new DoorStateManager();
    }
    return DoorStateManager.instance;
  }

  getState(): DoorState {
    return { ...this.state };
  }

  open(source: AccessSource): DoorState {
    this.state = { isOpen: true, lastUpdated: new Date(), lastSource: source };
    return this.getState();
  }

  close(source: AccessSource): DoorState {
    this.state = { isOpen: false, lastUpdated: new Date(), lastSource: source };
    return this.getState();
  }
}

export const doorState = DoorStateManager.getInstance();
