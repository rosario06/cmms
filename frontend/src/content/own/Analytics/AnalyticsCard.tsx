import { Card, Stack, Tooltip as TooltipMUI, Typography } from '@mui/material';
import InfoTwoToneIcon from '@mui/icons-material/InfoTwoTone';
import { useTranslation } from 'react-i18next';
import { ReactNode } from 'react';

interface AnalyticsCardProps {
  children: ReactNode;
  title: string;
  description?: string;
  height?: number;
}
export default function AnalyticsCard({
  children,
  title,
  description,
  height
}: AnalyticsCardProps) {
  const { t }: { t: any } = useTranslation();

  return (
    <Card
      sx={{
        display: 'flex',
        flexDirection: 'column',
        p: 2.5,
        height,
        borderRadius: '12px',
        border: '1px solid #E2E8F0',
        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)'
      }}
    >
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        justifyContent="space-between"
        sx={{
          width: '100%',
          pb: 1.5,
          mb: 1.5,
          borderBottom: '1px solid #F1F5F9'
        }}
      >
        <Typography variant="h4" sx={{ fontWeight: 700, color: '#0F172A' }}>
          {title}
        </Typography>
        {description && (
          <TooltipMUI title={t(description)}>
            <InfoTwoToneIcon sx={{ fontSize: 18, color: '#94A3B8' }} />
          </TooltipMUI>
        )}
      </Stack>
      {children}
    </Card>
  );
}
