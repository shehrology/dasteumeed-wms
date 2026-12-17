import React from 'react';
import { useAuth } from '../../contexts/AuthContext';

interface PlaceholderPageProps {
  title: string;
  description: string;
  icon: React.ReactNode;
}

export function PlaceholderPage({ title, description, icon }: PlaceholderPageProps) {
  const { profile } = useAuth();
  return (
    <div className="max-w-3xl mx-auto">
      <div className="text-center py-12">
        <div className="mx-auto h-16 w-16 bg-primary-100 rounded-full flex items-center justify-center mb-4">
          {icon}
        </div>
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        <p className="mt-2 text-gray-600">{description}</p>
        <p className="mt-4 text-sm text-gray-500">
          This page will be implemented in the next development phase.
        </p>
      </div>
    </div>
  );
}