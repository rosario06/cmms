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
  Grid,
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
import AccountBalanceWalletTwoToneIcon from '@mui/icons-material/AccountBalanceWalletTwoTone';
import PaymentsTwoToneIcon from '@mui/icons-material/PaymentsTwoTone';
import PercentTwoToneIcon from '@mui/icons-material/PercentTwoTone';
import PendingActionsTwoToneIcon from '@mui/icons-material/PendingActionsTwoTone';
import CheckCircleTwoToneIcon from '@mui/icons-material/CheckCircleTwoTone';
import { Helmet } from 'react-helmet-async';
import { useTranslation } from 'react-i18next';
import { useContext, useEffect, useState } from 'react';
import { useDispatch, useSelector } from '../../../store';
import { CompanySettingsContext } from '../../../contexts/CompanySettingsContext';
import { CustomSnackBarContext } from '../../../contexts/CustomSnackBarContext';
import {
  createTechnicianPayout,
  getMarketplaceFinanceSummary
} from '../../../slices/marketplace';
import { TechnicianPendingPayout } from '../../../models/owns/marketplace';
import { getErrorMessage } from '../../../utils/api';

export default function MarketplaceFinance() {
  const { t }: { t: any } = useTranslation();
  const dispatch = useDispatch();
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const { getFormattedDate } = useContext(CompanySettingsContext);
  const { financeSummary, loadingFinance } = useSelector(
    (state) => state.marketplace
  );

  const [tab, setTab] = useState<number>(0);
  const [payoutTarget, setPayoutTarget] =
    useState<TechnicianPendingPayout | null>(null);
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [settling, setSettling] = useState<boolean>(false);

  useEffect(() => {
    dispatch(getMarketplaceFinanceSummary()).catch((err) =>
      showSnackBar(getErrorMessage(err), 'error')
    );
  }, []);

  const handleSettlePayout = async () => {
    if (!payoutTarget) return;
    setSettling(true);
    try {
      await dispatch(
        createTechnicianPayout({
          technicianProfileId: payoutTarget.technicianProfileId,
          referenceNumber: referenceNumber.trim() || undefined
        })
      );
      showSnackBar(t('mkt_payout_success'), 'success');
      setPayoutTarget(null);
      setReferenceNumber('');
    } catch (err) {
      showSnackBar(getErrorMessage(err), 'error');
    } finally {
      setSettling(false);
    }
  };

  const currency = financeSummary?.currency || 'DOP';

  return (
    <>
      <Helmet>
        <title>{t('mkt_finance_title')}</title>
      </Helmet>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Typography variant="h2" gutterBottom>
          {t('mkt_finance_title')}
        </Typography>
        <Typography variant="subtitle1" color="text.secondary" sx={{ mb: 3 }}>
          {t('mkt_finance_subtitle')}
        </Typography>

        {loadingFinance && !financeSummary ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <CircularProgress />
          </Box>
        ) : (
          <Stack spacing={3}>
            <Grid container spacing={2.5}>
              <Grid item xs={12} sm={6} md={3}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          {t('mkt_gross_volume')}
                        </Typography>
                        <Typography variant="h3" fontWeight={700}>
                          {currency} {(financeSummary?.grossVolume ?? 0).toLocaleString()}
                        </Typography>
                      </Box>
                      <PaymentsTwoToneIcon color="primary" fontSize="large" />
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          {t('mkt_platform_commissions')}
                        </Typography>
                        <Typography variant="h3" fontWeight={700} color="success.main">
                          {currency}{' '}
                          {(financeSummary?.platformCommissionTotal ?? 0).toLocaleString()}
                        </Typography>
                      </Box>
                      <PercentTwoToneIcon color="success" fontSize="large" />
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          {t('mkt_pending_payouts')}
                        </Typography>
                        <Typography variant="h3" fontWeight={700} color="warning.main">
                          {currency}{' '}
                          {(financeSummary?.pendingPayoutsTotal ?? 0).toLocaleString()}
                        </Typography>
                      </Box>
                      <PendingActionsTwoToneIcon color="warning" fontSize="large" />
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          {t('mkt_paid_out_total')}
                        </Typography>
                        <Typography variant="h3" fontWeight={700}>
                          {currency} {(financeSummary?.paidOutTotal ?? 0).toLocaleString()}
                        </Typography>
                      </Box>
                      <AccountBalanceWalletTwoToneIcon color="info" fontSize="large" />
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            {/* Pending Payouts by Technician */}
            {financeSummary && financeSummary.pendingTechnicians.length > 0 && (
              <Card>
                <CardContent>
                  <Typography variant="h4" gutterBottom>
                    {t('mkt_pending_technician_payouts')}
                  </Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>{t('mkt_technician')}</TableCell>
                          <TableCell>{t('mkt_tx_count')}</TableCell>
                          <TableCell>{t('mkt_net_amount')}</TableCell>
                          <TableCell align="right">{t('actions')}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {financeSummary.pendingTechnicians.map((pt) => (
                          <TableRow key={pt.technicianProfileId}>
                            <TableCell>
                              <Typography fontWeight={700}>
                                {pt.technicianName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {pt.technicianEmail}
                              </Typography>
                            </TableCell>
                            <TableCell>{pt.readyCount}</TableCell>
                            <TableCell>
                              {pt.currency} {pt.pendingAmount.toLocaleString()}
                            </TableCell>
                            <TableCell align="right">
                              <Button
                                size="small"
                                variant="contained"
                                startIcon={<CheckCircleTwoToneIcon />}
                                onClick={() => setPayoutTarget(pt)}
                              >
                                {t('mkt_settle_payout')}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            )}

            <Card>
              <Tabs
                value={tab}
                onChange={(_, v) => setTab(v)}
                sx={{ px: 2, pt: 1, borderBottom: 1, borderColor: 'divider' }}
              >
                <Tab label={t('mkt_transactions_tab')} />
                <Tab label={t('mkt_payouts_tab')} />
              </Tabs>
              <CardContent>
                {tab === 0 && (
                  financeSummary?.transactions.length ? (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>{t('id')}</TableCell>
                            <TableCell>{t('work_order')}</TableCell>
                            <TableCell>{t('mkt_technician')}</TableCell>
                            <TableCell>{t('mkt_provider')}</TableCell>
                            <TableCell>{t('mkt_gross')}</TableCell>
                            <TableCell>{t('mkt_commission')}</TableCell>
                            <TableCell>{t('mkt_net_amount')}</TableCell>
                            <TableCell>{t('mkt_payout_status')}</TableCell>
                            <TableCell>{t('date')}</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {financeSummary.transactions.map((tx) => (
                            <TableRow key={tx.id}>
                              <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                {tx.transactionCode}
                              </TableCell>
                              <TableCell>{tx.workOrderCustomId || tx.workOrderTitle}</TableCell>
                              <TableCell>{tx.technicianName || '-'}</TableCell>
                              <TableCell>{tx.paymentProvider}</TableCell>
                              <TableCell>
                                {tx.currency} {tx.grossAmount.toLocaleString()}
                              </TableCell>
                              <TableCell>
                                {tx.currency} {tx.platformCommissionAmount.toLocaleString()} (
                                {tx.platformCommissionPercent}%)
                              </TableCell>
                              <TableCell sx={{ fontWeight: 700 }}>
                                {tx.currency} {tx.technicianNetAmount.toLocaleString()}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  color={
                                    tx.payoutStatus === 'PAID_OUT'
                                      ? 'success'
                                      : 'warning'
                                  }
                                  label={tx.payoutStatus}
                                />
                              </TableCell>
                              <TableCell>{getFormattedDate(tx.paidAt || tx.createdAt)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  ) : (
                    <Alert severity="info">{t('mkt_no_transactions')}</Alert>
                  )
                )}

                {tab === 1 && (
                  financeSummary?.payouts.length ? (
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>{t('id')}</TableCell>
                            <TableCell>{t('mkt_technician')}</TableCell>
                            <TableCell>{t('mkt_net_amount')}</TableCell>
                            <TableCell>{t('mkt_reference')}</TableCell>
                            <TableCell>{t('status')}</TableCell>
                            <TableCell>{t('date')}</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {financeSummary.payouts.map((po) => (
                            <TableRow key={po.id}>
                              <TableCell sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                {po.payoutNumber}
                              </TableCell>
                              <TableCell>{po.technicianName}</TableCell>
                              <TableCell>
                                {po.currency} {po.totalAmount.toLocaleString()}
                              </TableCell>
                              <TableCell>{po.referenceNumber || '-'}</TableCell>
                              <TableCell>
                                <Chip size="small" color="success" label={po.status} />
                              </TableCell>
                              <TableCell>{getFormattedDate(po.processedAt || po.createdAt)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  ) : (
                    <Alert severity="info">{t('mkt_no_payouts')}</Alert>
                  )
                )}
              </CardContent>
            </Card>
          </Stack>
        )}

        <Dialog
          open={Boolean(payoutTarget)}
          onClose={() => setPayoutTarget(null)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>{t('mkt_settle_payout')}</DialogTitle>
          <DialogContent>
            {payoutTarget && (
              <Stack spacing={2} sx={{ mt: 1 }}>
                <Typography>
                  {payoutTarget.technicianName} —{' '}
                  <strong>
                    {payoutTarget.currency} {payoutTarget.pendingAmount.toLocaleString()}
                  </strong>
                </Typography>
                <TextField
                  label={t('mkt_reference')}
                  placeholder="ACH-0019283"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  fullWidth
                />
              </Stack>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPayoutTarget(null)}>{t('cancel')}</Button>
            <Button
              variant="contained"
              onClick={handleSettlePayout}
              disabled={settling}
            >
              {t('mkt_confirm_payout')}
            </Button>
          </DialogActions>
        </Dialog>
      </Container>
    </>
  );
}
