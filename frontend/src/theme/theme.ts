import { createTheme } from '@mui/material/styles';

// Colors that look the same in light and dark mode. The verdict banners use only these, so a driver sees the same
// green, amber and red whatever mode the phone is in
const fixed = {
  blue: '#0B2BD9',
  blueHover: '#2A47F0',
  ok: '#1E8A4A',
  hazard: '#F2A900',
  onHazard: '#1B1A1B',
  stop: '#E0000A',
};

type ModeColors = {
  night: string;
  panel: string;
  panel2: string;
  line: string;
  text: string;
  muted: string;
  focus: string;
  blueText: string;
  okText: string;
  stopText: string;
  hazardText: string;
};

const dark: ModeColors = {
  night: '#2B2A2C',
  panel: '#383639',
  panel2: '#434044',
  line: '#4E4B4F',
  text: '#F2F1EF',
  muted: '#B8B4B6',
  // ESW blue is too dark to see on the night background, so focus uses a lighter blue
  focus: '#9DB0FF',
  // Same problem for blue text buttons (Cancel, Choose image): ESW blue on the night background is about 2:1
  blueText: '#9DB0FF',
  // ok and stop are too dark to read as text on the night background (about 3:1 and 2.3:1)
  okText: '#6FD39A',
  stopText: '#FF7A7A',
  hazardText: '#F2A900',
};

const light: ModeColors = {
  night: '#F4F3F1',
  panel: '#FFFFFF',
  panel2: '#ECEAE7',
  line: '#D3D0CC',
  text: '#1F1E20',
  muted: '#5E5A5D',
  focus: '#0B2BD9',
  blueText: '#0B2BD9',
  okText: '#18703E',
  stopText: '#C40009',
  // Amber text on a light background is unreadable (under 2:1), so it turns brown
  hazardText: '#8A5A00',
};

// The only colors the app may use. The mode colors are CSS variables, so the browser swaps them when the mode
// changes and no component has to know which mode is on
export const tokens = {
  ...fixed,
  night: 'var(--pm-night)',
  panel: 'var(--pm-panel)',
  panel2: 'var(--pm-panel2)',
  line: 'var(--pm-line)',
  text: 'var(--pm-text)',
  muted: 'var(--pm-muted)',
  focus: 'var(--pm-focus)',
  blueText: 'var(--pm-blueText)',
  okText: 'var(--pm-okText)',
  stopText: 'var(--pm-stopText)',
  hazardText: 'var(--pm-hazardText)',
} as const;

// { panel: '#383639' } becomes { '--pm-panel': '#383639' }
function toCssVars(colors: ModeColors) {
  return Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--pm-${name}`, value]));
}

// MUI needs real colors here, not var(...), because it calculates hover and disabled shades from them
function paletteFor(colors: ModeColors) {
  return {
    background: { default: colors.night, paper: colors.panel },
    text: { primary: colors.text, secondary: colors.muted },
    primary: { main: fixed.blue, dark: fixed.blueHover, contrastText: '#FFFFFF' },
    success: { main: fixed.ok, contrastText: '#FFFFFF' },
    warning: { main: fixed.hazard, contrastText: fixed.onHazard },
    error: { main: fixed.stop, contrastText: '#FFFFFF' },
    divider: colors.line,
  };
}

export const fonts = {
  display: '"Barlow Condensed", "Arial Narrow", sans-serif',
  body: '"Barlow", system-ui, sans-serif',
} as const;

export const theme = createTheme({
  // MUI puts a "light" or "dark" class on <html>, and the CSS variables below follow that class
  cssVariables: { colorSchemeSelector: 'class' },
  colorSchemes: {
    dark: { palette: paletteFor(dark) },
    light: { palette: paletteFor(light) },
  },
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: fonts.body,
    // Screen titles like "Apartments"
    h1: { fontFamily: fonts.display, fontWeight: 700, fontSize: '2.125rem', lineHeight: 1 },
    // Section titles like "Parking"
    h2: { fontFamily: fonts.display, fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.1 },
    body1: { fontSize: '1rem' },
    body2: { fontSize: '0.875rem' },
    // MUI uppercases buttons by default, the design doesn't
    button: { fontFamily: fonts.display, fontWeight: 600, fontSize: '1.125rem', textTransform: 'none' },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        // Dark is the fallback until MUI has set the class
        ':root': toCssVars(dark),
        ':root.light': toCssVars(light),
        '*:focus-visible': { outline: `3px solid ${tokens.focus}`, outlineOffset: 2 },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          padding: '10px 18px',
          // Text and outlined buttons write their color ON the background, so they use the readable text colors.
          // Filled buttons keep ESW blue and stop red: their text is white on the color
          variants: [
            { props: { variant: 'text', color: 'primary' }, style: { color: tokens.blueText } },
            { props: { variant: 'outlined', color: 'primary' }, style: { color: tokens.blueText, borderColor: tokens.blueText } },
            { props: { variant: 'text', color: 'error' }, style: { color: tokens.stopText } },
            { props: { variant: 'outlined', color: 'error' }, style: { color: tokens.stopText, borderColor: tokens.stopText } },
          ],
          // The colors above must not beat the grey of a disabled button
          '&.Mui-disabled': { color: 'var(--mui-palette-action-disabled)', borderColor: 'var(--mui-palette-action-disabledBackground)' },
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      // MUI lightens dark surfaces with a white overlay, the design wants the flat panel color
      styleOverrides: { root: { backgroundImage: 'none' } },
    },
    MuiAppBar: {
      // In dark mode MUI paints app bars gray unless told to keep the color: ESW blue stays blue
      defaultProps: { elevation: 0, color: 'primary', enableColorOnDark: true },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: tokens.panel,
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: tokens.focus },
        },
        notchedOutline: { borderColor: tokens.line, borderWidth: 2 },
      },
    },
    MuiInputLabel: {
      styleOverrides: { root: { '&.Mui-focused': { color: tokens.focus } } },
    },
  },
});