import { Component, type ReactNode } from "react";

interface LoadFailureProps {
  readonly children: ReactNode;
}

// React 의 Error Boundary 는 클래스로만 만들 수 있습니다.
/** 캐릭터 모델을 불러오지 못하면 안을 그리지 않습니다. 실패는 useCharacterModelState 로 읽습니다. */
export class LoadFailure extends Component<
  LoadFailureProps,
  { readonly failed: boolean }
> {
  override state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}
