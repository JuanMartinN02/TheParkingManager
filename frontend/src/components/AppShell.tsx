import { useState } from 'react';
import { AppBar, Box, Button, ButtonBase, Menu, MenuItem, Toolbar, Typography } from '@mui/material';
import { NavLink, Outlet } from 'react-router-dom';
import { useProperty } from '../auth/PropertyContext';
import { useSession } from '../auth/SessionContext';
import { fonts, tokens } from '../theme/theme';
import { ChevronDownIcon } from './icons';
import { LogoBadge } from './LogoBadge';
import { ThemeToggle } from './ThemeToggle';

const placeNameStyle = { fontFamily: fonts.display, fontWeight: 600, fontSize: 19, lineHeight: 1.1 };

// A link shows up only once its screen exists. Residents have one screen, so no links
const ADMIN_LINKS = [
  { to: '/admin/apartments', label: 'Apartments', superAdminOnly: false },
  { to: '/admin/spots', label: 'Spots', superAdminOnly: false },
  { to: '/lookup', label: 'Plate check', superAdminOnly: false },
  { to: '/map', label: 'Map', superAdminOnly: false },
  { to: '/admin/properties', label: 'Properties', superAdminOnly: true },
  { to: '/admin/users', label: 'Users', superAdminOnly: true },
  { to: '/admin/activity', label: 'Activity', superAdminOnly: true },
];

const OPERATOR_LINKS = [
  { to: '/lookup', label: 'Plate check' },
  { to: '/map', label: 'Map' },
];

// NavLink adds the "active" class on the current page
const navLinkStyle = {
  color: '#FFFFFF', fontFamily: fonts.body, fontWeight: 500, fontSize: 16, px: 1.5, py: 0.75, opacity: 0.82,
  '&.active': { bgcolor: tokens.blueHover, opacity: 1 },
};

// The blue bar on every signed-in screen. Pages render where <Outlet /> is
export function AppShell() {
  const { me, signOut } = useSession();
  const { properties, property, selectProperty } = useProperty();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

  // Only people who work on several properties get a picker
  const canPick = properties.length > 1;
  const role = me?.role;
  const links = role === 'TOWING_OPERATOR'
    ? OPERATOR_LINKS
    : role === 'SUPER_ADMIN' || role === 'PROPERTY_ADMIN'
      ? ADMIN_LINKS.filter((link) => !link.superAdminOnly || role === 'SUPER_ADMIN')
      : [];
  const nav = links.map((link) => (
    <Button key={link.to} component={NavLink} to={link.to} sx={navLinkStyle}>{link.label}</Button>
  ));

  return (
    <>
      <AppBar position="sticky">
        <Toolbar sx={{ gap: 1.5 }}>
          <LogoBadge />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 12, opacity: 0.8, lineHeight: 1.2 }}>Property</Typography>
            {canPick ? (
              <ButtonBase onClick={(e) => setMenuAnchor(e.currentTarget)} aria-haspopup="menu" sx={{ ...placeNameStyle, gap: 0.5 }}>
                {property?.name}
                <ChevronDownIcon />
              </ButtonBase>
            ) : (
              <Typography noWrap sx={placeNameStyle}>{property?.name ?? 'ESW Parking Management'}</Typography>
            )}
          </Box>
          {/* Desktop: links in the bar. Phone: there's no room, so they get their own row below */}
          {nav.length > 0 && <Box component="nav" aria-label="Main" sx={{ ml: 3.5, gap: 0.5, display: { xs: 'none', md: 'flex' } }}>{nav}</Box>}
          <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 0.5, flex: 'none' }}>
            <ThemeToggle />
            <Button color="inherit" onClick={() => void signOut()}>Sign out</Button>
          </Box>
        </Toolbar>
        {nav.length > 0 && (
          <Box component="nav" aria-label="Main" sx={{ display: { xs: 'flex', md: 'none' }, flexWrap: 'wrap', gap: 0.5, px: 1.5, pb: 1 }}>{nav}</Box>
        )}
      </AppBar>

      <Menu anchorEl={menuAnchor} open={menuAnchor !== null} onClose={() => setMenuAnchor(null)}>
        {properties.map((p) => (
          <MenuItem key={p.id} selected={p.id === property?.id}
                    onClick={() => { if (p.id) selectProperty(p.id); setMenuAnchor(null); }}>
            {p.name}
          </MenuItem>
        ))}
      </Menu>

      <Box component="main" sx={{ p: 2 }}>
        <Outlet />
      </Box>
    </>
  );
}