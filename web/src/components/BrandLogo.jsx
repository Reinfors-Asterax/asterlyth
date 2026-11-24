import React from 'react';

const SIZES = {
  xs: 'w-5 h-5 rounded',
  sm: 'w-6 h-6 rounded-md',
  md: 'w-7 h-7 rounded-md',
  lg: 'w-9 h-9 rounded-lg',
  xl: 'w-10 h-10 rounded-xl'
};

export function BrandLogo({ size = 'sm', className = '' }) {
  return (
    <img
      src="/logo.webp"
      alt="ASTERLYTH"
      className={`${SIZES[size] || SIZES.sm} object-cover bg-black shrink-0 ring-1 ring-white/15 ${className}`}
    />
  );
}
