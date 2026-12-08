interface StudySnapLogoProps {
  variant?: 'light' | 'dark' | 'auto';
  size?: 'sm' | 'md' | 'lg';
}

export function StudySnapLogo({ variant = 'auto', size = 'md' }: StudySnapLogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  const wordmarkTone =
    variant === 'dark'
      ? 'text-white'
      : variant === 'light'
        ? 'text-[#0B192C]'
        : 'text-[#0B192C] dark:text-white';

  const snapAccentTone =
    variant === 'dark'
      ? 'text-teal-300'
      : variant === 'light'
        ? 'text-teal-700'
        : 'text-teal-700 dark:text-teal-400';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        {/* Solid architectural frame */}
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="9"
          fill={variant === 'dark' ? '#132640' : '#0B192C'}
          stroke={variant === 'dark' ? '#243B5A' : '#0B192C'}
          strokeWidth="1.5"
        />
        {/* Viewfinder corner brackets ("Snap") */}
        <path
          d="M8 13V9.5C8 8.67 8.67 8 9.5 8H13"
          stroke="#2DD4BF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M23 8H26.5C27.33 8 28 8.67 28 9.5V13"
          stroke="#2DD4BF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M28 23V26.5C28 27.33 27.33 28 26.5 28H23"
          stroke="#2DD4BF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M13 28H9.5C8.67 28 8 27.33 8 26.5V23"
          stroke="#2DD4BF"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Open Academic Folio ("Study") */}
        <path
          d="M18 13.2C16.2 12.1 13.7 12 12 12.6V22.8C13.7 22.2 16.2 22.3 18 23.4C19.8 22.3 22.3 22.2 24 22.8V12.6C22.3 12 19.8 12.1 18 13.2Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
        <path
          d="M18 13.2V23.4"
          stroke="#0B192C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Minted Scholar Gold accent glint */}
        <circle cx="24.5" cy="11.5" r="2.1" fill="#F59E0B" />
      </svg>

      <span className={`font-display font-bold tracking-tight ${textSize} ${wordmarkTone}`}>
        Study<span className={snapAccentTone}>Snap</span>
      </span>
    </span>
  );
}
