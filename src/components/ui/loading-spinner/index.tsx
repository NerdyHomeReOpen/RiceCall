import React from 'react';

const LoadingSpinner: React.FC = React.memo(() => {
  return (
    <div className="flex items-center justify-center w-full h-full">
      <div className="min-w-[35px] min-h-[35px] bg-[url('/loading.gif')] bg-no-repeat bg-center bg-auto rounded-[50%]" />
    </div>
  );
});

LoadingSpinner.displayName = 'LoadingSpinner';

export default LoadingSpinner;
