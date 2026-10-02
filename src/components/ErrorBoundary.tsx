import { Component, type ReactNode, type ErrorInfo } from "react";
import {
  logCrashError,
  buildCrashReport,
  formatCrashReportForClipboard,
} from "@/lib/crash-reporter";
import { writeClipboardText } from "@/lib/tauri";
import i18n from "@/i18n";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  componentStack: string;
  reportCopied: boolean;
  copyingReport: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      componentStack: "",
      reportCopied: false,
      copyingReport: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const componentStack = errorInfo.componentStack ?? "";
    this.setState({ componentStack });

    // Persist to log file via crash reporter
    logCrashError(
      `[ErrorBoundary] ${error.message}`,
      `${error.stack ?? ""}\n\nComponent Stack:${componentStack}`,
    );
  }

  handleCopyReport = async () => {
    this.setState({ copyingReport: true });
    try {
      const report = await buildCrashReport({
        message: this.state.error?.message ?? "Unknown error",
        stack: this.state.error?.stack ?? "",
        componentStack: this.state.componentStack,
      });
      const text = formatCrashReportForClipboard(report);
      await writeClipboardText(text);
      this.setState({ reportCopied: true, copyingReport: false });
    } catch {
      this.setState({ copyingReport: false });
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex flex-col h-full overflow-auto p-8 bg-background text-foreground font-mono text-sm"
        >
          <h2 className="text-destructive font-semibold mb-2">
            <span aria-hidden="true">⚠️ </span>
            {i18n.t("errorBoundary.title")}
          </h2>
          <p className="text-destructive mb-4 font-medium">
            {this.state.error?.message}
          </p>

          <pre className="flex-1 mb-4 text-muted-foreground whitespace-pre-wrap overflow-auto text-xs max-h-[40vh] p-4 bg-muted rounded-md border border-border">
            {this.state.error?.stack}
          </pre>

          <div className="flex gap-2 shrink-0">
            <button
              onClick={() =>
                this.setState({
                  hasError: false,
                  error: null,
                  componentStack: "",
                  reportCopied: false,
                })
              }
              className="px-4 py-2 bg-secondary text-secondary-foreground border border-border rounded-md cursor-pointer text-sm hover:bg-secondary/80 transition-colors"
            >
              {i18n.t("errorBoundary.retry")}
            </button>

            <button
              onClick={this.handleCopyReport}
              disabled={this.state.copyingReport}
              className={`px-4 py-2 border rounded-md text-sm transition-colors ${
                this.state.copyingReport
                  ? "cursor-wait bg-muted text-muted-foreground border-border"
                  : this.state.reportCopied
                    ? "bg-success text-success-foreground border-success cursor-pointer"
                    : "bg-primary text-primary-foreground border-primary hover:bg-primary/90 cursor-pointer"
              }`}
            >
              {this.state.copyingReport
                ? i18n.t("errorBoundary.collecting")
                : this.state.reportCopied
                  ? i18n.t("errorBoundary.copied")
                  : i18n.t("errorBoundary.copy")}
            </button>
          </div>

          <p className="mt-3 text-xs text-muted-foreground leading-relaxed max-w-lg">
            {i18n.t("errorBoundary.help")}
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}
