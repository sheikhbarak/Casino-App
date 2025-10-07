import React from 'react';

interface ErrorMessageProps {
  error: string | Error | null;
  onRetry?: () => void;
  onDismiss?: () => void;
  type?: 'error' | 'warning' | 'info';
  className?: string;
  showIcon?: boolean;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({
  error,
  onRetry,
  onDismiss,
  type = 'error',
  className = '',
  showIcon = true
}) => {
  if (!error) return null;

  const errorMessage = typeof error === 'string' ? error : error.message;

  // Enhanced error messages with helpful context
  const getEnhancedMessage = (message: string): { title: string; description: string; action?: string } => {
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes('insufficient balance') || lowerMessage.includes('not enough')) {
      return {
        title: 'Insufficient Balance',
        description: 'You don\'t have enough funds for this bet. Please add more funds to your account or place a smaller bet.',
        action: 'Add Funds'
      };
    }

    if (lowerMessage.includes('network') || lowerMessage.includes('connection') || lowerMessage.includes('fetch')) {
      return {
        title: 'Connection Problem',
        description: 'We\'re having trouble connecting to our servers. Please check your internet connection and try again.',
        action: 'Retry'
      };
    }

    if (lowerMessage.includes('invalid bet') || lowerMessage.includes('bet amount')) {
      return {
        title: 'Invalid Bet Amount',
        description: 'Please enter a valid bet amount. The minimum bet is $0.01 and maximum depends on your balance.',
        action: 'Adjust Bet'
      };
    }

    if (lowerMessage.includes('game not found') || lowerMessage.includes('session')) {
      return {
        title: 'Game Session Error',
        description: 'The game session has expired or is no longer available. Please refresh the page to start a new session.',
        action: 'Refresh Page'
      };
    }

    if (lowerMessage.includes('authentication') || lowerMessage.includes('login') || lowerMessage.includes('unauthorized')) {
      return {
        title: 'Authentication Required',
        description: 'Your session has expired. Please log in again to continue playing.',
        action: 'Log In'
      };
    }

    if (lowerMessage.includes('server error') || lowerMessage.includes('internal error')) {
      return {
        title: 'Server Error',
        description: 'Our servers are experiencing issues. Our team has been notified and is working to fix this.',
        action: 'Try Again Later'
      };
    }

    if (lowerMessage.includes('timeout')) {
      return {
        title: 'Request Timeout',
        description: 'The request took too long to complete. This might be due to a slow connection.',
        action: 'Retry'
      };
    }

    if (lowerMessage.includes('validation') || lowerMessage.includes('invalid')) {
      return {
        title: 'Invalid Input',
        description: 'Please check your input and make sure all fields are filled correctly.',
        action: 'Check Input'
      };
    }

    // Default case
    return {
      title: 'Something Went Wrong',
      description: message || 'An unexpected error occurred. Please try again.',
      action: 'Retry'
    };
  };

  const enhanced = getEnhancedMessage(errorMessage);

  const typeStyles = {
    error: {
      container: 'bg-red-900/20 border-red-500/30 text-red-100',
      icon: 'text-red-400',
      button: 'bg-red-600 hover:bg-red-700 text-white'
    },
    warning: {
      container: 'bg-yellow-900/20 border-yellow-500/30 text-yellow-100',
      icon: 'text-yellow-400',
      button: 'bg-yellow-600 hover:bg-yellow-700 text-white'
    },
    info: {
      container: 'bg-blue-900/20 border-blue-500/30 text-blue-100',
      icon: 'text-blue-400',
      button: 'bg-blue-600 hover:bg-blue-700 text-white'
    }
  };

  const styles = typeStyles[type];

  const getIcon = () => {
    switch (type) {
      case 'error':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'warning':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        );
      case 'info':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
    }
  };

  const handleAction = () => {
    if (enhanced.action === 'Refresh Page') {
      window.location.reload();
    } else if (enhanced.action === 'Log In') {
      // This would typically redirect to login page
      window.location.href = '/login';
    } else if (onRetry) {
      onRetry();
    }
  };

  return (
    <div className={`rounded-lg border p-4 ${styles.container} ${className}`}>
      <div className="flex items-start gap-3">
        {showIcon && (
          <div className={`flex-shrink-0 ${styles.icon}`}>
            {getIcon()}
          </div>
        )}
        
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold mb-1">
            {enhanced.title}
          </h3>
          <p className="text-sm opacity-90">
            {enhanced.description}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {(onRetry || enhanced.action === 'Refresh Page' || enhanced.action === 'Log In') && (
            <button
              onClick={handleAction}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors ${styles.button}`}
            >
              {enhanced.action}
            </button>
          )}
          
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="text-gray-400 hover:text-gray-300 transition-colors"
              aria-label="Dismiss"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// Toast notification for temporary errors
export const ErrorToast: React.FC<{
  error: string | Error | null;
  onDismiss: () => void;
  duration?: number;
}> = ({ error, onDismiss, duration = 5000 }) => {
  React.useEffect(() => {
    if (error) {
      const timer = window.setTimeout(onDismiss, duration);
      return () => window.clearTimeout(timer);
    }
  }, [error, onDismiss, duration]);

  if (!error) return null;

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm">
      <div className="bg-red-900/90 backdrop-blur-sm border border-red-500/30 rounded-lg p-4 text-red-100 shadow-lg animate-slide-down">
        <div className="flex items-start gap-3">
          <div className="text-red-400 flex-shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="flex-1">
            <p className="text-sm">
              {typeof error === 'string' ? error : error.message}
            </p>
          </div>
          <button
            onClick={onDismiss}
            className="text-gray-400 hover:text-gray-300 transition-colors flex-shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ErrorMessage;