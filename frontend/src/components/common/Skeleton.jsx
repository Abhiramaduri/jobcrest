import React from 'react';

export const JobCardSkeleton = ({ count = 4 }) => (
  <div className="space-y-4">
    {Array.from({ length: count }, (_, idx) => (
      <div
        key={idx}
        className="h-44 bg-white rounded-2xl border border-sand-border p-6 skeleton"
      />
    ))}
  </div>
);

export const ListRowSkeleton = ({ count = 3, height = 'h-24' }) => (
  <div className="space-y-3">
    {Array.from({ length: count }, (_, idx) => (
      <div
        key={idx}
        className={`${height} bg-white rounded-2xl border border-sand-border p-5 skeleton`}
      />
    ))}
  </div>
);

export const ModalListSkeleton = ({ count = 3 }) => (
  <div className="space-y-3 py-2">
    {Array.from({ length: count }, (_, idx) => (
      <div
        key={idx}
        className="h-16 bg-sand-canvas/60 rounded-xl border border-sand-border skeleton"
      />
    ))}
  </div>
);

export const PageSkeleton = () => (
  <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
    <div className="h-24 bg-white rounded-3xl border border-sand-border skeleton" />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="md:col-span-2 h-80 bg-white rounded-3xl border border-sand-border skeleton" />
      <div className="h-80 bg-white rounded-3xl border border-sand-border skeleton" />
    </div>
  </div>
);

export default PageSkeleton;
