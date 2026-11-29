import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Switch,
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
import CheckCircleTwoToneIcon from '@mui/icons-material/CheckCircleTwoTone';
import CancelTwoToneIcon from '@mui/icons-material/CancelTwoTone';
import DeleteTwoToneIcon from '@mui/icons-material/DeleteTwoTone';
import EditTwoToneIcon from '@mui/icons-material/EditTwoTone';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useContext, useEffect, useState } from 'react';
import { useDispatch, useSelector } from '../../../store';
import useAuth from '../../../hooks/useAuth';
import { TitleContext } from '../../../contexts/TitleContext';
import { CustomSnackBarContext } from '../../../contexts/CustomSnackBarContext';
import { CompanySettingsContext } from '../../../contexts/CompanySettingsContext';
import { PermissionEntity, RoleCode } from '../../../models/owns/role';
import { Priority } from '../../../models/owns/workOrder';
import {
  ApprovalEntityType,
  ApprovalRequest,
  ApprovalRule,
  ApprovalStatus,
  ApprovalStep
} from '../../../models/owns/approval';
import {
  createApprovalRule,
  deleteApprovalRule,
  getApprovalRequests,
  getApprovalRules,
  respondApprovalRequest,
  toggleApprovalRule,
  updateApprovalRule
} from '../../../slices/approval';
import { getUsersMini } from '../../../slices/user';
import { getErrorMessage } from '../../../utils/api';

const APPROVER_ROLES: RoleCode[] = [
  'LIMITED_ADMIN',
  'ADMIN',
  'TECHNICIAN',
  'CUSTOMER_PORTAL'
];

function ApprovalsPage() {
  const { t }: { t: any } = useTranslation();
  const dispatch = useDispatch();
  const { setTitle } = useContext(TitleContext);
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const { getFormattedDate } = useContext(CompanySettingsContext);
  const { hasViewPermission, hasCreatePermission } = useAuth();
  const canManageRules = hasViewPermission(PermissionEntity.SETTINGS);
  const canCreateRules = hasCreatePermission(PermissionEntity.SETTINGS);

  const { rules, requests, loadingRules, loadingRequests } = useSelector(
    (state) => state.approvals
  );
  const { usersMini } = useSelector((state) => state.users);

  const [tabIndex, setTabIndex] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<ApprovalStatus | ''>('');
  const [actingId, setActingId] = useState<number | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ApprovalRequest | null>(
    null
  );
  const [rejectReason, setRejectReason] = useState<string>('');

  // Rule modal
  const [openRuleModal, setOpenRuleModal] = useState<boolean>(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleName, setRuleName] = useState<string>('');
  const [ruleEntityType, setRuleEntityType] =
    useState<ApprovalEntityType>('REQUEST');
  const [ruleMinAmount, setRuleMinAmount] = useState<string>('0');
  const [rulePriority, setRulePriority] = useState<Priority | ''>('');
  const [ruleActive, setRuleActive] = useState<boolean>(true);
  const [steps, setSteps] = useState<ApprovalStep[]>([
    { levelOrder: 1, approverRole: 'LIMITED_ADMIN', slaHours: 24 }
  ]);
  const [savingRule, setSavingRule] = useState<boolean>(false);

  useEffect(() => {
    setTitle(t('approvals_title'));
  }, []);

  useEffect(() => {
    dispatch(getApprovalRequests(statusFilter)).catch((err) =>
      showSnackBar(getErrorMessage(err), 'error')
    );
  }, [statusFilter]);

  useEffect(() => {
    if (canManageRules) {
      dispatch(getApprovalRules()).catch(() => null);
      dispatch(getUsersMini()).catch(() => null);
    }
  }, [canManageRules]);

  const handleApprove = async (req: ApprovalRequest) => {
    setActingId(req.id);
    try {
      await dispatch(respondApprovalRequest(req.id, true, t('approved')));
      showSnackBar(t('approval_approve_success'), 'success');
      dispatch(getApprovalRequests(statusFilter));
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setActingId(null);
    }
  };

  const handleReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) {
      showSnackBar(t('approval_reason_required'), 'error');
      return;
    }
    setActingId(rejectTarget.id);
    try {
      await dispatch(
        respondApprovalRequest(rejectTarget.id, false, rejectReason.trim())
      );
      showSnackBar(t('approval_reject_success'), 'success');
      setRejectTarget(null);
      setRejectReason('');
      dispatch(getApprovalRequests(statusFilter));
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setActingId(null);
    }
  };

  const openNewRuleDialog = () => {
    setEditingRuleId(null);
    setRuleName('');
    setRuleEntityType('REQUEST');
    setRuleMinAmount('0');
    setRulePriority('');
    setRuleActive(true);
    setSteps([{ levelOrder: 1, approverRole: 'LIMITED_ADMIN', slaHours: 24 }]);
    setOpenRuleModal(true);
  };

  const openEditRuleDialog = (rule: ApprovalRule) => {
    setEditingRuleId(rule.id);
    setRuleName(rule.name);
    setRuleEntityType(rule.entityType);
    setRuleMinAmount(String(rule.minAmountThreshold ?? 0));
    setRulePriority(rule.priorityFilter || '');
    setRuleActive(rule.active);
    setSteps(
      rule.steps.length > 0
        ? rule.steps.map((s, idx) => ({ ...s, levelOrder: idx + 1 }))
        : [{ levelOrder: 1, approverRole: 'LIMITED_ADMIN', slaHours: 24 }]
    );
    setOpenRuleModal(true);
  };

  const handleSaveRule = async () => {
    if (!ruleName.trim()) {
      showSnackBar(t('required_name'), 'error');
      return;
    }
    setSavingRule(true);
    const payload = {
      name: ruleName.trim(),
      entityType: ruleEntityType,
      minAmountThreshold: Number(ruleMinAmount) || 0,
      priorityFilter: rulePriority || null,
      requiredLevels: steps.length,
      active: ruleActive,
      steps: steps.map((s, idx) => ({
        levelOrder: idx + 1,
        approverRole: s.approverRole || null,
        approverUserId: s.approverUserId || null,
        slaHours: Number(s.slaHours) || 24
      }))
    };
    try {
      if (editingRuleId) {
        await dispatch(updateApprovalRule(editingRuleId, payload));
        showSnackBar(t('approval_rule_updated'), 'success');
      } else {
        await dispatch(createApprovalRule(payload));
        showSnackBar(t('approval_rule_created'), 'success');
      }
      setOpenRuleModal(false);
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const statusColor = (status: ApprovalStatus): any => {
    if (status === 'APPROVED') return 'success';
    if (status === 'REJECTED') return 'error';
    return 'warning';
  };

  return (
    <>
      <Helmet>
        <title>{t('approvals_title')}</title>
      </Helmet>
      <Box sx={{ p: 3 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
          mb={3}
        >
          <Box>
            <Typography variant="h2">{t('approvals_title')}</Typography>
            <Typography variant="subtitle1" color="text.secondary">
              {t('approvals_subtitle')}
            </Typography>
          </Box>
          {tabIndex === 1 && canCreateRules && (
            <Button
              variant="contained"
              startIcon={<AddTwoToneIcon />}
              onClick={openNewRuleDialog}
            >
              {t('approval_rule_add')}
            </Button>
          )}
        </Stack>

        <Card>
          <Tabs
            value={tabIndex}
            onChange={(_, v) => setTabIndex(v)}
            sx={{ px: 2, pt: 1, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label={t('approval_inbox')} />
            {canManageRules && <Tab label={t('approval_rules')} />}
          </Tabs>

          <CardContent>
            {tabIndex === 0 && (
              <Stack spacing={2}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <TextField
                    select
                    size="small"
                    label={t('status')}
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as ApprovalStatus | '')
                    }
                    sx={{ minWidth: 200 }}
                  >
                    <MenuItem value="">{t('all')}</MenuItem>
                    <MenuItem value="PENDING">
                      {t('approval_status_PENDING')}
                    </MenuItem>
                    <MenuItem value="APPROVED">
                      {t('approval_status_APPROVED')}
                    </MenuItem>
                    <MenuItem value="REJECTED">
                      {t('approval_status_REJECTED')}
                    </MenuItem>
                  </TextField>
                </Stack>

                {loadingRequests ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : requests.length === 0 ? (
                  <Typography
                    align="center"
                    color="text.secondary"
                    sx={{ py: 4 }}
                  >
                    {t('approval_empty_inbox')}
                  </Typography>
                ) : (
                  requests.map((req) => (
                    <Card key={req.id} variant="outlined">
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
                              flexWrap="wrap"
                              mb={0.5}
                            >
                              <Typography variant="h4">
                                {req.entityTitle}
                              </Typography>
                              <Chip
                                size="small"
                                label={t(`approval_entity_${req.entityType}`)}
                              />
                              <Chip
                                size="small"
                                label={t(`approval_status_${req.status}`)}
                                color={statusColor(req.status)}
                              />
                              <Chip
                                size="small"
                                variant="outlined"
                                label={`${t('approval_level')} ${
                                  req.currentLevel
                                }/${req.totalLevels}`}
                              />
                            </Stack>
                            <Typography
                              variant="body2"
                              color="text.secondary"
                            >
                              {req.approvalRuleName || t('approval_rule')} •{' '}
                              {t('approval_requested_by')}:{' '}
                              {req.requestedByName || '—'}
                              {req.customerName
                                ? ` • ${t('customer')}: ${req.customerName}`
                                : ''}
                              {req.amount != null
                                ? ` • $${req.amount.toFixed(2)}`
                                : ''}
                            </Typography>
                            {req.rejectionReason && (
                              <Typography
                                variant="body2"
                                color="error"
                                sx={{ mt: 0.5 }}
                              >
                                {t('approval_rejection_reason')}:{' '}
                                {req.rejectionReason}
                              </Typography>
                            )}
                          </Box>

                          {req.status === 'PENDING' && req.canCurrentUserAct && (
                            <Stack direction="row" spacing={1}>
                              <Button
                                variant="outlined"
                                color="error"
                                startIcon={<CancelTwoToneIcon />}
                                disabled={actingId === req.id}
                                onClick={() => setRejectTarget(req)}
                              >
                                {t('reject')}
                              </Button>
                              <Button
                                variant="contained"
                                color="success"
                                startIcon={<CheckCircleTwoToneIcon />}
                                disabled={actingId === req.id}
                                onClick={() => handleApprove(req)}
                              >
                                {t('approve')}
                              </Button>
                            </Stack>
                          )}
                        </Stack>

                        {req.decisions && req.decisions.length > 0 && (
                          <>
                            <Divider sx={{ my: 1.5 }} />
                            <Typography variant="subtitle2" gutterBottom>
                              {t('approval_history')}
                            </Typography>
                            <Stack spacing={0.5}>
                              {req.decisions.map((d) => (
                                <Typography
                                  key={d.id}
                                  variant="body2"
                                  color="text.secondary"
                                >
                                  • {t('approval_level')} {d.levelOrder}:{' '}
                                  <strong>{d.decidedByName || '—'}</strong> —{' '}
                                  {t(`approval_status_${d.decision}`)} (
                                  {getFormattedDate(d.decidedAt)})
                                  {d.comment ? ` — "${d.comment}"` : ''}
                                </Typography>
                              ))}
                            </Stack>
                          </>
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}
              </Stack>
            )}

            {tabIndex === 1 && canManageRules && (
              <TableContainer>
                {loadingRules ? (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : (
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>{t('name')}</TableCell>
                        <TableCell>{t('approval_entity_type')}</TableCell>
                        <TableCell>{t('approval_min_amount')}</TableCell>
                        <TableCell>{t('priority')}</TableCell>
                        <TableCell>{t('approval_levels')}</TableCell>
                        <TableCell>{t('active')}</TableCell>
                        <TableCell align="right">{t('actions')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rules.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} align="center">
                            {t('approval_empty_rules')}
                          </TableCell>
                        </TableRow>
                      ) : (
                        rules.map((rule) => (
                          <TableRow key={rule.id} hover>
                            <TableCell>{rule.name}</TableCell>
                            <TableCell>
                              {t(`approval_entity_${rule.entityType}`)}
                            </TableCell>
                            <TableCell>
                              ${rule.minAmountThreshold.toFixed(2)}
                            </TableCell>
                            <TableCell>
                              {rule.priorityFilter
                                ? t(rule.priorityFilter)
                                : t('all')}
                            </TableCell>
                            <TableCell>
                              {rule.steps
                                .map(
                                  (s) =>
                                    `N${s.levelOrder}: ${
                                      s.approverUserName ||
                                      (s.approverRole
                                        ? t(`${s.approverRole}_name`)
                                        : '—')
                                    }`
                                )
                                .join(' → ')}
                            </TableCell>
                            <TableCell>
                              <Switch
                                checked={rule.active}
                                disabled={!canCreateRules}
                                onChange={(e) =>
                                  dispatch(
                                    toggleApprovalRule(
                                      rule.id,
                                      e.target.checked
                                    )
                                  )
                                }
                              />
                            </TableCell>
                            <TableCell align="right">
                              {canCreateRules && (
                                <>
                                  <IconButton
                                    onClick={() => openEditRuleDialog(rule)}
                                  >
                                    <EditTwoToneIcon color="primary" />
                                  </IconButton>
                                  <IconButton
                                    onClick={() =>
                                      dispatch(deleteApprovalRule(rule.id))
                                    }
                                  >
                                    <DeleteTwoToneIcon color="error" />
                                  </IconButton>
                                </>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                )}
              </TableContainer>
            )}
          </CardContent>
        </Card>
      </Box>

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
            onClick={handleReject}
            disabled={actingId !== null}
          >
            {t('reject')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create/Edit Rule Dialog */}
      <Dialog
        open={openRuleModal}
        onClose={() => setOpenRuleModal(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          {editingRuleId ? t('approval_rule_edit') : t('approval_rule_add')}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label={t('name')}
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              required
              fullWidth
            />
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <TextField
                  select
                  label={t('approval_entity_type')}
                  value={ruleEntityType}
                  onChange={(e) =>
                    setRuleEntityType(e.target.value as ApprovalEntityType)
                  }
                  fullWidth
                >
                  {(['REQUEST', 'WORK_ORDER', 'INVOICE'] as ApprovalEntityType[]).map(
                    (et) => (
                      <MenuItem key={et} value={et}>
                        {t(`approval_entity_${et}`)}
                      </MenuItem>
                    )
                  )}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  label={t('approval_min_amount')}
                  type="number"
                  value={ruleMinAmount}
                  onChange={(e) => setRuleMinAmount(e.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  select
                  label={t('priority')}
                  value={rulePriority}
                  onChange={(e) =>
                    setRulePriority(e.target.value as Priority | '')
                  }
                  fullWidth
                >
                  <MenuItem value="">{t('all')}</MenuItem>
                  {(['LOW', 'MEDIUM', 'HIGH'] as Priority[]).map((p) => (
                    <MenuItem key={p} value={p}>
                      {t(p)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
            <FormControlLabel
              control={
                <Switch
                  checked={ruleActive}
                  onChange={(e) => setRuleActive(e.target.checked)}
                />
              }
              label={t('active')}
            />
            <Divider />
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="center"
            >
              <Typography variant="h4">{t('approval_levels')}</Typography>
              <Button
                size="small"
                startIcon={<AddTwoToneIcon />}
                onClick={() =>
                  setSteps([
                    ...steps,
                    {
                      levelOrder: steps.length + 1,
                      approverRole: 'ADMIN',
                      slaHours: 24
                    }
                  ])
                }
              >
                {t('approval_add_level')}
              </Button>
            </Stack>
            {steps.map((step, index) => (
              <Card key={index} variant="outlined">
                <CardContent>
                  <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} sm={2}>
                      <Typography fontWeight={600}>
                        {t('approval_level')} {index + 1}
                      </Typography>
                    </Grid>
                    <Grid item xs={12} sm={3}>
                      <TextField
                        select
                        size="small"
                        label={t('role')}
                        value={step.approverRole || ''}
                        onChange={(e) => {
                          const next = [...steps];
                          next[index] = {
                            ...next[index],
                            approverRole: (e.target.value || null) as RoleCode
                          };
                          setSteps(next);
                        }}
                        fullWidth
                      >
                        <MenuItem value="">{t('none')}</MenuItem>
                        {APPROVER_ROLES.map((r) => (
                          <MenuItem key={r} value={r}>
                            {t(`${r}_name`)}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField
                        select
                        size="small"
                        label={t('approval_specific_user')}
                        value={step.approverUserId ?? ''}
                        onChange={(e) => {
                          const next = [...steps];
                          next[index] = {
                            ...next[index],
                            approverUserId: e.target.value
                              ? Number(e.target.value)
                              : null
                          };
                          setSteps(next);
                        }}
                        fullWidth
                      >
                        <MenuItem value="">{t('none')}</MenuItem>
                        {usersMini.map((u) => (
                          <MenuItem key={u.id} value={u.id}>
                            {u.firstName} {u.lastName}
                          </MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={8} sm={2}>
                      <TextField
                        size="small"
                        type="number"
                        label={t('approval_sla_hours')}
                        value={step.slaHours}
                        onChange={(e) => {
                          const next = [...steps];
                          next[index] = {
                            ...next[index],
                            slaHours: Number(e.target.value) || 24
                          };
                          setSteps(next);
                        }}
                        fullWidth
                      />
                    </Grid>
                    <Grid item xs={4} sm={1}>
                      <IconButton
                        disabled={steps.length === 1}
                        onClick={() =>
                          setSteps(steps.filter((_, i) => i !== index))
                        }
                      >
                        <DeleteTwoToneIcon color="error" />
                      </IconButton>
                    </Grid>
                  </Grid>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenRuleModal(false)}>
            {t('cancel')}
          </Button>
          <Button
            variant="contained"
            onClick={handleSaveRule}
            disabled={savingRule}
          >
            {savingRule ? <CircularProgress size={20} /> : t('save')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

export default ApprovalsPage;
