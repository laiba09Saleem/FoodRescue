import React from 'react'
import { AlertCircle } from 'lucide-react'

interface ErrorStateProps {
  title?: string
  message: string
  retry?: () => void
}

export function ErrorState({ 
  title = 'Something went wrong', 
  message, 
  retry 
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="p-4 bg-coral/10 rounded-full mb-4">
        <AlertCircle className="w-8 h-8 text-coral" />
      </div>
      <h3 className="text-lg font-semibold font-heading text-darktext mb-2">{title}</h3>
      <p className="text-gray-600 max-w-md mb-6">{message}</p>
      {retry && (
        <button
          onClick={retry}
          className="btn btn-primary"
        >
          Try Again
        </button>
      )}
    </div>
  )
}
