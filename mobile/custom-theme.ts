import { MD3LightTheme as DefaultTheme, useTheme } from 'react-native-paper';

export const customTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: '#2563EB',
    secondary: '#475569',
    tertiary: '#64748B',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    surfaceVariant: '#F1F5F9',
    outline: '#E2E8F0',
    secondaryContainer: '#E2E8F0',
    success: '#16A34A',
    warning: '#EA580C',
    error: '#DC2626',
    info: '#0284C7',
    black: '#0F172A',
    white: '#ffffff',
    primaryAlt: '#0F172A',
    primaryContainer: '#DBEAFE',
    tertiaryContainer: '#0F172A',
    grey: '#64748B'
  }
};
export const useAppTheme = () => useTheme<typeof customTheme>();
