import React, { Component, useState, useEffect, useCallback } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

// Functional component version with hooks
const ErrorBoundary = ({ children, fallback, onError }) => {
  const [hasError, setHasError] = useState(false);
  const [error, setError] = useState(null);
  const [errorInfo, setErrorInfo] = useState(null);

  useEffect(() => {
    // Error handler for uncaught errors
    const handleError = (event) => {
      setHasError(true);
      setError(event.error);
      
      if (onError) {
        onError(event.error, 'window-error');
      }
    };

    // Rejection handler for unhandled promise rejections
    const handleRejection = (event) => {
      setHasError(true);
      setError(event.reason);
      
      if (onError) {
        onError(event.reason, 'promise-rejection');
      }
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, [onError]);

  const handleReload = useCallback(() => {
    window.location.reload();
  }, []);

  const handleResetError = useCallback(() => {
    setHasError(false);
    setError(null);
    setErrorInfo(null);
  }, []);

  if (hasError) {
    // Use custom fallback if provided, otherwise use default
    if (fallback) {
      return typeof fallback === 'function' 
        ? fallback({ error, errorInfo, resetError: handleResetError }) 
        : fallback;
    }

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full text-center border border-slate-200">
          <div className="bg-red-100 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-2">
            Something went wrong
          </h1>
          <p className="text-slate-500 mb-6">
            The application encountered an unexpected error. Our team has been notified.
          </p>
          
          {error && (
            <div className="bg-slate-100 p-3 rounded text-left text-xs font-mono text-slate-600 mb-6 overflow-auto max-h-32">
              <div className="font-semibold mb-1">Error:</div>
              <div className="whitespace-pre-wrap break-words">
                {error.message || error.toString()}
              </div>
              {error.stack && (
                <>
                  <div className="font-semibold mt-2 mb-1">Stack:</div>
                  <div className="text-[10px] opacity-75 whitespace-pre-wrap break-words">
                    {error.stack}
                  </div>
                </>
              )}
            </div>
          )}
          
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleResetError}
              className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              Try Again
            </button>
            <button
              onClick={handleReload}
              className="flex-1 bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
};

// Class component version (if you prefer to keep it as class)
class ErrorBoundaryClass extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  static getDerivedStateFromError(error) {
    return { 
      hasError: true, 
      error 
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    this.setState({ errorInfo });
    
    // Call custom error handler if provided
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
    
    // You could send error to analytics service here
    // this.logErrorToService(error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetError = () => {
    this.setState({ 
      hasError: false, 
      error: null, 
      errorInfo: null 
    });
  };

  render() {
    if (this.state.hasError) {
      // Use custom fallback if provided
      if (this.props.fallback) {
        return typeof this.props.fallback === 'function'
          ? this.props.fallback({
              error: this.state.error,
              errorInfo: this.state.errorInfo,
              resetError: this.handleResetError
            })
          : this.props.fallback;
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-xl shadow-xl max-w-md w-full text-center border border-slate-200">
            <div className="bg-red-100 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-8 h-8 text-red-600" />
            </div>
            <h1 className="text-2xl font-bold text-slate-800 mb-2">
              Something went wrong
            </h1>
            <p className="text-slate-500 mb-6">
              The application encountered an unexpected error. Our team has been notified.
            </p>
            
            {this.state.error && (
              <div className="bg-slate-100 p-3 rounded text-left text-xs font-mono text-slate-600 mb-6 overflow-auto max-h-32">
                <div className="font-semibold mb-1">Error:</div>
                <div className="whitespace-pre-wrap break-words">
                  {this.state.error.message || this.state.error.toString()}
                </div>
                {this.state.error.stack && (
                  <>
                    <div className="font-semibold mt-2 mb-1">Stack:</div>
                    <div className="text-[10px] opacity-75 whitespace-pre-wrap break-words">
                      {this.state.error.stack}
                    </div>
                  </>
                )}
                {this.state.errorInfo && (
                  <>
                    <div className="font-semibold mt-2 mb-1">Component Stack:</div>
                    <div className="text-[10px] opacity-75 whitespace-pre-wrap">
                      {this.state.errorInfo.componentStack}
                    </div>
                  </>
                )}
              </div>
            )}
            
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={this.handleResetError}
                className="flex-1 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                Try Again
              </button>
              <button
                onClick={this.handleReload}
                className="flex-1 bg-blue-700 hover:bg-blue-800 text-white font-bold py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Export both versions
export { ErrorBoundaryClass };
export default ErrorBoundary;