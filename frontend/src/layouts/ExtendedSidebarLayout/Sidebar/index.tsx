import { useContext } from 'react';
import Scrollbar from 'src/components/Scrollbar';
import { SidebarContext } from 'src/contexts/SidebarContext';

import {
  alpha,
  Box,
  Button,
  darken,
  Divider,
  Drawer,
  lighten,
  Link,
  Stack,
  styled,
  Typography,
  useTheme
} from '@mui/material';
import SidebarMenu from './SidebarMenu';
import SidebarFooter from './SidebarFooter';
import Logo from 'src/components/LogoSign';
import { isCloudVersion, isWhiteLabeled } from '../../../config';
import useAuth from '../../../hooks/useAuth';
import dayjs from 'dayjs';

const SidebarWrapper = styled(Box)(
  ({ theme }) => `
        width: ${theme.sidebar.width};
        min-width: ${theme.sidebar.width};
        color: ${theme.colors.alpha.trueWhite[70]};
        position: relative;
        z-index: 7;
        height: 100%;
        padding-bottom: 61px;
`
);

function Sidebar() {
  const { sidebarToggle, toggleSidebar } = useContext(SidebarContext);
  const closeSidebar = () => toggleSidebar();
  const theme = useTheme();

  return (
    <>
      <SidebarWrapper
        sx={{
          display: {
            xs: 'none',
            lg: 'inline-block'
          },
          position: 'fixed',
          left: 0,
          top: 0,
          background: '#FFFFFF',
          borderRight: '1px solid #E2E8F0',
          color: '#334155',
          boxShadow: 'none'
        }}
      >
        <Scrollbar>
          <Box
            sx={{
              height: theme.header.height,
              display: 'flex',
              alignItems: 'center',
              px: 2.5
            }}
          >
            <Logo />
          </Box>
          <Divider
            sx={{
              mx: theme.spacing(2),
              background: '#E2E8F0'
            }}
          />
          <SidebarMenu />
        </Scrollbar>
        <Divider
          sx={{
            background: '#E2E8F0'
          }}
        />
        <SidebarFooter />
      </SidebarWrapper>
      <Drawer
        sx={{
          boxShadow: `${theme.sidebar.boxShadow}`
        }}
        anchor={theme.direction === 'rtl' ? 'right' : 'left'}
        open={sidebarToggle}
        onClose={closeSidebar}
        variant="temporary"
        elevation={9}
      >
        <SidebarWrapper
          sx={{
            background: '#FFFFFF',
            color: '#334155'
          }}
        >
          <Scrollbar>
            <Box mt={3}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'center',
                  flexDirection: 'row'
                }}
              >
                <Box>
                  <Logo white />
                  {!isWhiteLabeled && (
                    <Typography
                      style={{ cursor: 'pointer', color: 'white' }}
                      fontSize={13}
                      onClick={() => {
                        window.open('https://www.intel-loop.com/', '_blank');
                      }}
                    >
                      Powered by Intelloop
                    </Typography>
                  )}
                </Box>
              </Box>
            </Box>
            <Divider
              sx={{
                mt: theme.spacing(1),
                mx: theme.spacing(2),
                background: theme.colors.alpha.trueWhite[10]
              }}
            />
            <SidebarMenu />
          </Scrollbar>
          <SidebarFooter />
        </SidebarWrapper>
      </Drawer>
    </>
  );
}

export default Sidebar;
