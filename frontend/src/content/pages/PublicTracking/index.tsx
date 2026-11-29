import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Grid,
  Paper,
  Rating,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Typography
} from '@mui/material';
import DirectionsCarTwoToneIcon from '@mui/icons-material/DirectionsCarTwoTone';
import PhoneTwoToneIcon from '@mui/icons-material/PhoneTwoTone';
import RefreshTwoToneIcon from '@mui/icons-material/RefreshTwoTone';
import LocationOnTwoToneIcon from '@mui/icons-material/LocationOnTwoTone';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiUrl } from '../../../config';
import { PublicTrackingData } from '../../../models/owns/marketplace';
import InteractiveGeoMap, { GeoMapMarker } from '../../../components/InteractiveGeoMap';

const TRACKING_STEPS = [
  'trk_step_assigned',
  'trk_step_en_route',
  'trk_step_arrived',
  'trk_step_working',
  'trk_step_completed'
];

export default function PublicTracking() {
  const { t }: { t: any } = useTranslation();
  const { trackingToken } = useParams<{ trackingToken: string }>();
  const [data, setData] = useState<PublicTrackingData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTracking = (silent = false) => {
    if (!trackingToken) return;
    if (!silent) setLoading(true);
    fetch(`${apiUrl}public/tracking/${encodeURIComponent(trackingToken)}`, {
      headers: { Accept: 'application/json' }
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(t('trk_not_found'));
        }
        return res.json();
      })
      .then((dto: PublicTrackingData) => {
        setData(dto);
        setError(null);
      })
      .catch((err: any) => {
        if (!silent) setError(err?.message || t('trk_not_found'));
      })
      .finally(() => {
        if (!silent) setLoading(false);
      });
  };

  useEffect(() => {
    fetchTracking(false);
    const interval = setInterval(() => fetchTracking(true), 5000);
    return () => clearInterval(interval);
  }, [trackingToken]);

  const markers: GeoMapMarker[] = [];
  if (data?.destinationLat != null && data?.destinationLng != null) {
    markers.push({
      id: 'dest',
      lat: data.destinationLat,
      lng: data.destinationLng,
      label: data.address || t('trk_destination'),
      color: '#d32f2f',
      kind: 'destination'
    });
  }
  if (data?.currentLat != null && data?.currentLng != null) {
    markers.push({
      id: 'tech',
      lat: data.currentLat,
      lng: data.currentLng,
      label: data.technicianName || t('mkt_technician'),
      subLabel:
        data.estimatedArrivalMinutes != null
          ? `ETA ${data.estimatedArrivalMinutes} min`
          : undefined,
      color: '#1976d2',
      kind: 'technician',
      pulse: true
    });
  }

  const routePoints = [
    ...(data?.trail || []).map((p) => ({ lat: p.latitude, lng: p.longitude })),
    ...(data?.destinationLat != null && data?.destinationLng != null
      ? [{ lat: data.destinationLat, lng: data.destinationLng }]
      : [])
  ];

  return (
    <>
      <Helmet>
        <title>{data ? `${data.workOrderCustomId} | ${t('trk_title')}` : t('trk_title')}</title>
      </Helmet>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 3 }}>
        <Container maxWidth="md">
          {loading ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <CircularProgress />
            </Box>
          ) : error || !data ? (
            <Alert severity="error">{error || t('trk_not_found')}</Alert>
          ) : (
            <Stack spacing={2.5}>
              <Paper sx={{ p: 2.5 }}>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  justifyContent="space-between"
                  alignItems={{ xs: 'flex-start', sm: 'center' }}
                  spacing={2}
                >
                  <Box>
                    <Typography variant="overline" color="primary" fontWeight={700}>
                      {data.workOrderCustomId} · {t('trk_live_badge')}
                    </Typography>
                    <Typography variant="h3" fontWeight={800}>
                      {data.title}
                    </Typography>
                    {data.address && (
                      <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.5 }}>
                        <LocationOnTwoToneIcon fontSize="small" color="error" />
                        <Typography variant="body2" color="text.secondary">
                          {data.address}
                        </Typography>
                      </Stack>
                    )}
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {data.estimatedArrivalMinutes != null && (
                      <Chip
                        icon={<DirectionsCarTwoToneIcon />}
                        color="primary"
                        label={`${t('trk_eta')}: ${data.estimatedArrivalMinutes} min`}
                        sx={{ fontWeight: 700 }}
                      />
                    )}
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<RefreshTwoToneIcon />}
                      onClick={() => fetchTracking(false)}
                    >
                      {t('refresh')}
                    </Button>
                  </Stack>
                </Stack>

                <Box sx={{ mt: 3 }}>
                  <Stepper activeStep={data.progressStep} alternativeLabel>
                    {TRACKING_STEPS.map((key) => (
                      <Step key={key}>
                        <StepLabel>{t(key)}</StepLabel>
                      </Step>
                    ))}
                  </Stepper>
                </Box>
              </Paper>

              <InteractiveGeoMap
                markers={markers}
                centerLat={data.currentLat ?? data.destinationLat ?? 18.4861}
                centerLng={data.currentLng ?? data.destinationLng ?? -69.9312}
                routePoints={routePoints}
                height={380}
              />

              <Card>
                <CardContent>
                  <Grid container spacing={2} alignItems="center">
                    <Grid item>
                      <Avatar
                        src={data.technicianImageUrl || undefined}
                        sx={{ width: 56, height: 56 }}
                      >
                        {(data.technicianName || 'T')[0]}
                      </Avatar>
                    </Grid>
                    <Grid item xs>
                      <Typography variant="h5" fontWeight={700}>
                        {data.technicianName || t('trk_pending_assign')}
                      </Typography>
                      {data.technicianRating != null && (
                        <Rating
                          value={data.technicianRating}
                          precision={0.1}
                          size="small"
                          readOnly
                        />
                      )}
                      <Stack direction="row" spacing={1} sx={{ mt: 0.5 }} flexWrap="wrap">
                        {data.technicianSpecialties.map((s) => (
                          <Chip key={s} label={s} size="small" variant="outlined" />
                        ))}
                        {data.distanceRemainingKm != null && (
                          <Chip
                            size="small"
                            color="info"
                            label={`${data.distanceRemainingKm} km`}
                          />
                        )}
                      </Stack>
                    </Grid>
                    {data.technicianPhone && (
                      <Grid item>
                        <Button
                          variant="contained"
                          startIcon={<PhoneTwoToneIcon />}
                          href={`tel:${data.technicianPhone}`}
                        >
                          {data.technicianPhone}
                        </Button>
                      </Grid>
                    )}
                  </Grid>
                </CardContent>
              </Card>
            </Stack>
          )}
        </Container>
      </Box>
    </>
  );
}
