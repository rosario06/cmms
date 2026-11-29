import {
  Alert,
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
  Drawer,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import AddTwoToneIcon from '@mui/icons-material/AddTwoTone';
import RefreshTwoToneIcon from '@mui/icons-material/RefreshTwoTone';
import LogoutTwoToneIcon from '@mui/icons-material/LogoutTwoTone';
import VisibilityTwoToneIcon from '@mui/icons-material/VisibilityTwoTone';
import CheckCircleTwoToneIcon from '@mui/icons-material/CheckCircleTwoTone';
import CancelTwoToneIcon from '@mui/icons-material/CancelTwoTone';
import PhotoCameraTwoToneIcon from '@mui/icons-material/PhotoCameraTwoTone';
import QrCodeScannerTwoToneIcon from '@mui/icons-material/QrCodeScannerTwoTone';
import StorefrontTwoToneIcon from '@mui/icons-material/StorefrontTwoTone';
import GpsFixedTwoToneIcon from '@mui/icons-material/GpsFixedTwoTone';
import PaymentsTwoToneIcon from '@mui/icons-material/PaymentsTwoTone';
import ArrowBackTwoToneIcon from '@mui/icons-material/ArrowBackTwoTone';
import QrScannerDialog from '../components/QrScannerDialog';
import { checkoutWorkOrder } from '../../../slices/marketplace';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from '../../../store';
import useAuth from '../../../hooks/useAuth';
import { CustomSnackBarContext } from '../../../contexts/CustomSnackBarContext';
import { CompanySettingsContext } from '../../../contexts/CompanySettingsContext';
import {
  createPortalRequest,
  getPortalAll,
  respondPortalApproval,
  uploadPortalFiles
} from '../../../slices/portal';
import { getCustomersMini } from '../../../slices/customer';
import { PortalWorkOrder } from '../../../models/owns/portal';
import { ApprovalRequest } from '../../../models/owns/approval';
import { Priority } from '../../../models/owns/workOrder';
import { getErrorMessage } from '../../../utils/api';

function CustomerPortal() {
  const { t }: { t: any } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const { getFormattedDate } = useContext(CompanySettingsContext);
  const { context, requests, workOrders, approvals, loading } = useSelector(
    (state) => state.portal
  );
  const { customersMini } = useSelector((state) => state.customers);

  const isPortalRole = user?.role?.code === 'CUSTOMER_PORTAL';
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(
    user?.customer?.id ?? null
  );
  const [tabIndex, setTabIndex] = useState<number>(0);

  // Create request dialog
  const [openCreate, setOpenCreate] = useState<boolean>(false);
  const [openQrScanner, setOpenQrScanner] = useState<boolean>(false);
  const [reqTitle, setReqTitle] = useState<string>('');
  const [reqDescription, setReqDescription] = useState<string>('');
  const [reqPriority, setReqPriority] = useState<Priority>('MEDIUM');
  const [reqAssetId, setReqAssetId] = useState<string>('');
  const [reqLocationId, setReqLocationId] = useState<string>('');
  const [reqAmount, setReqAmount] = useState<string>('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Work order drawer
  const [activeWorkOrder, setActiveWorkOrder] =
    useState<PortalWorkOrder | null>(null);

  // Reject approval dialog
  const [rejectTarget, setRejectTarget] = useState<ApprovalRequest | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState<string>('');
  const [actingId, setActingId] = useState<number | null>(null);

  // Payment Checkout modal
  const [payTarget, setPayTarget] = useState<PortalWorkOrder | null>(null);
  const [payAmount, setPayAmount] = useState<string>('1500');
  const [payCardLast4, setPayCardLast4] = useState<string>('4242');
  const [paying, setPaying] = useState<boolean>(false);

  useEffect(() => {
    if (!isPortalRole && !user?.customer?.id) {
      dispatch(getCustomersMini());
    }
  }, [isPortalRole, user?.customer?.id]);

  useEffect(() => {
    if (isPortalRole || selectedCustomerId) {
      dispatch(getPortalAll(isPortalRole ? null : selectedCustomerId)).catch(
        (err) => showSnackBar(getErrorMessage(err), 'error')
      );
    }
  }, [selectedCustomerId, isPortalRole]);

  useEffect(() => {
    if (
      !isPortalRole &&
      !selectedCustomerId &&
      customersMini &&
      customersMini.length > 0
    ) {
      setSelectedCustomerId(customersMini[0].id);
    }
  }, [customersMini, isPortalRole, selectedCustomerId]);

  const handleRefresh = () => {
    if (isPortalRole || selectedCustomerId) {
      dispatch(getPortalAll(isPortalRole ? null : selectedCustomerId));
    }
  };

  const handleCreateRequest = async () => {
    if (!reqTitle.trim()) {
      showSnackBar(t('required_title'), 'error');
      return;
    }
    setSubmitting(true);
    try {
      let fileIds: number[] = [];
      if (selectedFiles.length > 0) {
        try {
          const uploaded = await uploadPortalFiles(
            selectedFiles,
            isPortalRole ? null : selectedCustomerId
          );
          fileIds = uploaded.map((f) => f.id);
        } catch (uploadErr) {
          showSnackBar(
            `${t('portal_upload_warning')}: ${getErrorMessage(uploadErr)}`,
            'warning'
          );
        }
      }
      await dispatch(
        createPortalRequest(
          {
            title: reqTitle.trim(),
            description: reqDescription.trim() || undefined,
            priority: reqPriority,
            assetId: reqAssetId ? Number(reqAssetId) : null,
            locationId: reqLocationId ? Number(reqLocationId) : null,
            estimatedAmount: reqAmount ? Number(reqAmount) : null,
            fileIds
          },
          isPortalRole ? null : selectedCustomerId
        )
      );
      showSnackBar(t('portal_request_created'), 'success');
      setOpenCreate(false);
      setReqTitle('');
      setReqDescription('');
      setReqPriority('MEDIUM');
      setReqAssetId('');
      setReqLocationId('');
      setReqAmount('');
      setSelectedFiles([]);
      handleRefresh();
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveQuote = async (approval: ApprovalRequest) => {
    setActingId(approval.id);
    try {
      await dispatch(
        respondPortalApproval(
          approval.id,
          true,
          t('approved'),
          isPortalRole ? null : selectedCustomerId
        )
      );
      showSnackBar(t('approval_approve_success'), 'success');
      handleRefresh();
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleRejectQuote = async () => {
    if (!rejectTarget || !rejectReason.trim()) {
      showSnackBar(t('approval_reason_required'), 'error');
      return;
    }
    setActingId(rejectTarget.id);
    try {
      await dispatch(
        respondPortalApproval(
          rejectTarget.id,
          false,
          rejectReason.trim(),
          isPortalRole ? null : selectedCustomerId
        )
      );
      showSnackBar(t('approval_reject_success'), 'success');
      setRejectTarget(null);
      setRejectReason('');
      handleRefresh();
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setActingId(null);
    }
  };

  const statusColor = (status: string): any => {
    switch (status) {
      case 'APPROVED':
      case 'COMPLETE':
        return 'success';
      case 'IN_PROGRESS':
        return 'info';
      case 'PENDING':
      case 'ON_HOLD':
        return 'warning';
      case 'REJECTED':
      case 'CANCELLED':
        return 'error';
      default:
        return 'default';
    }
  };

  const pendingApprovalsCount = approvals.filter(
    (a) => a.status === 'PENDING'
  ).length;

  return (
    <>
      <Helmet>
        <title>{t('portal_title')}</title>
      </Helmet>
      <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', py: 3 }}>
        <Container maxWidth="lg">
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={2}
              >
                <Box>
                  <Typography variant="h2" gutterBottom>
                    {t('portal_title')}
                  </Typography>
                  <Typography variant="subtitle1" color="text.secondary">
                    {context
                      ? `${context.customerName}${
                          context.customerEmail
                            ? ` • ${context.customerEmail}`
                            : ''
                        }`
                      : t('portal_subtitle')}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  {!isPortalRole && customersMini.length > 0 && (
                    <TextField
                      select
                      size="small"
                      label={t('customer')}
                      value={selectedCustomerId ?? ''}
                      onChange={(e) =>
                        setSelectedCustomerId(Number(e.target.value))
                      }
                      sx={{ minWidth: 200 }}
                    >
                      {customersMini.map((c) => (
                        <MenuItem key={c.id} value={c.id}>
                          {c.name}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                  {!isPortalRole && (
                    <Button
                      variant="outlined"
                      startIcon={<ArrowBackTwoToneIcon />}
                      onClick={() => navigate('/app/work-orders')}
                    >
                      {t('portal_back_to_app')}
                    </Button>
                  )}
                  <IconButton onClick={handleRefresh} title={t('refresh')}>
                    <RefreshTwoToneIcon />
                  </IconButton>
                  <Button
                    variant="outlined"
                    color="primary"
                    startIcon={<StorefrontTwoToneIcon />}
                    onClick={() => navigate('/portal/marketplace')}
                  >
                    {t('portal_marketplace')}
                  </Button>
                  <Button
                    variant="contained"
                    color="secondary"
                    startIcon={<QrCodeScannerTwoToneIcon />}
                    onClick={() => setOpenQrScanner(true)}
                  >
                    {t('portal_scan_qr')}
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<AddTwoToneIcon />}
                    onClick={() => setOpenCreate(true)}
                    disabled={!context}
                  >
                    {t('portal_new_request')}
                  </Button>
                  <IconButton onClick={logout} title={t('logout')}>
                    <LogoutTwoToneIcon />
                  </IconButton>
                </Stack>
              </Stack>
            </CardContent>
          </Card>

          {!context && !loading && (
            <Alert severity="info" sx={{ mb: 3 }}>
              {t('portal_no_customer_linked')}
            </Alert>
          )}

          <Card>
            <Tabs
              value={tabIndex}
              onChange={(_, val) => setTabIndex(val)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{ px: 2, pt: 1, borderBottom: 1, borderColor: 'divider' }}
            >
              <Tab label={`${t('portal_my_requests')} (${requests.length})`} />
              <Tab
                label={`${t('portal_work_orders')} (${workOrders.length})`}
              />
              <Tab
                label={`${t('portal_pending_approvals')} (${pendingApprovalsCount})`}
              />
            </Tabs>

            <CardContent>
              {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <>
                  {tabIndex === 0 && (
                    <TableContainer>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell>{t('id')}</TableCell>
                            <TableCell>{t('title')}</TableCell>
                            <TableCell>{t('asset')}</TableCell>
                            <TableCell>{t('location')}</TableCell>
                            <TableCell>{t('priority')}</TableCell>
                            <TableCell>{t('status')}</TableCell>
                            <TableCell>{t('approval_status')}</TableCell>
                            <TableCell>{t('created_at')}</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {requests.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={8} align="center">
                                {t('portal_empty_requests')}
                              </TableCell>
                            </TableRow>
                          ) : (
                            requests.map((req) => (
                              <TableRow key={req.id} hover>
                                <TableCell>{req.customId}</TableCell>
                                <TableCell>
                                  <Typography fontWeight={600}>
                                    {req.title}
                                  </Typography>
                                  {req.workOrderCustomId && (
                                    <Typography
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      {t('work_order')}: {req.workOrderCustomId}
                                    </Typography>
                                  )}
                                </TableCell>
                                <TableCell>{req.assetName || '—'}</TableCell>
                                <TableCell>{req.locationName || '—'}</TableCell>
                                <TableCell>{t(req.priority)}</TableCell>
                                <TableCell>
                                  <Chip
                                    size="small"
                                    label={t(req.status)}
                                    color={statusColor(req.status)}
                                  />
                                </TableCell>
                                <TableCell>
                                  {req.approvalStatus ? (
                                    <Chip
                                      size="small"
                                      variant="outlined"
                                      label={t(
                                        `approval_status_${req.approvalStatus}`
                                      )}
                                      color={statusColor(req.approvalStatus)}
                                    />
                                  ) : (
                                    '—'
                                  )}
                                </TableCell>
                                <TableCell>
                                  {getFormattedDate(req.createdAt)}
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}

                  {tabIndex === 1 && (
                    <TableContainer>
                      <Table>
                        <TableHead>
                          <TableRow>
                            <TableCell>{t('id')}</TableCell>
                            <TableCell>{t('title')}</TableCell>
                            <TableCell>{t('status')}</TableCell>
                            <TableCell>{t('asset')}</TableCell>
                            <TableCell>{t('portal_technicians')}</TableCell>
                            <TableCell>{t('due_date')}</TableCell>
                            <TableCell align="right">{t('actions')}</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {workOrders.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={7} align="center">
                                {t('portal_empty_work_orders')}
                              </TableCell>
                            </TableRow>
                          ) : (
                            workOrders.map((wo) => (
                              <TableRow key={wo.id} hover>
                                <TableCell>{wo.customId}</TableCell>
                                <TableCell>
                                  <Typography fontWeight={600}>
                                    {wo.title}
                                  </Typography>
                                  {wo.locationName && (
                                    <Typography
                                      variant="caption"
                                      color="text.secondary"
                                    >
                                      {wo.locationName}
                                    </Typography>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Chip
                                    size="small"
                                    label={t(wo.status)}
                                    color={statusColor(wo.status)}
                                  />
                                </TableCell>
                                <TableCell>{wo.assetName || '—'}</TableCell>
                                <TableCell>
                                  {wo.assignedTechnicians.length > 0
                                    ? wo.assignedTechnicians.join(', ')
                                    : wo.teamName || '—'}
                                </TableCell>
                                <TableCell>
                                  {wo.dueDate
                                    ? getFormattedDate(wo.dueDate)
                                    : '—'}
                                </TableCell>
                                <TableCell align="right">
                                  <Stack direction="row" spacing={1} justifyContent="flex-end">
                                    {wo.trackingToken && (
                                      <Button
                                        size="small"
                                        variant="outlined"
                                        color="info"
                                        startIcon={<GpsFixedTwoToneIcon />}
                                        onClick={() =>
                                          window.open(
                                            `/track/${wo.trackingToken}`,
                                            '_blank'
                                          )
                                        }
                                      >
                                        {t('portal_track_technician')}
                                      </Button>
                                    )}
                                    {wo.paid ? (
                                      <Chip
                                        size="small"
                                        color="success"
                                        label={t('portal_paid')}
                                      />
                                    ) : (
                                      <Button
                                        size="small"
                                        variant="contained"
                                        color="success"
                                        startIcon={<PaymentsTwoToneIcon />}
                                        onClick={() => {
                                          setPayTarget(wo);
                                          setPayAmount(
                                            String(wo.billableAmount || 1500)
                                          );
                                        }}
                                      >
                                        {t('portal_pay_service')}
                                      </Button>
                                    )}
                                    <Button
                                      size="small"
                                      startIcon={<VisibilityTwoToneIcon />}
                                      onClick={() => setActiveWorkOrder(wo)}
                                    >
                                      {t('view')}
                                    </Button>
                                  </Stack>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}

                  {tabIndex === 2 && (
                    <Stack spacing={2}>
                      {approvals.length === 0 ? (
                        <Typography
                          align="center"
                          color="text.secondary"
                          sx={{ py: 3 }}
                        >
                          {t('portal_empty_approvals')}
                        </Typography>
                      ) : (
                        approvals.map((app) => (
                          <Card key={app.id} variant="outlined">
                            <CardContent>
                              <Stack
                                direction={{ xs: 'column', md: 'row' }}
                                justifyContent="space-between"
                                alignItems={{ xs: 'flex-start', md: 'center' }}
                                spacing={2}
                              >
                                <Box>
                                  <Stack
                                    direction="row"
                                    spacing={1}
                                    alignItems="center"
                                    mb={0.5}
                                  >
                                    <Typography variant="h4">
                                      {app.entityTitle}
                                    </Typography>
                                    <Chip
                                      size="small"
                                      label={t(
                                        `approval_status_${app.status}`
                                      )}
                                      color={statusColor(app.status)}
                                    />
                                    <Chip
                                      size="small"
                                      variant="outlined"
                                      label={`${t('approval_level')} ${
                                        app.currentLevel
                                      }/${app.totalLevels}`}
                                    />
                                  </Stack>
                                  <Typography
                                    variant="body2"
                                    color="text.secondary"
                                  >
                                    {app.entityType}{' '}
                                    {app.entityCustomId
                                      ? `(${app.entityCustomId})`
                                      : ''}{' '}
                                    {app.amount != null
                                      ? `• $${app.amount.toFixed(2)}`
                                      : ''}
                                  </Typography>
                                  {app.notes && (
                                    <Typography variant="body2" sx={{ mt: 1 }}>
                                      {app.notes}
                                    </Typography>
                                  )}
                                </Box>
                                {app.status === 'PENDING' &&
                                  app.canCurrentUserAct && (
                                    <Stack direction="row" spacing={1}>
                                      <Button
                                        variant="outlined"
                                        color="error"
                                        startIcon={<CancelTwoToneIcon />}
                                        disabled={actingId === app.id}
                                        onClick={() => setRejectTarget(app)}
                                      >
                                        {t('reject')}
                                      </Button>
                                      <Button
                                        variant="contained"
                                        color="success"
                                        startIcon={<CheckCircleTwoToneIcon />}
                                        disabled={actingId === app.id}
                                        onClick={() => handleApproveQuote(app)}
                                      >
                                        {t('approve')}
                                      </Button>
                                    </Stack>
                                  )}
                              </Stack>
                            </CardContent>
                          </Card>
                        ))
                      )}
                    </Stack>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </Container>
      </Box>

      {/* New Request Dialog */}
      <Dialog
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{t('portal_new_request')}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label={t('title')}
              value={reqTitle}
              onChange={(e) => setReqTitle(e.target.value)}
              required
              fullWidth
            />
            <TextField
              label={t('description')}
              value={reqDescription}
              onChange={(e) => setReqDescription(e.target.value)}
              multiline
              rows={3}
              fullWidth
            />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  select
                  label={t('priority')}
                  value={reqPriority}
                  onChange={(e) => setReqPriority(e.target.value as Priority)}
                  fullWidth
                >
                  {(['NONE', 'LOW', 'MEDIUM', 'HIGH'] as Priority[]).map(
                    (p) => (
                      <MenuItem key={p} value={p}>
                        {t(p)}
                      </MenuItem>
                    )
                  )}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label={t('approval_estimated_amount')}
                  type="number"
                  value={reqAmount}
                  onChange={(e) => setReqAmount(e.target.value)}
                  fullWidth
                />
              </Grid>
            </Grid>
            <TextField
              select
              label={t('asset')}
              value={reqAssetId}
              onChange={(e) => setReqAssetId(e.target.value)}
              fullWidth
            >
              <MenuItem value="">{t('none')}</MenuItem>
              {(context?.assets || []).map((a) => (
                <MenuItem key={a.id} value={String(a.id)}>
                  {a.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label={t('location')}
              value={reqLocationId}
              onChange={(e) => setReqLocationId(e.target.value)}
              fullWidth
            >
              <MenuItem value="">{t('none')}</MenuItem>
              {(context?.locations || []).map((l) => (
                <MenuItem key={l.id} value={String(l.id)}>
                  {l.name}
                </MenuItem>
              ))}
            </TextField>
            <Box>
              <Button
                variant="outlined"
                component="label"
                startIcon={<PhotoCameraTwoToneIcon />}
              >
                {t('portal_attach_photos')}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) =>
                    setSelectedFiles(Array.from(e.target.files || []))
                  }
                />
              </Button>
              {selectedFiles.length > 0 && (
                <Typography
                  variant="caption"
                  display="block"
                  sx={{ mt: 0.5 }}
                >
                  {selectedFiles.map((f) => f.name).join(', ')}
                </Typography>
              )}
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCreate(false)}>{t('cancel')}</Button>
          <Button
            variant="contained"
            onClick={handleCreateRequest}
            disabled={submitting}
          >
            {submitting ? <CircularProgress size={20} /> : t('submit')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Work Order Detail Drawer (no internal costs or private notes) */}
      <Drawer
        anchor="right"
        open={Boolean(activeWorkOrder)}
        onClose={() => setActiveWorkOrder(null)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 480 }, p: 3 } }}
      >
        {activeWorkOrder && (
          <Stack spacing={2}>
            <Box>
              <Typography variant="overline" color="text.secondary">
                {activeWorkOrder.customId}
              </Typography>
              <Typography variant="h3">{activeWorkOrder.title}</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                <Chip
                  size="small"
                  label={t(activeWorkOrder.status)}
                  color={statusColor(activeWorkOrder.status)}
                />
                <Chip size="small" label={t(activeWorkOrder.priority)} />
              </Stack>
            </Box>
            <Divider />
            {activeWorkOrder.description && (
              <Typography variant="body2">
                {activeWorkOrder.description}
              </Typography>
            )}
            <Grid container spacing={1}>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">
                  {t('asset')}
                </Typography>
                <Typography variant="body2">
                  {activeWorkOrder.assetName || '—'}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">
                  {t('location')}
                </Typography>
                <Typography variant="body2">
                  {activeWorkOrder.locationName || '—'}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">
                  {t('portal_technicians')}
                </Typography>
                <Typography variant="body2">
                  {activeWorkOrder.assignedTechnicians.length > 0
                    ? activeWorkOrder.assignedTechnicians.join(', ')
                    : activeWorkOrder.teamName || '—'}
                </Typography>
              </Grid>
              <Grid item xs={6}>
                <Typography variant="caption" color="text.secondary">
                  {t('portal_schedule')}
                </Typography>
                <Typography variant="body2">
                  {activeWorkOrder.estimatedStartDate
                    ? getFormattedDate(activeWorkOrder.estimatedStartDate)
                    : '—'}{' '}
                  →{' '}
                  {activeWorkOrder.dueDate
                    ? getFormattedDate(activeWorkOrder.dueDate)
                    : '—'}
                </Typography>
              </Grid>
            </Grid>
            {activeWorkOrder.feedback && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2">
                    {t('portal_completion_notes')}
                  </Typography>
                  <Typography variant="body2">
                    {activeWorkOrder.feedback}
                  </Typography>
                </Box>
              </>
            )}
            <Divider />
            <Box>
              <Typography variant="subtitle2" gutterBottom>
                {t('portal_public_notes')}
              </Typography>
              {activeWorkOrder.comments.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {t('portal_no_comments')}
                </Typography>
              ) : (
                <Stack spacing={1}>
                  {activeWorkOrder.comments.map((c) => (
                    <Card key={c.id} variant="outlined">
                      <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                        <Typography variant="caption" color="text.secondary">
                          {c.authorName} • {getFormattedDate(c.createdAt)}
                        </Typography>
                        <Typography variant="body2">{c.content}</Typography>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </Box>
            {activeWorkOrder.completionFiles.length > 0 && (
              <>
                <Divider />
                <Box>
                  <Typography variant="subtitle2" gutterBottom>
                    {t('portal_completion_evidence')}
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    {activeWorkOrder.completionFiles.map((f) => (
                      <Box
                        key={f.id}
                        component="a"
                        href={f.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Box
                          component="img"
                          src={f.url}
                          alt={f.name}
                          sx={{
                            width: 96,
                            height: 96,
                            objectFit: 'cover',
                            borderRadius: 1,
                            border: '1px solid',
                            borderColor: 'divider'
                          }}
                        />
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </>
            )}
          </Stack>
        )}
      </Drawer>

      {/* Reject Reason Dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>{t('approval_reject_title')}</DialogTitle>
        <DialogContent>
          <TextField
            label={t('approval_rejection_reason')}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            multiline
            rows={3}
            fullWidth
            required
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectTarget(null)}>{t('cancel')}</Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleRejectQuote}
            disabled={actingId !== null}
          >
            {t('reject')}
          </Button>
        </DialogActions>
      </Dialog>

      <QrScannerDialog
        open={openQrScanner}
        onClose={() => setOpenQrScanner(false)}
        onDetected={(code) => {
          setOpenQrScanner(false);
          navigate(`/request-qr/${encodeURIComponent(code)}`);
        }}
      />

      {/* Payment Checkout Dialog */}
      <Dialog
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>{t('mkt_checkout_title')}</DialogTitle>
        <DialogContent dividers>
          {payTarget && (
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <Alert severity="info">
                {t('mkt_checkout_sandbox_note')}
              </Alert>
              <Typography variant="subtitle1" fontWeight={700}>
                {payTarget.customId} · {payTarget.title}
              </Typography>
              <TextField
                label={t('approval_estimated_amount')}
                type="number"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                fullWidth
              />
              <TextField
                label={t('mkt_card_last4')}
                value={payCardLast4}
                onChange={(e) => setPayCardLast4(e.target.value)}
                inputProps={{ maxLength: 4 }}
                fullWidth
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPayTarget(null)}>{t('cancel')}</Button>
          <Button
            variant="contained"
            color="success"
            disabled={paying}
            onClick={async () => {
              if (!payTarget) return;
              setPaying(true);
              try {
                const tx = await checkoutWorkOrder(payTarget.id, {
                  amount: Number(payAmount) || 1500,
                  cardLast4: payCardLast4
                });
                showSnackBar(
                  `${t('mkt_payment_success')} (${tx.transactionCode})`,
                  'success'
                );
                setPayTarget(null);
                handleRefresh();
              } catch (err) {
                showSnackBar(getErrorMessage(err), 'error');
              } finally {
                setPaying(false);
              }
            }}
          >
            {t('portal_pay_service')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default CustomerPortal;
