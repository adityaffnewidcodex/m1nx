export const DEFAULT_BRAND_LOGO = '/assets/aistudio/image_dddefef9.png';

export function BrandLogo({
  name = 'M1NX STORE',
  logoUrl = '',
  subtitle = 'Buy · Sell · Upgrade',
}: {
  name?: string;
  logoUrl?: string;
  subtitle?: string;
}) {
  const effectiveLogo = logoUrl || DEFAULT_BRAND_LOGO;

  return (
    <span className="group/logo inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span className="relative inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white p-0.5 overflow-hidden shrink-0 border-2 border-yellow-400/90 shadow-[0_0_16px_-2px_rgba(250,204,21,0.65),0_0_14px_-4px_rgba(168,85,247,0.85)]">
        <img
          src={effectiveLogo}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain rounded-[8px]"
        />
      </span>
      <span className="flex flex-col leading-none text-left">
        <span className="font-display italic text-[14px] sm:text-[18px] font-black tracking-tight text-white group-hover/logo:text-yellow-300 transition-colors">
          {name}
        </span>
        {subtitle && (
          <span className="hidden sm:block text-[9px] font-semibold tracking-[0.18em] text-yellow-300/90 mt-0.5 uppercase">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
