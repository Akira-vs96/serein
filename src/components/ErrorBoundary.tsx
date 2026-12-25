import { Component, type ErrorInfo, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface ErrorBoundaryInnerProps {
  resetKey: string;
  onGoHome: () => void;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundaryInner extends Component<ErrorBoundaryInnerProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[Serein] Uncaught UI error:", error, info.componentStack);
  }

  override componentDidUpdate(prevProps: ErrorBoundaryInnerProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleHome = () => {
    this.setState({ hasError: false });
    this.props.onGoHome();
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="page-container">
        <section className="surface-card stack-md" role="alert" style={{ maxWidth: 620, margin: "2rem auto" }}>
          <h1 className="game-section-heading">Не удалось отобразить этот экран</h1>
          <p className="game-lead" style={{ margin: 0 }}>
            Сохранённые записи и прогресс не затронуты. Вернитесь к списку практик или обновите страницу.
          </p>
          <div className="row-wrap">
            <button type="button" className="btn btn-primary" onClick={this.handleHome}>
              Вернуться к практикам
            </button>
            <button type="button" className="btn btn-secondary" onClick={this.handleReload}>
              Обновить страницу
            </button>
          </div>
        </section>
      </div>
    );
  }
}

export function ErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <ErrorBoundaryInner resetKey={location.pathname} onGoHome={() => navigate("/")}>
      {children}
    </ErrorBoundaryInner>
  );
}
