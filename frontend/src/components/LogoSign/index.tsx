import {
  Box,
  styled,
  Tooltip,
  tooltipClasses,
  TooltipProps,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import { customLogoPaths, homeUrl } from '../../config';
import { useEffect, useState } from 'react';
import { useBrand } from '../../hooks/useBrand';
import { getLocalizedHomeUrl } from '../../utils/urlPaths';

const LogoWrapper = styled('a')(
  ({ theme }) => `
        color: ${theme.palette.text.primary};
        display: inline-flex;
        text-decoration: none;
        align-items: center;
        gap: 10px;
        margin: 0 auto;
        font-weight: ${theme.typography.fontWeightBold};
`
);

const LogoSignWrapper = styled(Box)(
  () => `
        width: 38px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
`
);

const TooltipWrapper = styled(({ className, ...props }: TooltipProps) => (
  <Tooltip {...props} classes={{ popper: className }} />
))(({ theme }) => ({
  [`& .${tooltipClasses.tooltip}`]: {
    backgroundColor: theme.colors.alpha.trueWhite[100],
    color: theme.palette.getContrastText(theme.colors.alpha.trueWhite[100]),
    fontSize: theme.typography.pxToRem(12),
    fontWeight: 'bold',
    borderRadius: theme.general.borderRadiusSm,
    boxShadow:
      '0 .2rem .8rem rgba(7,9,25,.18), 0 .08rem .15rem rgba(7,9,25,.15)'
  },
  [`& .${tooltipClasses.arrow}`]: {
    color: theme.colors.alpha.trueWhite[100]
  }
}));
interface OwnProps {
  white?: boolean;
  compact?: boolean;
}

function Logo({ white, compact = false }: OwnProps) {
  const { i18n } = useTranslation();
  const theme = useTheme();
  const size = 38;
  const mobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { logo, name: brandName, shortName } = useBrand();
  const displaySize = Math.round(size * (mobile ? 0.85 : 1));

  return (
    <TooltipWrapper title={brandName} arrow>
      <LogoWrapper href={getLocalizedHomeUrl('', i18n.language)}>
        <LogoSignWrapper>
          <img
            src={white ? logo.white : logo.dark}
            width={`${displaySize}px`}
            height={`${displaySize}px`}
            alt={brandName}
            style={{ display: 'block', borderRadius: '8px' }}
          />
        </LogoSignWrapper>
        {!compact && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              gap: '6px',
              lineHeight: 1
            }}
          >
            <Box
              component="span"
              sx={{
                fontSize: '1.15rem',
                fontWeight: 800,
                letterSpacing: '-0.03em',
                color: white ? '#FFFFFF' : '#0F172A'
              }}
            >
              {shortName || 'Mainta'}
            </Box>
            <Box
              component="span"
              sx={{
                fontSize: '0.625rem',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                px: '5px',
                py: '2px',
                borderRadius: '4px',
                backgroundColor: white
                  ? 'rgba(37, 99, 235, 0.25)'
                  : 'rgba(37, 99, 235, 0.1)',
                color: white ? '#93C5FD' : '#2563EB',
                border: white
                  ? '1px solid rgba(147, 197, 253, 0.25)'
                  : '1px solid rgba(37, 99, 235, 0.2)'
              }}
            >
              CMMS
            </Box>
          </Box>
        )}
      </LogoWrapper>
    </TooltipWrapper>
  );
}

export default Logo;
