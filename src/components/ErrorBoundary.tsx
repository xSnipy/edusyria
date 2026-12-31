import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('EduSyria UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isAr = document.documentElement.lang === 'ar';
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-zinc-50 px-6 text-center text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
          <div className="max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h1 className="text-lg font-bold">
              {isAr ? 'حدث خطأ غير متوقع' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {isAr
                ? 'تعذر تحميل هذه الواجهة مؤقتاً. جرّب إعادة تحديث الصفحة.'
                : 'A temporary loading or rendering error occurred. Please reload the page.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 inline-flex items-center justify-center rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-500"
            >
              {isAr ? 'إعادة التحميل' : 'Reload page'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
