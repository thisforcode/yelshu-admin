import React from 'react';

export default function NoEventSelected() {
  return (
    <div className="flex items-center justify-center h-full py-12">
      <div className="flex flex-col items-center text-center py-12 px-6 bg-white rounded-2xl border-2 border-dashed border-slate-200 max-w-sm">
        <svg className="w-10 h-10 text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <h3 className="text-base font-semibold text-slate-600 mb-1">No Event Selected</h3>
        <p className="text-sm text-slate-400">Choose an event from the header dropdown to get started.</p>
      </div>
    </div>
  );
}
