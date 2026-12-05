import { FC, ReactNode, useEffect } from 'react';
import { alpha, Box, lighten, useTheme } from '@mui/material';
import { Outlet } from 'react-router-dom';

import Sidebar from './Sidebar';
import Header from './Header';
import Intercom from '@intercom/messenger-js-sdk';
import useAuth from '../../hooks/useAuth';
import { intercomId, isCloudVersion } from '../../config';

interface ExtendedSidebarLayoutProps {
  children?: ReactNode;
}

const ExtendedSidebarLayout: FC<ExtendedSidebarLayoutProps> = () => {
  const theme = useTheme();
  const { user } = useAuth();

  useEffect(() => {
    if (user && user.ownsCompany && isCloudVersion && intercomId)
      Intercom({
        app_id: intercomId,
        user_id: user.email,
        name: `${user.firstName} ${user.lastName}`,
        // intercom_user_jwt: localStorage.getItem('intercomAccessToken'),
        email: user.email,
        created_at: Math.floor(new Date(user.createdAt).getTime() / 1000)
      });
  }, [user?.id]);

  return (
    <>
      <Box
        sx={{
          flex: 1,
          height: '100%',

          '.MuiPageTitle-wrapper': {
            background:
              theme.palette.mode === 'dark'
                ? theme.colors.alpha.trueWhite[5]
                : '#FFFFFF',
            marginBottom: `${theme.spacing(3)}`,
            borderBottom:
              theme.palette.mode === 'dark'
                ? '1px solid #1E293B'
                : '1px solid #E2E8F0',
            boxShadow: 'none'
          }
        }}
      >
        <Header />
        <Sidebar />
        <Box
          sx={{
            position: 'relative',
            zIndex: 5,
            display: 'block',
            flex: 1,
            pt: `${theme.header.height}`,
            [theme.breakpoints.up('lg')]: {
              ml: `${theme.sidebar.width}`
            }
          }}
        >
          <Box display="block">
            <Outlet />
          </Box>
          {/*<ThemeSettings />*/}
        </Box>
      </Box>
    </>
  );
};

export default ExtendedSidebarLayout;
