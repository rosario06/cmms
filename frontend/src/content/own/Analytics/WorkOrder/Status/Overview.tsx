import { Box, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import AnalyticsCard from '../../AnalyticsCard';
import { Filter } from '../WOModal';
import { useDispatch, useSelector } from '../../../../../store';
import { useEffect } from 'react';
import { getOverviewStats } from '../../../../../slices/analytics/workOrder';
import Loading from '../../Loading';

interface WOStatusNumbersProps {
  handleOpenModal: (
    columns: string[],
    filters: Filter[],
    title: string
  ) => void;
  start: Date;
  end: Date;
  companyId?: number;
}

function Overview({ handleOpenModal, start, end, companyId }: WOStatusNumbersProps) {
  const { t }: { t: any } = useTranslation();
  const dispatch = useDispatch();
  const { overview, loading } = useSelector((state) => state.woAnalytics);

  useEffect(() => {
    dispatch(getOverviewStats(start, end, companyId));
  }, [start, end, companyId]);

  const datas: {
    label: string;
    value: number;
    config?: {
      columns: string[];
      filters: Filter[];
    };
  }[] = [
    {
      label: t('count'),
      value: overview.total,
      config: {
        columns: ['id'],
        filters: [{ key: 'fs', value: false }]
      }
    },
    {
      label: t('complete'),
      value: overview.complete,
      config: {
        columns: ['id'],
        filters: [{ key: 'fs', value: false }]
      }
    },
    {
      label: t('compliant'),
      value: overview.compliant,
      config: {
        columns: ['id'],
        filters: [{ key: 'fs', value: false }]
      }
    },
    {
      label: t('average_cycle_time_in_days'),
      value: overview.avgCycleTime
    },
    {
      label: t('MTTA'),
      value: overview.mtta
    }
  ];
  const accentColors = ['#2563EB', '#16A34A', '#0284C7', '#EA580C', '#6366F1'];

  return (
    <AnalyticsCard
      title={t('the_numbers')}
      height={210}
      description="compliant_wo_description"
    >
      <Stack sx={{ height: '100%', justifyContent: 'center' }}>
        {loading.overview ? (
          <Loading />
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(5, minmax(0, 1fr))'
              },
              gap: 1.5,
              width: '100%'
            }}
          >
            {datas.map((data, idx) => (
              <Box
                key={data.label}
                onClick={() =>
                  data.config &&
                  handleOpenModal(
                    data.config.columns,
                    data.config.filters,
                    t('the_numbers')
                  )
                }
                sx={{
                  p: 1.5,
                  borderRadius: '10px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderTop: `3px solid ${accentColors[idx % accentColors.length]}`,
                  cursor: data.config ? 'pointer' : 'default',
                  transition: 'all 0.15s ease',
                  '&:hover': data.config
                    ? {
                        backgroundColor: '#EFF6FF',
                        borderColor: '#BFDBFE'
                      }
                    : undefined
                }}
              >
                <Typography
                  variant="h2"
                  sx={{
                    fontFamily: '"JetBrains Mono", monospace',
                    fontWeight: 700,
                    fontSize: '1.5rem',
                    color: '#0F172A',
                    mb: 0.5
                  }}
                >
                  {data.value}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    color: '#64748B',
                    lineHeight: 1.25
                  }}
                >
                  {data.label}
                </Typography>
              </Box>
            ))}
          </Box>
        )}
      </Stack>
    </AnalyticsCard>
  );
}

export default Overview;
