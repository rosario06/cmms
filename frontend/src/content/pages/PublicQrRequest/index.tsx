import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from '@mui/material';
import CheckCircleTwoToneIcon from '@mui/icons-material/CheckCircleTwoTone';
import LockTwoToneIcon from '@mui/icons-material/LockTwoTone';
import PhotoCameraTwoToneIcon from '@mui/icons-material/PhotoCameraTwoTone';
import PrecisionManufacturingTwoToneIcon from '@mui/icons-material/PrecisionManufacturingTwoTone';
import LocationOnTwoToneIcon from '@mui/icons-material/LocationOnTwoTone';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import SearchTwoToneIcon from '@mui/icons-material/SearchTwoTone';
import ArrowBackTwoToneIcon from '@mui/icons-material/ArrowBackTwoTone';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiUrl } from '../../../config';
import useAuth from '../../../hooks/useAuth';
import { Priority } from '../../../models/owns/workOrder';
import {
  PublicAssetQrDTO,
  PublicQrRequestResponseDTO,
  PublicQrTicketStatusDTO
} from '../../../models/owns/publicQr';

const PRIORITIES: Priority[] = ['NONE', 'LOW', 'MEDIUM', 'HIGH'];

export default function PublicQrRequest() {
  const { t }: { t: any } = useTranslation();
  const { qrCode } = useParams<{ qrCode: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();

  const [asset, setAsset] = useState<PublicAssetQrDTO | null>(null);
  const [loadingAsset, setLoadingAsset] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [reporterName, setReporterName] = useState<string>('');
  const [reporterEmail, setReporterEmail] = useState<string>('');
  const [reporterPhone, setReporterPhone] = useState<string>('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] =
    useState<PublicQrRequestResponseDTO | null>(null);
  const [ticketStatus, setTicketStatus] =
    useState<PublicQrTicketStatusDTO | null>(null);
  const [checkingStatus, setCheckingStatus] = useState<boolean>(false);

  useEffect(() => {
    if (isAuthenticated && user) {
      setReporterName((prev) =>
        prev || `${user.firstName || ''} ${user.lastName || ''}`.trim()
      );
      setReporterEmail((prev) => prev || user.email || '');
      setReporterPhone((prev) => prev || user.phone || '');
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    const urls = photos.map((file) => URL.createObjectURL(file));
    setPhotoPreviews(urls);
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [photos]);

  useEffect(() => {
    if (!qrCode) return;
    let active = true;
    setLoadingAsset(true);
    setLoadError(null);
    fetch(`${apiUrl}public/assets/qr/${encodeURIComponent(qrCode)}`, {
      headers: { Accept: 'application/json' }
    })
      .then(async (res) => {
        if (!res.ok) {
          const errBody = await res.json().catch(() => null);
          throw new Error(errBody?.message || t('qr_asset_not_found'));
        }
        return res.json();
      })
      .then((data: PublicAssetQrDTO) => {
        if (active) setAsset(data);
      })
      .catch((err: any) => {
        if (active) setLoadError(err?.message || t('qr_asset_not_found'));
      })
      .finally(() => {
        if (active) setLoadingAsset(false);
      });
    return () => {
      active = false;
    };
  }, [qrCode]);

  const handlePhotoChange = (filesList: FileList | null) => {
    if (!filesList || filesList.length === 0) return;
    setPhotos((prev) => [...prev, ...Array.from(filesList)]);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: 'application/json'
    };
    const token = isAuthenticated ? localStorage.getItem('accessToken') : null;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!asset) return;
    if (!title.trim()) {
      setSubmitError(t('required_title'));
      return;
    }
    if (!isAuthenticated && !reporterName.trim()) {
      setSubmitError(t('qr_reporter_name_required'));
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    try {
      let fileIds: number[] = [];
      if (photos.length > 0) {
        const formData = new FormData();
        photos.forEach((p) => formData.append('files', p));
        const uploadRes = await fetch(
          `${apiUrl}public/requests/qr/${encodeURIComponent(
            asset.publicQrCode
          )}/files`,
          {
            method: 'POST',
            body: formData
          }
        );
        if (uploadRes.ok) {
          const uploadedFiles = await uploadRes.json();
          fileIds = (uploadedFiles || []).map((f: any) => f.id);
        }
      }

      const payload = {
        qrCode: asset.publicQrCode,
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        reporterName: reporterName.trim() || undefined,
        reporterEmail: reporterEmail.trim() || undefined,
        reporterPhone: reporterPhone.trim() || undefined,
        fileIds
      };

      const doSubmit = (withAuth: boolean) =>
        fetch(`${apiUrl}public/requests/from-qr`, {
          method: 'POST',
          headers: {
            ...(withAuth ? buildAuthHeaders() : { Accept: 'application/json' }),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });

      let response = await doSubmit(true);
      if ((response.status === 401 || response.status === 403) && !isAuthenticated) {
        response = await doSubmit(false);
      }
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message || t('qr_submit_error'));
      }
      const created: PublicQrRequestResponseDTO = await response.json();
      setCreatedTicket(created);
    } catch (err: any) {
      setSubmitError(err?.message || t('qr_submit_error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckTicketStatus = async () => {
    if (!createdTicket?.customId) return;
    setCheckingStatus(true);
    try {
      const res = await fetch(
        `${apiUrl}public/requests/status/${encodeURIComponent(
          createdTicket.customId
        )}`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        setTicketStatus(await res.json());
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const resetForm = () => {
    setCreatedTicket(null);
    setTicketStatus(null);
    setTitle('');
    setDescription('');
    setPriority('MEDIUM');
    setPhotos([]);
    setSubmitError(null);
  };

  return (
    <>
      <Helmet>
        <title>{asset ? `${asset.name} | ${t('qr_report_title')}` : t('qr_report_title')}</title>
      </Helmet>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: { xs: 2, sm: 4 } }}>
        <Container maxWidth="sm">
          <Stack spacing={2.5}>
            <Box textAlign="center">
              <Typography variant="h3" fontWeight={800}>
                {t('qr_report_title')}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t('qr_report_subtitle')}
              </Typography>
            </Box>

            {loadingAsset ? (
              <Card>
                <CardContent sx={{ py: 6, textAlign: 'center' }}>
                  <CircularProgress />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                    {t('qr_loading_asset')}
                  </Typography>
                </CardContent>
              </Card>
            ) : loadError || !asset ? (
              <Card>
                <CardContent>
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {loadError || t('qr_asset_not_found')}
                  </Alert>
                  {isAuthenticated && (
                    <Button
                      fullWidth
                      variant="outlined"
                      startIcon={<ArrowBackTwoToneIcon />}
                      onClick={() => navigate('/portal')}
                    >
                      {t('portal_title')}
                    </Button>
                  )}
                </CardContent>
              </Card>
            ) : (
              <>
                <Paper
                  elevation={0}
                  sx={{
                    p: 2.5,
                    border: '2px solid',
                    borderColor: 'primary.light',
                    borderRadius: 2,
                    bgcolor: 'action.hover'
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    sx={{ mb: 1 }}
                  >
                    <Stack direction="row" spacing={1} alignItems="center">
                      <PrecisionManufacturingTwoToneIcon color="primary" />
                      <Typography variant="overline" color="primary" fontWeight={700}>
                        {t('qr_locked_equipment')}
                      </Typography>
                    </Stack>
                    <Chip
                      icon={<LockTwoToneIcon fontSize="small" />}
                      label={asset.publicQrCode}
                      size="small"
                      color="primary"
                      variant="outlined"
                    />
                  </Stack>

                  <Typography variant="h4" fontWeight={700} gutterBottom>
                    {asset.name}
                  </Typography>

                  {(asset.locationHierarchy || asset.locationName) && (
                    <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ mb: 1 }}>
                      <LocationOnTwoToneIcon fontSize="small" color="action" sx={{ mt: 0.2 }} />
                      <Typography variant="body2" color="text.primary" fontWeight={600}>
                        {asset.locationHierarchy || asset.locationName}
                      </Typography>
                    </Stack>
                  )}

                  <Stack direction="row" spacing={1} flexWrap="wrap" gap={1} sx={{ mt: 1 }}>
                    {asset.model && (
                      <Chip size="small" label={`${t('model')}: ${asset.model}`} />
                    )}
                    {asset.serialNumber && (
                      <Chip
                        size="small"
                        label={`${t('serial_number')}: ${asset.serialNumber}`}
                      />
                    )}
                    {asset.categoryName && (
                      <Chip size="small" label={asset.categoryName} />
                    )}
                    {asset.companyName && (
                      <Chip size="small" variant="outlined" label={asset.companyName} />
                    )}
                  </Stack>
                </Paper>

                {createdTicket ? (
                  <Card>
                    <CardContent sx={{ textAlign: 'center', py: 4 }}>
                      <CheckCircleTwoToneIcon
                        color="success"
                        sx={{ fontSize: 64, mb: 1 }}
                      />
                      <Typography variant="h4" fontWeight={700} gutterBottom>
                        {t('qr_ticket_created_title')}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        {t('qr_ticket_created_subtitle')}
                      </Typography>

                      <Paper
                        variant="outlined"
                        sx={{
                          p: 2,
                          mb: 2,
                          display: 'inline-block',
                          minWidth: 220,
                          bgcolor: 'background.default'
                        }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {t('qr_ticket_number')}
                        </Typography>
                        <Typography
                          variant="h3"
                          fontWeight={800}
                          color="primary.main"
                          sx={{ fontFamily: 'monospace' }}
                        >
                          {createdTicket.customId}
                        </Typography>
                      </Paper>

                      {createdTicket.approvalStatus === 'PENDING' && (
                        <Alert severity="info" sx={{ mb: 2, textAlign: 'left' }}>
                          {t('approval_status_PENDING')}
                        </Alert>
                      )}

                      {ticketStatus && (
                        <Alert severity="success" sx={{ mb: 2, textAlign: 'left' }}>
                          <Typography variant="subtitle2" fontWeight={700}>
                            {ticketStatus.customId} — {ticketStatus.title}
                          </Typography>
                          <Typography variant="body2">
                            {t('status')}:{' '}
                            {ticketStatus.workOrderCustomId
                              ? `${ticketStatus.workOrderCustomId} (${ticketStatus.workOrderStatus})`
                              : ticketStatus.approvalStatus
                              ? t(`approval_status_${ticketStatus.approvalStatus}`)
                              : ticketStatus.cancelled
                              ? t('cancelled')
                              : t('pending')}
                          </Typography>
                        </Alert>
                      )}

                      <Stack spacing={1.5} sx={{ mt: 2 }}>
                        <Button
                          variant="contained"
                          startIcon={<SearchTwoToneIcon />}
                          onClick={handleCheckTicketStatus}
                          disabled={checkingStatus}
                        >
                          {t('qr_check_status')}
                        </Button>
                        {isAuthenticated && (
                          <Button
                            variant="outlined"
                            onClick={() => navigate('/portal')}
                          >
                            {t('portal_title')}
                          </Button>
                        )}
                        <Button variant="text" onClick={resetForm}>
                          {t('qr_report_another')}
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                ) : (
                  <Card component="form" onSubmit={handleSubmit}>
                    <CardContent>
                      <Stack spacing={2.5}>
                        {submitError && (
                          <Alert severity="error">{submitError}</Alert>
                        )}

                        <Box>
                          <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                            {t('qr_what_is_the_issue')}
                          </Typography>
                          <Stack spacing={2}>
                            <TextField
                              label={t('title')}
                              placeholder={t('qr_issue_title_placeholder')}
                              value={title}
                              onChange={(e) => setTitle(e.target.value)}
                              required
                              fullWidth
                            />
                            <TextField
                              label={t('description')}
                              placeholder={t('qr_issue_description_placeholder')}
                              value={description}
                              onChange={(e) => setDescription(e.target.value)}
                              multiline
                              minRows={3}
                              fullWidth
                            />
                          </Stack>
                        </Box>

                        <Box>
                          <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                            {t('qr_urgency_level')}
                          </Typography>
                          <ToggleButtonGroup
                            exclusive
                            fullWidth
                            size="small"
                            value={priority}
                            onChange={(_, val) => {
                              if (val) setPriority(val);
                            }}
                          >
                            {PRIORITIES.map((p) => (
                              <ToggleButton
                                key={p}
                                value={p}
                                color={
                                  p === 'HIGH'
                                    ? 'error'
                                    : p === 'MEDIUM'
                                    ? 'warning'
                                    : 'primary'
                                }
                              >
                                {t(p)}
                              </ToggleButton>
                            ))}
                          </ToggleButtonGroup>
                        </Box>

                        <Box>
                          <Button
                            component="label"
                            variant="outlined"
                            fullWidth
                            startIcon={<PhotoCameraTwoToneIcon />}
                            sx={{ py: 1.5 }}
                          >
                            {t('qr_take_or_attach_photo')}
                            <input
                              type="file"
                              hidden
                              accept="image/*"
                              capture="environment"
                              multiple
                              onChange={(e) => {
                                handlePhotoChange(e.target.files);
                                e.target.value = '';
                              }}
                            />
                          </Button>
                          {photoPreviews.length > 0 && (
                            <Stack
                              direction="row"
                              spacing={1}
                              flexWrap="wrap"
                              gap={1}
                              sx={{ mt: 1.5 }}
                            >
                              {photoPreviews.map((src, idx) => (
                                <Box
                                  key={src}
                                  sx={{
                                    position: 'relative',
                                    width: 76,
                                    height: 76,
                                    borderRadius: 1,
                                    overflow: 'hidden',
                                    border: '1px solid',
                                    borderColor: 'divider'
                                  }}
                                >
                                  <img
                                    src={src}
                                    alt={`evidence-${idx}`}
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover'
                                    }}
                                  />
                                  <IconButton
                                    size="small"
                                    onClick={() => removePhoto(idx)}
                                    sx={{
                                      position: 'absolute',
                                      top: 2,
                                      right: 2,
                                      bgcolor: 'rgba(0,0,0,0.6)',
                                      color: '#fff',
                                      p: 0.25
                                    }}
                                  >
                                    <DeleteOutlineIcon fontSize="small" />
                                  </IconButton>
                                </Box>
                              ))}
                            </Stack>
                          )}
                        </Box>

                        <Divider />

                        <Box>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            sx={{ mb: 1 }}
                          >
                            <Typography variant="subtitle1" fontWeight={700}>
                              {t('qr_reporter_info')}
                            </Typography>
                            {isAuthenticated && user && (
                              <Chip
                                size="small"
                                color="info"
                                label={t('qr_prefilled_from_session')}
                              />
                            )}
                          </Stack>
                          <Stack spacing={1.5}>
                            <TextField
                              label={t('qr_reporter_name')}
                              value={reporterName}
                              onChange={(e) => setReporterName(e.target.value)}
                              required={!isAuthenticated}
                              fullWidth
                            />
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                              <TextField
                                label={t('email')}
                                type="email"
                                value={reporterEmail}
                                onChange={(e) => setReporterEmail(e.target.value)}
                                fullWidth
                              />
                              <TextField
                                label={t('phone')}
                                value={reporterPhone}
                                onChange={(e) => setReporterPhone(e.target.value)}
                                fullWidth
                              />
                            </Stack>
                          </Stack>
                        </Box>

                        <Button
                          type="submit"
                          variant="contained"
                          size="large"
                          fullWidth
                          disabled={submitting}
                          sx={{ py: 1.5, fontWeight: 700 }}
                        >
                          {submitting ? (
                            <CircularProgress size={22} color="inherit" />
                          ) : (
                            t('qr_submit_request')
                          )}
                        </Button>
                      </Stack>
                    </CardContent>
                  </Card>
                )}
              </>
            )}
          </Stack>
        </Container>
      </Box>
    </>
  );
}
