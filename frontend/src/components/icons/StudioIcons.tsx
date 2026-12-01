import React from 'react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  className?: string;
}

/**
 * 1. Load Image Node Icon
 * Represents image importing, asset loading, and reference input.
 */
export const LoadImageIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
    <circle cx="9" cy="9" r="2" />
    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    <path d="M16 5v4" />
    <path d="M14 7h4" />
  </svg>
);

/**
 * 2. Text / Prompt Node Icon
 * Represents modular prompt snippets, reusable quotes, and text inputs.
 */
export const TextPromptIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M4 7V4h16v3" />
    <path d="M12 4v16" />
    <path d="M8 20h8" />
    <circle cx="19" cy="17" r="2" />
    <path d="M19 13v2" />
  </svg>
);

/**
 * 3. Remove Background Node Icon
 * Represents subject detection, transparent cutout, and alpha masking.
 */
export const RemoveBgIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M18 6 6 18" />
    <path d="m2 12 5.5-5.5a2.12 2.12 0 0 1 3 0L12 8" />
    <path d="m14 10 1.5-1.5a2.12 2.12 0 0 1 3 0L22 12" />
    <path d="M4 20h4" />
    <path d="M16 20h4" />
    <circle cx="12" cy="15" r="3" strokeDasharray="2 2" />
  </svg>
);

/**
 * 4. Color Correct Node Icon
 * Represents hue, saturation, value, and color contrast grading.
 */
export const ColorCorrectIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" fillOpacity="0.25" />
    <path d="M12 3v18" />
    <path d="M16 8h2" />
    <path d="M16 12h3" />
    <path d="M16 16h2" />
  </svg>
);

/**
 * 5. Transform Node Icon
 * Represents translation, scale, rotation, and bounding box alignment.
 */
export const TransformIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <path d="M5 9V5h4" />
    <path d="M15 5h4v4" />
    <path d="M5 15v4h4" />
    <path d="M19 15v4h-4" />
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3" />
    <path d="M12 19v3" />
    <path d="M2 12h3" />
    <path d="M19 12h3" />
  </svg>
);

/**
 * 6. Blend Images Node Icon
 * Represents multi-layer compositing, blend modes, and mask layering.
 */
export const BlendImagesIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="9" cy="12" r="6" />
    <circle cx="15" cy="12" r="6" />
    <path d="M12 6.7a6 6 0 0 1 0 10.6" fill="currentColor" fillOpacity="0.3" />
  </svg>
);

/**
 * 7. Blur Node Icon
 * Represents Gaussian blur softening with optional mask falloff.
 */
export const BlurIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <circle cx="12" cy="12" r="3" />
    <circle cx="12" cy="12" r="6.5" strokeDasharray="2 2.5" />
    <circle cx="12" cy="12" r="10" strokeDasharray="1.5 3" strokeOpacity="0.7" />
  </svg>
);

/**
 * 8. Add Text Styled Node Icon
 * Represents styled typography overlaid onto an image canvas.
 */
export const AddTextStyledIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <path d="M7 8h10" />
    <path d="M12 8v9" />
    <path d="M9.5 17h5" />
  </svg>
);

/**
 * 9. Upscale Image Node Icon
 * Represents resolution scaling and frame expansion.
 */
export const UpscaleIcon: React.FC<IconProps> = ({ size = 18, className = '', ...props }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    {...props}
  >
    <rect x="3" y="13" width="8" height="8" rx="1.5" />
    <path d="M14 3h7v7" />
    <path d="M21 3 13 11" />
    <path d="M15 21h4a2 2 0 0 0 2-2v-4" />
    <path d="M3 9V5a2 2 0 0 1 2-2h4" />
  </svg>
);

export const StudioToolIcons = {
  LoadImage: LoadImageIcon,
  TextPrompt: TextPromptIcon,
  AddTextStyled: AddTextStyledIcon,
  RemoveBg: RemoveBgIcon,
  Upscale: UpscaleIcon,
  ColorCorrect: ColorCorrectIcon,
  Blur: BlurIcon,
  Transform: TransformIcon,
  BlendImages: BlendImagesIcon,
};
