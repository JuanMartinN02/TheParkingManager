import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { CssBaseline, ThemeProvider } from '@mui/material';
// Fonts are bundled with the app, so nothing is loaded from Google at runtime
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import { SessionProvider } from './auth/SessionContext';
import { theme } from './theme/theme';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* disableTransitionOnChange: switching modes flips every color at once instead of fading each one */}
    <ThemeProvider theme={theme} disableTransitionOnChange>
      {/* Resets browser defaults and applies the theme's background and font. enableColorScheme makes the browser's
        own parts (date picker calendar and icon, scrollbars) follow the mode too*/}
      <CssBaseline enableColorScheme />
      {/* The session needs the router (to navigate), so it sits inside it */}
      <BrowserRouter>
        <SessionProvider>
          <App />
        </SessionProvider>
      </BrowserRouter>
    </ThemeProvider>
  </StrictMode>,
);