/** Every key this app writes to the browser's storage. */
export const STORAGE = {
  auth: "tm:auth",
  theme: "tm:theme",
  tourSeen: "tm:tour:seen:",
  toursOff: "tm:tour:off",
  demoCycle: "tm:demo-cycle",
  boardView: "tm:board-view:",
} as const;
