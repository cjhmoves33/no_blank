import { Component, type ReactNode } from "react";

interface ReportRoomErrorProps {
  readonly onFailed: () => void;
  readonly children: ReactNode;
}

// React 의 Error Boundary 는 클래스로만 만들 수 있습니다.
export class ReportRoomError extends Component<
  ReportRoomErrorProps,
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    this.props.onFailed();
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
