import { Component, type ReactNode } from 'react';

/** Mô hình lỗi/hỏng thì quay về khối hộp, không làm sập cả khung 3D. */
export class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn('Không tải được mô hình 3D, dùng khối thay thế', err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
