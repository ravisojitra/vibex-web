import { DesignTemplate, DesignTemplateWithColors } from "@/types/chat";

/**
 * Extracts color values from CSS guideline text
 */
export function extractColorsFromGuideline(guideline: string): {
  light: { [key: string]: string };
  dark?: { [key: string]: string };
} {
  const lightColors: { [key: string]: string } = {};
  const darkColors: { [key: string]: string } = {};

  // Extract :root colors
  const rootMatch = guideline.match(/:root\s*\{([^}]+)\}/s);
  if (rootMatch) {
    const rootContent = rootMatch[1] as string;
    lightColors.background = extractCssVar(rootContent, '--background');
    lightColors.foreground = extractCssVar(rootContent, '--foreground');
    lightColors.card = extractCssVar(rootContent, '--card');
    lightColors.cardForeground = extractCssVar(rootContent, '--card-foreground');
    lightColors.primary = extractCssVar(rootContent, '--primary');
    lightColors.primaryForeground = extractCssVar(rootContent, '--primary-foreground');
    lightColors.secondary = extractCssVar(rootContent, '--secondary');
    lightColors.secondaryForeground = extractCssVar(rootContent, '--secondary-foreground');
    lightColors.accent = extractCssVar(rootContent, '--accent');
    lightColors.accentForeground = extractCssVar(rootContent, '--accent-foreground');
    lightColors.muted = extractCssVar(rootContent, '--muted');
    lightColors.mutedForeground = extractCssVar(rootContent, '--muted-foreground');
    lightColors.border = extractCssVar(rootContent, '--border');
  }

  // Extract .dark colors
  const darkMatch = guideline.match(/\.dark\s*\{([^}]+)\}/s);
  if (darkMatch) {
    const darkContent = darkMatch[1] as string;
    darkColors.background = extractCssVar(darkContent, '--background');
    darkColors.foreground = extractCssVar(darkContent, '--foreground');
    darkColors.card = extractCssVar(darkContent, '--card');
    darkColors.cardForeground = extractCssVar(darkContent, '--card-foreground');
    darkColors.primary = extractCssVar(darkContent, '--primary');
    darkColors.primaryForeground = extractCssVar(darkContent, '--primary-foreground');
    darkColors.secondary = extractCssVar(darkContent, '--secondary');
    darkColors.secondaryForeground = extractCssVar(darkContent, '--secondary-foreground');
    darkColors.accent = extractCssVar(darkContent, '--accent');
    darkColors.accentForeground = extractCssVar(darkContent, '--accent-foreground');
    darkColors.muted = extractCssVar(darkContent, '--muted');
    darkColors.mutedForeground = extractCssVar(darkContent, '--muted-foreground');
    darkColors.border = extractCssVar(darkContent, '--border');
  }

  return {
    light: lightColors,
    dark: Object.keys(darkColors).length > 0 ? darkColors : undefined,
  };
}

function extractCssVar(content: string, varName: string): string {
  const regex = new RegExp(`${varName}:\\s*([^;]+);`, 'i');
  const match = content.match(regex);
  return match ? match[1].trim() : '#000000';
}

/**
 * Parse design templates from the backend format
 */
export function parseDesignTemplates(
  templatesData: DesignTemplate[]
): Array<DesignTemplateWithColors> {
  const parsed = templatesData.map((template) => {
    const { designSystem } = template;
    const { light, dark } = extractColorsFromGuideline(designSystem || '');
    return {
      ...template,
      colors: light,
      darkColors: dark,
    };
  });
  return parsed;
}
