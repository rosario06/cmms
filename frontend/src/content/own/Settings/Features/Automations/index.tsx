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
  TablePagination,
  TableRow,
  Tabs,
  TextField,
  Typography
} from '@mui/material';
import AddTwoToneIcon from '@mui/icons-material/AddTwoTone';
import DeleteTwoToneIcon from '@mui/icons-material/DeleteTwoTone';
import EditTwoToneIcon from '@mui/icons-material/EditTwoTone';
import RefreshTwoToneIcon from '@mui/icons-material/RefreshTwoTone';
import BoltTwoToneIcon from '@mui/icons-material/BoltTwoTone';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { useTranslation } from 'react-i18next';
import { useContext, useEffect, useState } from 'react';
import { useDispatch, useSelector } from '../../../../../store';
import { TitleContext } from '../../../../../contexts/TitleContext';
import { CustomSnackBarContext } from '../../../../../contexts/CustomSnackBarContext';
import { CompanySettingsContext } from '../../../../../contexts/CompanySettingsContext';
import {
  AutomationAction,
  AutomationActionType,
  AutomationCondition,
  AutomationConditionOperator,
  AutomationTriggerEvent,
  AutomationWorkflow
} from '../../../../../models/owns/automation';
import {
  createAutomationWorkflow,
  deleteAutomationWorkflow,
  getAutomationLogs,
  getAutomationWorkflows,
  toggleAutomationWorkflow,
  updateAutomationWorkflow
} from '../../../../../slices/automation';
import { getUsersMini } from '../../../../../slices/user';
import { getTeamsMini } from '../../../../../slices/team';
import { getErrorMessage } from '../../../../../utils/api';

const TRIGGER_EVENTS: AutomationTriggerEvent[] = [
  'WORK_ORDER_CREATED',
  'WORK_ORDER_COMPLETED',
  'SLA_AT_RISK',
  'CHECKLIST_ITEM_FAILED',
  'REQUEST_APPROVED'
];

const CONDITION_FIELDS = [
  'priority',
  'status',
  'taskValue',
  'taskLabel',
  'title',
  'slaStatus',
  'locationId',
  'assetId'
];

const CONDITION_OPERATORS: AutomationConditionOperator[] = [
  'EQUALS',
  'NOT_EQUALS',
  'CONTAINS',
  'IN'
];

const ACTION_TYPES: AutomationActionType[] = [
  'CREATE_WORK_ORDER',
  'ASSIGN_USER',
  'ASSIGN_TEAM',
  'CHANGE_PRIORITY',
  'SEND_NOTIFICATION'
];

function AutomationsPage() {
  const { t }: { t: any } = useTranslation();
  const dispatch = useDispatch();
  const { setTitle } = useContext(TitleContext);
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const { getFormattedDate } = useContext(CompanySettingsContext);

  const { workflows, logs, loadingWorkflows, loadingLogs } = useSelector(
    (state) => state.automations
  );
  const { usersMini } = useSelector((state) => state.users);
  const { teamsMini } = useSelector((state) => state.teams);

  const [tabIndex, setTabIndex] = useState<number>(0);
  const [logsPage, setLogsPage] = useState<number>(0);
  const [logsSize, setLogsSize] = useState<number>(10);
  const [filterWorkflowId, setFilterWorkflowId] = useState<string>('');

  // Visual builder modal
  const [openBuilder, setOpenBuilder] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [wfName, setWfName] = useState<string>('');
  const [wfDesc, setWfDesc] = useState<string>('');
  const [triggerEvent, setTriggerEvent] =
    useState<AutomationTriggerEvent>('WORK_ORDER_CREATED');
  const [conditions, setConditions] = useState<AutomationCondition[]>([]);
  const [actions, setActions] = useState<AutomationAction[]>([
    { type: 'SEND_NOTIFICATION', params: { title: '', message: '' } }
  ]);
  const [wfActive, setWfActive] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    setTitle(t('automations_title'));
    dispatch(getAutomationWorkflows()).catch((err) =>
      showSnackBar(getErrorMessage(err), 'error')
    );
    dispatch(getUsersMini()).catch(() => null);
    dispatch(getTeamsMini()).catch(() => null);
  }, []);

  useEffect(() => {
    if (tabIndex === 1) {
      dispatch(
        getAutomationLogs(
          logsPage,
          logsSize,
          filterWorkflowId ? Number(filterWorkflowId) : null
        )
      ).catch((err) => showSnackBar(getErrorMessage(err), 'error'));
    }
  }, [tabIndex, logsPage, logsSize, filterWorkflowId]);

  const openNewBuilder = () => {
    setEditingId(null);
    setWfName('');
    setWfDesc('');
    setTriggerEvent('WORK_ORDER_CREATED');
    setConditions([]);
    setActions([
      {
        type: 'CREATE_WORK_ORDER',
        params: { title: '', priority: 'HIGH', description: '' }
      }
    ]);
    setWfActive(true);
    setOpenBuilder(true);
  };

  const openEditBuilder = (wf: AutomationWorkflow) => {
    setEditingId(wf.id);
    setWfName(wf.name);
    setWfDesc(wf.description || '');
    setTriggerEvent(wf.triggerEvent);
    setConditions(wf.conditions || []);
    setActions(
      wf.actions && wf.actions.length > 0
        ? wf.actions
        : [{ type: 'SEND_NOTIFICATION', params: {} }]
    );
    setWfActive(wf.active);
    setOpenBuilder(true);
  };

  const handleSave = async () => {
    if (!wfName.trim()) {
      showSnackBar(t('required_name'), 'error');
      return;
    }
    if (actions.length === 0) {
      showSnackBar(t('automations_at_least_one_action'), 'error');
      return;
    }
    setSaving(true);
    const payload = {
      name: wfName.trim(),
      description: wfDesc.trim() || undefined,
      triggerEvent,
      conditions,
      actions,
      active: wfActive
    };
    try {
      if (editingId) {
        await dispatch(updateAutomationWorkflow(editingId, payload));
        showSnackBar(t('automations_updated'), 'success');
      } else {
        await dispatch(createAutomationWorkflow(payload));
        showSnackBar(t('automations_created'), 'success');
      }
      setOpenBuilder(false);
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const updateActionParam = (
    idx: number,
    key: string,
    val: string | number
  ) => {
    const next = [...actions];
    next[idx] = {
      ...next[idx],
      params: {
        ...(next[idx].params || {}),
        [key]: val
      }
    };
    setActions(next);
  };

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        mb={2}
      >
        <Box>
          <Typography variant="h3">{t('automations_title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('automations_subtitle')}
          </Typography>
        </Box>
        {tabIndex === 0 ? (
          <Button
            variant="contained"
            startIcon={<AddTwoToneIcon />}
            onClick={openNewBuilder}
          >
            {t('automations_add')}
          </Button>
        ) : (
          <IconButton
            onClick={() =>
              dispatch(
                getAutomationLogs(
                  logsPage,
                  logsSize,
                  filterWorkflowId ? Number(filterWorkflowId) : null
                )
              )
            }
          >
            <RefreshTwoToneIcon />
          </IconButton>
        )}
      </Stack>

      <Card>
        <Tabs
          value={tabIndex}
          onChange={(_, v) => setTabIndex(v)}
          sx={{ px: 2, pt: 1, borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label={t('automations_rules_tab')} />
          <Tab label={t('automations_logs_tab')} />
        </Tabs>

        <CardContent>
          {tabIndex === 0 && (
            <>
              {loadingWorkflows ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <CircularProgress />
                </Box>
              ) : workflows.length === 0 ? (
                <Typography
                  align="center"
                  color="text.secondary"
                  sx={{ py: 4 }}
                >
                  {t('automations_empty')}
                </Typography>
              ) : (
                <Stack spacing={2}>
                  {workflows.map((wf) => (
                    <Card key={wf.id} variant="outlined">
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
                              <BoltTwoToneIcon color="primary" />
                              <Typography variant="h4">{wf.name}</Typography>
                              <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={t(`automation_trigger_${wf.triggerEvent}`)}
                              />
                            </Stack>
                            {wf.description && (
                              <Typography
                                variant="body2"
                                color="text.secondary"
                                mb={1}
                              >
                                {wf.description}
                              </Typography>
                            )}
                            <Stack
                              direction="row"
                              spacing={1}
                              alignItems="center"
                              flexWrap="wrap"
                            >
                              <Chip
                                size="small"
                                label={`${t('automations_when')}: ${t(
                                  `automation_trigger_${wf.triggerEvent}`
                                )}`}
                              />
                              <ArrowForwardIcon fontSize="small" />
                              <Chip
                                size="small"
                                variant="outlined"
                                label={`${t('automations_if')}: ${
                                  wf.conditions.length > 0
                                    ? wf.conditions
                                        .map(
                                          (c) =>
                                            `${c.field} ${c.operator} ${c.value}`
                                        )
                                        .join(' & ')
                                    : t('automations_always')
                                }`}
                              />
                              <ArrowForwardIcon fontSize="small" />
                              {wf.actions.map((act, idx) => (
                                <Chip
                                  key={idx}
                                  size="small"
                                  color="secondary"
                                  label={`${idx + 1}. ${t(
                                    `automation_action_${act.type}`
                                  )}`}
                                />
                              ))}
                            </Stack>
                          </Box>

                          <Stack direction="row" spacing={1} alignItems="center">
                            <Switch
                              checked={wf.active}
                              onChange={(e) =>
                                dispatch(
                                  toggleAutomationWorkflow(
                                    wf.id,
                                    e.target.checked
                                  )
                                )
                              }
                            />
                            <IconButton onClick={() => openEditBuilder(wf)}>
                              <EditTwoToneIcon color="primary" />
                            </IconButton>
                            <IconButton
                              onClick={() =>
                                dispatch(deleteAutomationWorkflow(wf.id))
                              }
                            >
                              <DeleteTwoToneIcon color="error" />
                            </IconButton>
                          </Stack>
                        </Stack>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              )}
            </>
          )}

          {tabIndex === 1 && (
            <Stack spacing={2}>
              <TextField
                select
                size="small"
                label={t('automations_filter_rule')}
                value={filterWorkflowId}
                onChange={(e) => {
                  setFilterWorkflowId(e.target.value);
                  setLogsPage(0);
                }}
                sx={{ maxWidth: 320 }}
              >
                <MenuItem value="">{t('all')}</MenuItem>
                {workflows.map((wf) => (
                  <MenuItem key={wf.id} value={String(wf.id)}>
                    {wf.name}
                  </MenuItem>
                ))}
              </TextField>

              {loadingLogs ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <>
                  <TableContainer>
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableCell>{t('date')}</TableCell>
                          <TableCell>{t('name')}</TableCell>
                          <TableCell>{t('automations_trigger')}</TableCell>
                          <TableCell>{t('automations_entity_id')}</TableCell>
                          <TableCell>{t('status')}</TableCell>
                          <TableCell>{t('automations_actions_summary')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {logs.content.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} align="center">
                              {t('automations_empty_logs')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          logs.content.map((log) => (
                            <TableRow key={log.id} hover>
                              <TableCell>
                                {getFormattedDate(log.executedAt)}
                              </TableCell>
                              <TableCell>{log.workflowName || '—'}</TableCell>
                              <TableCell>
                                {log.triggerEvent
                                  ? t(`automation_trigger_${log.triggerEvent}`)
                                  : '—'}
                              </TableCell>
                              <TableCell>
                                {log.triggerEntityId != null
                                  ? `#${log.triggerEntityId}`
                                  : '—'}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  label={log.status}
                                  color={
                                    log.status === 'SUCCESS'
                                      ? 'success'
                                      : 'error'
                                  }
                                />
                              </TableCell>
                              <TableCell>
                                {log.status === 'SUCCESS'
                                  ? log.executedActionsSummary || '—'
                                  : log.errorMessage || '—'}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    component="div"
                    count={logs.totalElements}
                    page={logsPage}
                    onPageChange={(_, p) => setLogsPage(p)}
                    rowsPerPage={logsSize}
                    onRowsPerPageChange={(e) => {
                      setLogsSize(parseInt(e.target.value, 10));
                      setLogsPage(0);
                    }}
                  />
                </>
              )}
            </Stack>
          )}
        </CardContent>
      </Card>

      {/* Step-by-step Visual Builder Dialog */}
      <Dialog
        open={openBuilder}
        onClose={() => setOpenBuilder(false)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          {editingId ? t('automations_edit') : t('automations_add')}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  label={t('name')}
                  value={wfName}
                  onChange={(e) => setWfName(e.target.value)}
                  required
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  label={t('description')}
                  value={wfDesc}
                  onChange={(e) => setWfDesc(e.target.value)}
                  fullWidth
                />
              </Grid>
            </Grid>

            <FormControlLabel
              control={
                <Switch
                  checked={wfActive}
                  onChange={(e) => setWfActive(e.target.checked)}
                />
              }
              label={t('active')}
            />

            {/* Step 1: When X happens */}
            <Card variant="outlined" sx={{ bgcolor: 'action.hover' }}>
              <CardContent>
                <Typography variant="h4" gutterBottom>
                  1. {t('automations_step_when')}
                </Typography>
                <TextField
                  select
                  label={t('automations_trigger')}
                  value={triggerEvent}
                  onChange={(e) =>
                    setTriggerEvent(e.target.value as AutomationTriggerEvent)
                  }
                  fullWidth
                >
                  {TRIGGER_EVENTS.map((ev) => (
                    <MenuItem key={ev} value={ev}>
                      {t(`automation_trigger_${ev}`)}
                    </MenuItem>
                  ))}
                </TextField>
              </CardContent>
            </Card>

            {/* Step 2: If conditions Y match */}
            <Card variant="outlined">
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1.5}
                >
                  <Typography variant="h4">
                    2. {t('automations_step_if')}
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<AddTwoToneIcon />}
                    onClick={() =>
                      setConditions([
                        ...conditions,
                        { field: 'priority', operator: 'EQUALS', value: 'HIGH' }
                      ])
                    }
                  >
                    {t('automations_add_condition')}
                  </Button>
                </Stack>
                {conditions.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">
                    {t('automations_no_conditions')}
                  </Typography>
                ) : (
                  <Stack spacing={1.5}>
                    {conditions.map((cond, idx) => (
                      <Grid
                        container
                        spacing={1.5}
                        alignItems="center"
                        key={idx}
                      >
                        <Grid item xs={12} sm={4}>
                          <TextField
                            select
                            size="small"
                            label={t('field')}
                            value={cond.field}
                            onChange={(e) => {
                              const next = [...conditions];
                              next[idx] = {
                                ...next[idx],
                                field: e.target.value
                              };
                              setConditions(next);
                            }}
                            fullWidth
                          >
                            {CONDITION_FIELDS.map((f) => (
                              <MenuItem key={f} value={f}>
                                {f}
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid item xs={12} sm={3}>
                          <TextField
                            select
                            size="small"
                            label={t('automations_operator')}
                            value={cond.operator}
                            onChange={(e) => {
                              const next = [...conditions];
                              next[idx] = {
                                ...next[idx],
                                operator: e.target
                                  .value as AutomationConditionOperator
                              };
                              setConditions(next);
                            }}
                            fullWidth
                          >
                            {CONDITION_OPERATORS.map((op) => (
                              <MenuItem key={op} value={op}>
                                {op}
                              </MenuItem>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid item xs={10} sm={4}>
                          <TextField
                            size="small"
                            label={t('value')}
                            value={cond.value}
                            onChange={(e) => {
                              const next = [...conditions];
                              next[idx] = {
                                ...next[idx],
                                value: e.target.value
                              };
                              setConditions(next);
                            }}
                            fullWidth
                          />
                        </Grid>
                        <Grid item xs={2} sm={1}>
                          <IconButton
                            onClick={() =>
                              setConditions(
                                conditions.filter((_, i) => i !== idx)
                              )
                            }
                          >
                            <DeleteTwoToneIcon color="error" />
                          </IconButton>
                        </Grid>
                      </Grid>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>

            {/* Step 3: Do Z1, Z2... */}
            <Card variant="outlined">
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={1.5}
                >
                  <Typography variant="h4">
                    3. {t('automations_step_then')}
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<AddTwoToneIcon />}
                    onClick={() =>
                      setActions([
                        ...actions,
                        {
                          type: 'SEND_NOTIFICATION',
                          params: { title: '', message: '' }
                        }
                      ])
                    }
                  >
                    {t('automations_add_action')}
                  </Button>
                </Stack>
                <Stack spacing={2}>
                  {actions.map((action, idx) => (
                    <Card key={idx} variant="outlined">
                      <CardContent>
                        <Stack spacing={1.5}>
                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                          >
                            <Typography fontWeight={600}>
                              {t('automations_action_step')} #{idx + 1}
                            </Typography>
                            <IconButton
                              disabled={actions.length === 1}
                              onClick={() =>
                                setActions(actions.filter((_, i) => i !== idx))
                              }
                            >
                              <DeleteTwoToneIcon color="error" />
                            </IconButton>
                          </Stack>

                          <TextField
                            select
                            size="small"
                            label={t('type')}
                            value={action.type}
                            onChange={(e) => {
                              const next = [...actions];
                              next[idx] = {
                                type: e.target.value as AutomationActionType,
                                params: {}
                              };
                              setActions(next);
                            }}
                            fullWidth
                          >
                            {ACTION_TYPES.map((at) => (
                              <MenuItem key={at} value={at}>
                                {t(`automation_action_${at}`)}
                              </MenuItem>
                            ))}
                          </TextField>

                          {action.type === 'CREATE_WORK_ORDER' && (
                            <Grid container spacing={1.5}>
                              <Grid item xs={12} sm={6}>
                                <TextField
                                  size="small"
                                  label={t('title')}
                                  value={action.params?.title || ''}
                                  onChange={(e) =>
                                    updateActionParam(
                                      idx,
                                      'title',
                                      e.target.value
                                    )
                                  }
                                  fullWidth
                                />
                              </Grid>
                              <Grid item xs={12} sm={6}>
                                <TextField
                                  select
                                  size="small"
                                  label={t('priority')}
                                  value={action.params?.priority || 'HIGH'}
                                  onChange={(e) =>
                                    updateActionParam(
                                      idx,
                                      'priority',
                                      e.target.value
                                    )
                                  }
                                  fullWidth
                                >
                                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map(
                                    (p) => (
                                      <MenuItem key={p} value={p}>
                                        {t(p)}
                                      </MenuItem>
                                    )
                                  )}
                                </TextField>
                              </Grid>
                              <Grid item xs={12}>
                                <TextField
                                  size="small"
                                  label={t('description')}
                                  value={action.params?.description || ''}
                                  onChange={(e) =>
                                    updateActionParam(
                                      idx,
                                      'description',
                                      e.target.value
                                    )
                                  }
                                  fullWidth
                                />
                              </Grid>
                            </Grid>
                          )}

                          {action.type === 'ASSIGN_USER' && (
                            <TextField
                              select
                              size="small"
                              label={t('user')}
                              value={action.params?.userId ?? ''}
                              onChange={(e) =>
                                updateActionParam(
                                  idx,
                                  'userId',
                                  Number(e.target.value)
                                )
                              }
                              fullWidth
                            >
                              {usersMini.map((u) => (
                                <MenuItem key={u.id} value={u.id}>
                                  {u.firstName} {u.lastName}
                                </MenuItem>
                              ))}
                            </TextField>
                          )}

                          {action.type === 'ASSIGN_TEAM' && (
                            <TextField
                              select
                              size="small"
                              label={t('team')}
                              value={action.params?.teamId ?? ''}
                              onChange={(e) =>
                                updateActionParam(
                                  idx,
                                  'teamId',
                                  Number(e.target.value)
                                )
                              }
                              fullWidth
                            >
                              {teamsMini.map((tm) => (
                                <MenuItem key={tm.id} value={tm.id}>
                                  {tm.name}
                                </MenuItem>
                              ))}
                            </TextField>
                          )}

                          {action.type === 'CHANGE_PRIORITY' && (
                            <TextField
                              select
                              size="small"
                              label={t('priority')}
                              value={action.params?.priority || 'HIGH'}
                              onChange={(e) =>
                                updateActionParam(
                                  idx,
                                  'priority',
                                  e.target.value
                                )
                              }
                              fullWidth
                            >
                              {(['NONE', 'LOW', 'MEDIUM', 'HIGH'] as const).map(
                                (p) => (
                                  <MenuItem key={p} value={p}>
                                    {t(p)}
                                  </MenuItem>
                                )
                              )}
                            </TextField>
                          )}

                          {action.type === 'SEND_NOTIFICATION' && (
                            <Grid container spacing={1.5}>
                              <Grid item xs={12} sm={6}>
                                <TextField
                                  size="small"
                                  label={t('title')}
                                  value={action.params?.title || ''}
                                  onChange={(e) =>
                                    updateActionParam(
                                      idx,
                                      'title',
                                      e.target.value
                                    )
                                  }
                                  fullWidth
                                />
                              </Grid>
                              <Grid item xs={12} sm={6}>
                                <TextField
                                  select
                                  size="small"
                                  label={t('user')}
                                  value={action.params?.userId ?? ''}
                                  onChange={(e) =>
                                    updateActionParam(
                                      idx,
                                      'userId',
                                      e.target.value
                                        ? Number(e.target.value)
                                        : ''
                                    )
                                  }
                                  fullWidth
                                >
                                  <MenuItem value="">
                                    {t('automations_admins_or_assignee')}
                                  </MenuItem>
                                  {usersMini.map((u) => (
                                    <MenuItem key={u.id} value={u.id}>
                                      {u.firstName} {u.lastName}
                                    </MenuItem>
                                  ))}
                                </TextField>
                              </Grid>
                              <Grid item xs={12}>
                                <TextField
                                  size="small"
                                  label={t('message')}
                                  value={action.params?.message || ''}
                                  onChange={(e) =>
                                    updateActionParam(
                                      idx,
                                      'message',
                                      e.target.value
                                    )
                                  }
                                  fullWidth
                                />
                              </Grid>
                            </Grid>
                          )}
                        </Stack>
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenBuilder(false)}>{t('cancel')}</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? <CircularProgress size={20} /> : t('save')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default AutomationsPage;
