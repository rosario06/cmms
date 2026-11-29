import * as React from 'react';
import { useCallback, useContext, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Divider, Text, useTheme } from 'react-native-paper';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import {
  checkoutWorkOrder,
  getPortalApprovals,
  getPortalWorkOrders,
  PortalApprovalItem,
  PortalWorkOrderItem,
  respondPortalApproval
} from '../../utils/fieldApi';

export default function PortalApprovalsPaymentsScreen() {
  const theme = useTheme();
  const { showSnackBar } = useContext(CustomSnackBarContext);
  const [approvals, setApprovals] = useState<PortalApprovalItem[]>([]);
  const [payableOrders, setPayableOrders] = useState<PortalWorkOrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [apps, wos] = await Promise.all([
        getPortalApprovals(),
        getPortalWorkOrders()
      ]);
      setApprovals(apps);
      setPayableOrders(
        wos.filter((w) => (w.billableAmount ?? 0) > 0 && !w.paid)
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApproval = async (id: number, approved: boolean) => {
    setBusyId(`app-${id}`);
    try {
      await respondPortalApproval(id, approved);
      showSnackBar(
        approved ? 'Aprobación registrada' : 'Solicitud rechazada',
        'success'
      );
      await loadData();
    } catch {
      showSnackBar('No se pudo procesar la aprobación', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handlePayOrder = async (woId: number) => {
    setBusyId(`pay-${woId}`);
    try {
      await checkoutWorkOrder(woId, 'CARD');
      showSnackBar('Pago procesado exitosamente', 'success');
      await loadData();
    } catch {
      showSnackBar('No se pudo procesar el pago', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={loadData} />
      }
    >
      <Text variant="titleMedium" style={styles.sectionTitle}>
        Aprobaciones Pendientes ({approvals.length})
      </Text>
      {approvals.length === 0 ? (
        <Text variant="bodySmall" style={styles.empty}>
          No tienes cotizaciones ni aprobaciones pendientes.
        </Text>
      ) : (
        approvals.map((item) => (
          <Card key={item.id} style={styles.card}>
            <Card.Content>
              <View style={styles.rowBetween}>
                <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                  {item.entityCustomId || `#${item.entityId}`} •{' '}
                  {item.entityTitle || item.entityType}
                </Text>
                <Chip compact>
                  Nivel {item.currentLevel}/{item.totalLevels}
                </Chip>
              </View>
              {item.amount != null && (
                <Text variant="bodySmall" style={styles.meta}>
                  Monto estimado: ${item.amount.toFixed(2)}
                </Text>
              )}
              {item.status === 'PENDING' && item.canCurrentUserAct && (
                <View style={styles.actions}>
                  <Button
                    mode="contained"
                    loading={busyId === `app-${item.id}`}
                    disabled={!!busyId}
                    onPress={() => handleApproval(item.id, true)}
                    style={{ flex: 1 }}
                  >
                    Aprobar
                  </Button>
                  <Button
                    mode="outlined"
                    textColor={theme.colors.error}
                    disabled={!!busyId}
                    onPress={() => handleApproval(item.id, false)}
                    style={{ flex: 1 }}
                  >
                    Rechazar
                  </Button>
                </View>
              )}
            </Card.Content>
          </Card>
        ))
      )}

      <Divider style={{ marginVertical: 16 }} />

      <Text variant="titleMedium" style={styles.sectionTitle}>
        Pagos Pendientes ({payableOrders.length})
      </Text>
      {payableOrders.length === 0 ? (
        <Text variant="bodySmall" style={styles.empty}>
          No tienes servicios pendientes de pago.
        </Text>
      ) : (
        payableOrders.map((wo) => (
          <Card key={wo.id} style={styles.card}>
            <Card.Content>
              <View style={styles.rowBetween}>
                <Text variant="titleSmall" style={{ fontWeight: '700', flex: 1 }}>
                  #{wo.customId} • {wo.title}
                </Text>
                <Chip compact>
                  {wo.currency || 'USD'} {wo.billableAmount?.toFixed(2)}
                </Chip>
              </View>
              <Button
                mode="contained"
                icon="credit-card-outline"
                loading={busyId === `pay-${wo.id}`}
                disabled={!!busyId}
                onPress={() => handlePayOrder(wo.id)}
                style={{ marginTop: 12 }}
              >
                Pagar Servicio
              </Button>
            </Card.Content>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 100 },
  sectionTitle: { fontWeight: '700', marginBottom: 10 },
  card: { marginBottom: 10, borderRadius: 10 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  meta: { color: '#666', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  empty: { color: '#777', marginBottom: 12 }
});
