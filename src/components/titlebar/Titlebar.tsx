import { usePlatform } from "@/hooks/usePlatform";
import { WindowControls } from "./WindowControls";
import { DocumentTitle } from "./DocumentTitle";
import { TitlebarActions } from "./TitlebarActions";

export function Titlebar() {
  const platform = usePlatform();
  const isMac = platform === "macos";

  return (
    <div
      className="titlebar-container flex items-center h-titlebar border-b border-border select-none shrink-0"
      style={{
        backgroundColor: "var(--bg-titlebar)",
        WebkitAppRegion: "drag",
      }}
    >
      {isMac ? (
        <>
          <WindowControls platform={platform} />
          <TitlebarActions side="left" />
          <div className="flex-1 flex justify-center">
            <DocumentTitle />
          </div>
          <div className="w-[70px]" /> {/* Balance for traffic lights */}
        </>
      ) : (
        <>
          <TitlebarActions side="left" />
          <div className="flex-1 flex justify-center">
            <DocumentTitle />
          </div>
          <WindowControls platform={platform} />
        </>
      )}
    </div>
  );
}
