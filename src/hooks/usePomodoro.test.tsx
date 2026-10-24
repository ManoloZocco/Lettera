import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The system notification is the plugin's job: what Lettera owes it is the
// right title and body at the right moment.
vi.mock("@tauri-apps/plugin-notification", () => ({
  isPermissionGranted: vi.fn(async () => true),
  requestPermission: vi.fn(async () => "granted"),
  sendNotification: vi.fn(),
}));

import { sendNotification } from "@tauri-apps/plugin-notification";
import i18n from "@/i18n";
import { useAppStore } from "@/stores/app-store";
import { usePomodoro } from "./usePomodoro";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Pomodoro = ReturnType<typeof usePomodoro>;

/** Hands the hook's latest value to the test after every render. */
function Probe({ onValue }: { onValue: (value: Pomodoro) => void }) {
  const pomodoro = usePomodoro();
  useEffect(() => {
    onValue(pomodoro);
  });
  return null;
}

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.mocked(sendNotification).mockClear();
  await i18n.changeLanguage("it");
  const { settings } = useAppStore.getState();
  useAppStore.setState({
    settings: {
      ...settings,
      pomodoroWorkDuration: 1,
      pomodoroShortBreakDuration: 1,
      pomodoroLongBreakDuration: 2,
      pomodoroSessionsUntilLongBreak: 4,
    },
  });
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = null;
  container = null;
  vi.useRealTimers();
});

async function startPomodoro() {
  let latest: Pomodoro | null = null;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => root!.render(<Probe onValue={(value) => (latest = value)} />));
  await act(async () => latest!.start());
}

describe("Pomodoro notifications", () => {
  it("a fine sessione e a fine pausa la notifica dice cosa succede, in italiano", async () => {
    await startPomodoro();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(sendNotification).toHaveBeenLastCalledWith({
      title: "Pomodoro",
      body: "Sessione finita: pausa breve.",
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    expect(sendNotification).toHaveBeenLastCalledWith({
      title: "Pomodoro",
      body: "Pausa finita: si torna a scrivere.",
    });
  });
});
