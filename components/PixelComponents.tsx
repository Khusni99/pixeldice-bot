import React, { useState } from 'react';

// --- Types ---
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  accent?: 'primary' | 'secondary' | 'accent' | 'none';
}

export interface PixelSelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  label?: string;
  value: string;
  options: PixelSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  borderColor?: 'secondary' | 'accent';
}

// --- Components ---

export const PixelButton: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  className = '', 
  ...props 
}) => {
  const baseStyle = "uppercase font-bold text-lg px-6 py-2 border-2 border-black shadow-pixel transition-all active:shadow-pixel-hover active:translate-y-1";
  
  const variants = {
    primary: "bg-retro-primary text-white hover:bg-pink-600",
    secondary: "bg-retro-secondary text-black hover:bg-cyan-300",
    danger: "bg-retro-danger text-white hover:bg-red-600",
    success: "bg-retro-success text-black hover:bg-green-400",
  };

  return (
    <button 
      className={`${baseStyle} ${variants[variant]} ${props.disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const PixelInput: React.FC<InputProps> = ({ label, className = '', ...props }) => {
  return (
    <div className={`flex flex-col gap-1 mb-4 ${className}`}>
      {label && <label className="text-retro-secondary uppercase text-sm">{label}</label>}
      <input 
        className="bg-retro-card border-2 border-retro-secondary text-retro-text px-3 py-2 shadow-pixel-sm focus:outline-none focus:border-retro-primary focus:shadow-pixel font-pixel"
        {...props} 
      />
    </div>
  );
};

export const PixelSelect: React.FC<SelectProps> = ({ 
  label, 
  value, 
  options, 
  onChange, 
  disabled, 
  className = '',
  borderColor = 'secondary'
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const selectedLabel = options.find(o => o.value === value)?.label || value;

  const borderClass = borderColor === 'accent' ? 'border-retro-accent' : 'border-retro-secondary';
  const activeClass = borderColor === 'accent' ? 'text-retro-accent bg-retro-accent/10' : 'text-retro-secondary bg-retro-secondary/10';

  return (
    <div className={`flex flex-col gap-1 mb-4 relative ${className}`}>
      {label && (
         <label className="text-retro-secondary text-sm uppercase flex justify-between">
           {label}
         </label>
      )}
      
      {/* Backdrop to close when clicking outside */}
      {isOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
      )}

      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`
          bg-retro-card border-2 ${borderClass} text-retro-text px-3 py-2 
          shadow-pixel-sm cursor-pointer flex justify-between items-center 
          transition-colors select-none relative z-10
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:bg-white/5'}
        `}
      >
        <span>{selectedLabel}</span>
        <span className={`text-xs transition-transform ${isOpen ? 'rotate-180' : ''}`}>▼</span>
      </div>
      
      {isOpen && !disabled && (
        <div className={`
          absolute top-full left-0 w-full z-50 bg-retro-card border-2 ${borderClass} 
          border-t-0 shadow-pixel max-h-60 overflow-y-auto mt-0.5
        `}>
          {options.map(opt => (
            <div 
              key={opt.value}
              onClick={() => {
                onChange(opt.value);
                setIsOpen(false);
              }}
              className={`
                px-3 py-2 cursor-pointer transition-colors border-b border-gray-800 last:border-0
                hover:bg-retro-primary hover:text-white
                ${opt.value === value ? activeClass : 'text-gray-300'}
              `}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PixelCard: React.FC<CardProps> = ({ title, children, className = '', accent = 'none' }) => {
  const accents = {
    primary: 'border-retro-primary',
    secondary: 'border-retro-secondary',
    accent: 'border-retro-accent',
    none: 'border-gray-600'
  };

  return (
    <div className={`bg-retro-card border-2 ${accents[accent]} shadow-pixel p-4 relative ${className}`}>
      {title && (
        <div className="absolute -top-4 left-4 bg-retro-bg px-2 border-2 border-retro-secondary text-retro-secondary text-sm uppercase font-bold tracking-wider">
          {title}
        </div>
      )}
      <div className="mt-2">
        {children}
      </div>
    </div>
  );
};

export const StatBox: React.FC<{ label: string; value: string | number; color?: string }> = ({ label, value, color = 'text-retro-text' }) => (
  <div className="flex flex-col items-center bg-black/30 p-2 border border-gray-700">
    <span className="text-gray-400 text-xs uppercase mb-1">{label}</span>
    <span className={`text-xl font-bold ${color}`}>{value}</span>
  </div>
);