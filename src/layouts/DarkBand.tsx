import { ThemeProvider } from '@mui/material/styles';
import { ReactNode, useMemo } from 'react';

import { createAppTheme } from '../utils/theme';

/** The header and the top panels are pi-ui's dark band in both colour modes: their content takes the dark theme. */
export function DarkBand({ children }: { children: ReactNode }) {
  const theme = useMemo(() => createAppTheme('dark'), []);
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
