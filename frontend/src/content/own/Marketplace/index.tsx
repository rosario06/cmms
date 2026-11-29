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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  MenuItem,
  Rating,
  Stack,
  Switch,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import StorefrontTwoToneIcon from '@mui/icons-material/StorefrontTwoTone';
import VerifiedTwoToneIcon from '@mui/icons-material/VerifiedTwoTone';
import MyLocationTwoToneIcon from '@mui/icons-material/MyLocationTwoTone';
import MapTwoToneIcon from '@mui/icons-material/MapTwoTone';
import ViewListTwoToneIcon from '@mui/icons-material/ViewListTwoTone';
import ViewSidebarTwoToneIcon from '@mui/icons-material/ViewSidebarTwoTone';
import AutoFixHighTwoToneIcon from '@mui/icons-material/AutoFixHighTwoTone';
import ArrowBackTwoToneIcon from '@mui/icons-material/ArrowBackTwoTone';
import GpsFixedTwoToneIcon from '@mui/icons-material/GpsFixedTwoTone';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from '../../../store';
import useAuth from '../../../hooks/useAuth';
import { CustomSnackBarContext } from '../../../contexts/CustomSnackBarContext';
import {
  createMarketplaceOrder,
  getCompanyTechnicianProfiles,
  getMyTechnicianProfile,
  searchMarketplaceTechnicians,
  updateMyTechnicianProfile,
  updateTechnicianProfileByAdmin
} from '../../../slices/marketplace';
import {
  TechnicianAvailability,
  TechnicianProfile
} from '../../../models/owns/marketplace';
import { Priority } from '../../../models/owns/workOrder';
import InteractiveGeoMap, { GeoMapMarker } from '../../../components/InteractiveGeoMap';
import { getErrorMessage } from '../../../utils/api';

const SPECIALTIES = [
  'HVAC',
  'ELECTRICIDAD',
  'PLOMERIA',
  'REFRIGERACION',
  'MECANICA',
  'IT'
];

interface MarketplacePageProps {
  portalMode?: boolean;
}

export default function MarketplacePage({ portalMode = false }: MarketplacePageProps) {
  const { t }: { t: any } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, hasViewPermission } = useAuth();
  const { showSnackBar } = useContext(CustomSnackBarContext);

  const { technicians, myProfile, companyProfiles, loading } = useSelector(
    (state) => state.marketplace
  );

  const isPortalRole = portalMode || user?.role?.code === 'CUSTOMER_PORTAL';
  const [tab, setTab] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'DUAL' | 'LIST' | 'MAP'>('DUAL');
  const [specialty, setSpecialty] = useState<string>('');
  const [sortBy, setSortBy] = useState<'DISTANCE' | 'RATING' | 'PRICE'>('DISTANCE');
  const [lat, setLat] = useState<number>(18.4861);
  const [lng, setLng] = useState<number>(-69.9312);
  const [selectedTechId, setSelectedTechId] = useState<number | null>(null);

  // Request / Assign modal state
  const [assignTarget, setAssignTarget] = useState<TechnicianProfile | null>(null);
  const [openOrderDialog, setOpenOrderDialog] = useState<boolean>(false);
  const [orderTitle, setOrderTitle] = useState<string>('');
  const [orderDesc, setOrderDesc] = useState<string>('');
  const [orderPriority, setOrderPriority] = useState<Priority>('MEDIUM');
  const [orderAddress, setOrderAddress] = useState<string>('');
  const [orderAmount, setOrderAmount] = useState<string>('');
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);

  // My Profile state
  const [availability, setAvailability] = useState<TechnicianAvailability>('ONLINE');
  const [hourlyRate, setHourlyRate] = useState<string>('1500');
  const [radiusKm, setRadiusKm] = useState<string>('25');
  const [profileSpecs, setProfileSpecs] = useState<string[]>(['HVAC']);
  const [profileLat, setProfileLat] = useState<string>('18.4861');
  const [profileLng, setProfileLng] = useState<string>('-69.9312');
  const [profileBio, setProfileBio] = useState<string>('');
  const [savingProfile, setSavingProfile] = useState<boolean>(false);

  const runSearch = (searchLat = lat, searchLng = lng) => {
    dispatch(
      searchMarketplaceTechnicians({
        lat: searchLat,
        lng: searchLng,
        specialty: specialty || undefined,
        sortBy
      })
    ).catch((err) => showSnackBar(getErrorMessage(err), 'error'));
  };

  useEffect(() => {
    runSearch();
  }, [specialty, sortBy]);

  useEffect(() => {
    if (tab === 1 && !isPortalRole) {
      dispatch(getMyTechnicianProfile()).then((p) => {
        if (p) {
          setAvailability(p.availabilityStatus);
          setHourlyRate(String(p.hourlyRate ?? 1500));
          setRadiusKm(String(p.serviceRadiusKm ?? 25));
          setProfileSpecs(p.specialties?.length ? p.specialties : []);
          setProfileLat(p.currentLat != null ? String(p.currentLat) : '18.4861');
          setProfileLng(p.currentLng != null ? String(p.currentLng) : '-69.9312');
          setProfileBio(p.bio || '');
        }
      });
      if (hasViewPermission('SETTINGS' as any)) {
        dispatch(getCompanyTechnicianProfiles()).catch(() => {});
      }
    }
  }, [tab, isPortalRole]);

  const useBrowserGps = (forProfile: boolean) => {
    if (!navigator.geolocation) {
      showSnackBar(t('mkt_gps_unavailable'), 'warning');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = +pos.coords.latitude.toFixed(6);
        const nextLng = +pos.coords.longitude.toFixed(6);
        if (forProfile) {
          setProfileLat(String(nextLat));
          setProfileLng(String(nextLng));
        } else {
          setLat(nextLat);
          setLng(nextLng);
          runSearch(nextLat, nextLng);
        }
      },
      () => showSnackBar(t('mkt_gps_unavailable'), 'warning'),
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  const handleOpenRequestModal = (tech: TechnicianProfile | null) => {
    setAssignTarget(tech);
    setOrderTitle(
      tech ? `${t('mkt_service_with')} ${tech.fullName}` : t('mkt_smart_request_default')
    );
    setOrderAmount(
      tech && tech.hourlyRate > 0 ? String(tech.hourlyRate * 2) : '3000'
    );
    setOpenOrderDialog(true);
  };

  const handleCreateOrder = async () => {
    if (!orderTitle.trim()) {
      showSnackBar(t('required_title'), 'error');
      return;
    }
    setSubmittingOrder(true);
    try {
      const created = await createMarketplaceOrder({
        title: orderTitle.trim(),
        description: orderDesc.trim() || undefined,
        priority: orderPriority,
        technicianProfileId: assignTarget?.id,
        latitude: lat,
        longitude: lng,
        address: orderAddress.trim() || undefined,
        estimatedAmount: orderAmount ? Number(orderAmount) : undefined
      });
      showSnackBar(t('mkt_order_assigned_success'), 'success');
      setOpenOrderDialog(false);
      setOrderTitle('');
      setOrderDesc('');
      setOrderAddress('');
      if (created?.trackingToken) {
        navigate(`/track/${created.trackingToken}`);
      }
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      await dispatch(
        updateMyTechnicianProfile({
          availabilityStatus: availability,
          hourlyRate: Number(hourlyRate) || 0,
          serviceRadiusKm: Number(radiusKm) || 25,
          specialties: profileSpecs,
          currentLat: Number(profileLat) || 18.4861,
          currentLng: Number(profileLng) || -69.9312,
          bio: profileBio.trim()
        })
      );
      showSnackBar(t('changes_saved_success'), 'success');
      runSearch();
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleSpec = (spec: string) => {
    setProfileSpecs((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  const mapMarkers: GeoMapMarker[] = [
    {
      id: 'client-center',
      lat,
      lng,
      label: t('mkt_your_location'),
      color: '#1976d2',
      kind: 'destination'
    },
    ...technicians
      .filter((tItem) => tItem.currentLat != null && tItem.currentLng != null)
      .map((tech) => ({
        id: tech.id,
        lat: tech.currentLat as number,
        lng: tech.currentLng as number,
        label: tech.fullName,
        subLabel:
          tech.distanceKm != null
            ? `${tech.distanceKm} km · ${tech.estimatedArrivalMinutes ?? '-'} min`
            : `$${tech.hourlyRate}/h`,
        color:
          tech.availabilityStatus === 'ONLINE' ? '#2e7d32' : '#ed6c02',
        kind: 'technician' as const,
        pulse: selectedTechId === tech.id
      }))
  ];

  return (
    <>
      <Helmet>
        <title>{t('mkt_title')}</title>
      </Helmet>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
          sx={{ mb: 3 }}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <StorefrontTwoToneIcon color="primary" fontSize="large" />
              <Typography variant="h2">{t('mkt_title')}</Typography>
            </Stack>
            <Typography variant="subtitle1" color="text.secondary">
              {t('mkt_subtitle')}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {isPortalRole && (
              <Button
                variant="outlined"
                startIcon={<ArrowBackTwoToneIcon />}
                onClick={() => navigate('/portal')}
              >
                {t('portal_title')}
              </Button>
            )}
            <Button
              variant="contained"
              color="secondary"
              startIcon={<AutoFixHighTwoToneIcon />}
              onClick={() => handleOpenRequestModal(null)}
            >
              {t('mkt_smart_assign_btn')}
            </Button>
          </Stack>
        </Stack>

        {!isPortalRole && (
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label={t('mkt_directory_tab')} />
            <Tab label={t('mkt_my_profile_tab')} />
          </Tabs>
        )}

        {(tab === 0 || isPortalRole) && (
          <Stack spacing={2.5}>
            {/* Filters bar */}
            <Card>
              <CardContent>
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} md={4}>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" gap={0.75}>
                      <Chip
                        label={t('all')}
                        color={!specialty ? 'primary' : 'default'}
                        onClick={() => setSpecialty('')}
                      />
                      {SPECIALTIES.map((s) => (
                        <Chip
                          key={s}
                          label={s}
                          color={specialty === s ? 'primary' : 'default'}
                          onClick={() => setSpecialty(specialty === s ? '' : s)}
                        />
                      ))}
                    </Stack>
                  </Grid>
                  <Grid item xs={6} md={2}>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      label={t('mkt_sort_by')}
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                    >
                      <MenuItem value="DISTANCE">{t('mkt_sort_distance')}</MenuItem>
                      <MenuItem value="RATING">{t('mkt_sort_rating')}</MenuItem>
                      <MenuItem value="PRICE">{t('mkt_sort_price')}</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid item xs={6} md={3}>
                    <Stack direction="row" spacing={1}>
                      <TextField
                        size="small"
                        label="Lat"
                        value={lat}
                        onChange={(e) => setLat(Number(e.target.value))}
                        type="number"
                      />
                      <TextField
                        size="small"
                        label="Lng"
                        value={lng}
                        onChange={(e) => setLng(Number(e.target.value))}
                        type="number"
                      />
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => useBrowserGps(false)}
                        title={t('mkt_use_my_gps')}
                      >
                        <MyLocationTwoToneIcon fontSize="small" />
                      </Button>
                    </Stack>
                  </Grid>
                  <Grid item xs={12} md={3} sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <ToggleButtonGroup
                      size="small"
                      exclusive
                      value={viewMode}
                      onChange={(_, val) => val && setViewMode(val)}
                    >
                      <ToggleButton value="DUAL">
                        <ViewSidebarTwoToneIcon fontSize="small" sx={{ mr: 0.5 }} />
                        {t('mkt_view_dual')}
                      </ToggleButton>
                      <ToggleButton value="LIST">
                        <ViewListTwoToneIcon fontSize="small" sx={{ mr: 0.5 }} />
                        {t('mkt_view_list')}
                      </ToggleButton>
                      <ToggleButton value="MAP">
                        <MapTwoToneIcon fontSize="small" sx={{ mr: 0.5 }} />
                        {t('mkt_view_map')}
                      </ToggleButton>
                    </ToggleButtonGroup>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            {loading ? (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <CircularProgress />
              </Box>
            ) : technicians.length === 0 ? (
              <Alert severity="info">{t('mkt_no_technicians')}</Alert>
            ) : (
              <Grid container spacing={2.5}>
                {viewMode !== 'MAP' && (
                  <Grid item xs={12} lg={viewMode === 'DUAL' ? 7 : 12}>
                    <Grid container spacing={2}>
                      {technicians.map((tech) => (
                        <Grid item xs={12} sm={6} key={tech.id}>
                          <Card
                            onClick={() => setSelectedTechId(tech.id)}
                            sx={{
                              height: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              border: '2px solid',
                              borderColor:
                                selectedTechId === tech.id
                                  ? 'primary.main'
                                  : 'transparent',
                              cursor: 'pointer'
                            }}
                          >
                            <CardContent sx={{ flexGrow: 1 }}>
                              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                                <Avatar src={tech.imageUrl || undefined}>
                                  {(tech.fullName || 'T')[0]}
                                </Avatar>
                                <Box sx={{ flexGrow: 1 }}>
                                  <Stack direction="row" spacing={0.5} alignItems="center">
                                    <Typography variant="h5" fontWeight={700}>
                                      {tech.fullName}
                                    </Typography>
                                    {tech.marketplaceVerified && (
                                      <VerifiedTwoToneIcon color="primary" fontSize="small" />
                                    )}
                                  </Stack>
                                  <Stack direction="row" spacing={1} alignItems="center">
                                    <Rating
                                      value={tech.averageRating}
                                      precision={0.1}
                                      size="small"
                                      readOnly
                                    />
                                    <Typography variant="caption" color="text.secondary">
                                      ({tech.completedJobsCount} {t('mkt_jobs')})
                                    </Typography>
                                  </Stack>
                                </Box>
                                <Chip
                                  size="small"
                                  color={
                                    tech.availabilityStatus === 'ONLINE'
                                      ? 'success'
                                      : 'warning'
                                  }
                                  label={t(`mkt_avail_${tech.availabilityStatus}`)}
                                />
                              </Stack>

                              {tech.bio && (
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  sx={{ mb: 1.5 }}
                                >
                                  {tech.bio}
                                </Typography>
                              )}

                              <Stack direction="row" spacing={0.5} flexWrap="wrap" gap={0.5} sx={{ mb: 1.5 }}>
                                {(tech.specialties || []).map((s) => (
                                  <Chip key={s} label={s} size="small" variant="outlined" />
                                ))}
                              </Stack>

                              <Divider sx={{ my: 1 }} />

                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                              >
                                <Box>
                                  <Typography variant="subtitle2" fontWeight={700}>
                                    ${tech.hourlyRate.toLocaleString()} / h
                                  </Typography>
                                  {tech.distanceKm != null && (
                                    <Typography variant="caption" color="text.secondary">
                                      {tech.distanceKm} km · ETA ~{tech.estimatedArrivalMinutes ?? '-'} min
                                    </Typography>
                                  )}
                                </Box>
                                <Button
                                  size="small"
                                  variant="contained"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenRequestModal(tech);
                                  }}
                                >
                                  {t('mkt_request_assign')}
                                </Button>
                              </Stack>
                            </CardContent>
                          </Card>
                        </Grid>
                      ))}
                    </Grid>
                  </Grid>
                )}

                {viewMode !== 'LIST' && (
                  <Grid item xs={12} lg={viewMode === 'DUAL' ? 5 : 12}>
                    <InteractiveGeoMap
                      markers={mapMarkers}
                      centerLat={lat}
                      centerLng={lng}
                      selectedId={selectedTechId}
                      onSelectMarker={(m) => {
                        if (typeof m.id === 'number') setSelectedTechId(m.id);
                      }}
                      height={viewMode === 'MAP' ? 520 : 480}
                    />
                  </Grid>
                )}
              </Grid>
            )}
          </Stack>
        )}

        {tab === 1 && !isPortalRole && (
          <Stack spacing={3}>
            <Card>
              <CardContent>
                <Typography variant="h4" gutterBottom>
                  {t('mkt_my_profile_tab')}
                </Typography>
                <Grid container spacing={2} sx={{ mt: 0.5 }}>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      select
                      fullWidth
                      label={t('mkt_availability')}
                      value={availability}
                      onChange={(e) =>
                        setAvailability(e.target.value as TechnicianAvailability)
                      }
                    >
                      <MenuItem value="ONLINE">{t('mkt_avail_ONLINE')}</MenuItem>
                      <MenuItem value="BUSY">{t('mkt_avail_BUSY')}</MenuItem>
                      <MenuItem value="OFFLINE">{t('mkt_avail_OFFLINE')}</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      type="number"
                      label={t('hourly_rate')}
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      type="number"
                      label={t('mkt_service_radius_km')}
                      value={radiusKm}
                      onChange={(e) => setRadiusKm(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <Typography variant="subtitle2" gutterBottom>
                      {t('mkt_specialties')}
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" gap={1}>
                      {SPECIALTIES.map((s) => (
                        <Chip
                          key={s}
                          label={s}
                          color={profileSpecs.includes(s) ? 'primary' : 'default'}
                          onClick={() => toggleSpec(s)}
                        />
                      ))}
                    </Stack>
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      type="number"
                      label={t('latitude')}
                      value={profileLat}
                      onChange={(e) => setProfileLat(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4}>
                    <TextField
                      fullWidth
                      type="number"
                      label={t('longitude')}
                      value={profileLng}
                      onChange={(e) => setProfileLng(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12} sm={4} sx={{ display: 'flex', alignItems: 'center' }}>
                    <Button
                      variant="outlined"
                      startIcon={<GpsFixedTwoToneIcon />}
                      onClick={() => useBrowserGps(true)}
                      fullWidth
                    >
                      {t('mkt_use_my_gps')}
                    </Button>
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      multiline
                      rows={3}
                      label={t('mkt_bio')}
                      value={profileBio}
                      onChange={(e) => setProfileBio(e.target.value)}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <Button
                      variant="contained"
                      onClick={handleSaveProfile}
                      disabled={savingProfile}
                    >
                      {t('save')}
                    </Button>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>

            {companyProfiles.length > 0 && (
              <Card>
                <CardContent>
                  <Typography variant="h4" gutterBottom>
                    {t('mkt_company_roster')}
                  </Typography>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>{t('name')}</TableCell>
                        <TableCell>{t('mkt_availability')}</TableCell>
                        <TableCell>{t('hourly_rate')}</TableCell>
                        <TableCell>{t('mkt_verified')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {companyProfiles.map((cp) => (
                        <TableRow key={cp.id}>
                          <TableCell>{cp.fullName}</TableCell>
                          <TableCell>{t(`mkt_avail_${cp.availabilityStatus}`)}</TableCell>
                          <TableCell>${cp.hourlyRate}</TableCell>
                          <TableCell>
                            <Switch
                              checked={cp.marketplaceVerified}
                              onChange={(_, checked) =>
                                dispatch(
                                  updateTechnicianProfileByAdmin(cp.userId, {
                                    marketplaceVerified: checked
                                  })
                                )
                              }
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </Stack>
        )}

        {/* Request / Assign Modal */}
        <Dialog
          open={openOrderDialog}
          onClose={() => setOpenOrderDialog(false)}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>
            {assignTarget
              ? `${t('mkt_request_assign')}: ${assignTarget.fullName}`
              : t('mkt_smart_assign_btn')}
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField
                label={t('title')}
                value={orderTitle}
                onChange={(e) => setOrderTitle(e.target.value)}
                required
                fullWidth
              />
              <TextField
                label={t('description')}
                value={orderDesc}
                onChange={(e) => setOrderDesc(e.target.value)}
                multiline
                rows={3}
                fullWidth
              />
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <TextField
                    select
                    label={t('priority')}
                    value={orderPriority}
                    onChange={(e) => setOrderPriority(e.target.value as Priority)}
                    fullWidth
                  >
                    <MenuItem value="LOW">{t('LOW')}</MenuItem>
                    <MenuItem value="MEDIUM">{t('MEDIUM')}</MenuItem>
                    <MenuItem value="HIGH">{t('HIGH')}</MenuItem>
                  </TextField>
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    label={t('approval_estimated_amount')}
                    type="number"
                    value={orderAmount}
                    onChange={(e) => setOrderAmount(e.target.value)}
                    fullWidth
                  />
                </Grid>
              </Grid>
              <TextField
                label={t('address')}
                value={orderAddress}
                onChange={(e) => setOrderAddress(e.target.value)}
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpenOrderDialog(false)}>{t('cancel')}</Button>
            <Button
              variant="contained"
              onClick={handleCreateOrder}
              disabled={submittingOrder}
            >
              {t('submit')}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </>
  );
}
