/** Links to Resume Intelligence show in development and when the build sets NEXT_PUBLIC_RESUME_INTELLIGENCE=on. */
export const resumeIntelligenceOn = process.env.NEXT_PUBLIC_RESUME_INTELLIGENCE === 'on' || process.env.NODE_ENV === 'development';
