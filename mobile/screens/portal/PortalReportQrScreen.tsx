import * as React from 'react';
import { useContext, useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import {
  Button,
  Card,
  Chip,
  SegmentedButtons,
  Text,
  TextInput,
  useTheme
} from 'react-native-paper';
import * as ImagePicker from 'expo-image-picker';
import { CustomSnackBarContext } from '../../contexts/CustomSnackBarContext';
import useAuth from '../../hooks/useAuth';
import {
  createPublicQrRequest,
  getPublicAssetByQr,
  PublicAssetQrDTO,
  uploadPublicQrImage
} from '../../utils/fieldApi';
import { PortalTabScreenProps } from '../../types';

export default function PortalReportQrScreen({
  navigation
}: PortalTabScreenProps<'PortalReportQr'>) {
  const theme = useTheme();
  const { user } = useAuth();
  const { showSnackBar } = useContext(CustomSnackBarContext);

  const [qrInput, setQrInput] = useState('');
  const [asset, setAsset] = useState<PublicAssetQrDTO | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('MEDIUM');
  const [photo, setPhoto] = useState<{
    uri: string;
    name: string;
    type: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<string | null>(null);

  const lookupQr = async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    // Support full URLs like https://kelocode.com/request-qr/AST-000001
    const extracted = trimmed.includes('/')
      ? trimmed.split('/').filter(Boolean).pop() || trimmed
      : trimmed;

    setQrInput(extracted);
    setLookingUp(true);
    setCreatedTicket(null);
    try {
      const info = await getPublicAssetByQr(extracted);
      setAsset(info);
    } catch {
      setAsset(null);
      showSnackBar('No se encontró ningún equipo con ese código QR', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const handleScanQr = () => {
    navigation.navigate('SelectBarcode', {
      onChange: (data: string) => {
        lookupQr(data);
      }
    });
  };

  const handleTakePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showSnackBar('Permiso de cámara requerido para adjuntar foto', 'error');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7
    });
    if (!result.canceled && result.assets?.length) {
      const picked = result.assets[0];
      setPhoto({
        uri: picked.uri,
        name: picked.fileName || `evidencia-${Date.now()}.jpg`,
        type: picked.mimeType || 'image/jpeg'
      });
    }
  };

  const handleSubmit = async () => {
    if (!asset) {
      showSnackBar('Escanea o ingresa un código QR válido primero', 'error');
      return;
    }
    if (!title.trim()) {
      showSnackBar('Ingresa un título para la falla', 'error');
      return;
    }

    setSubmitting(true);
    try {
      let fileIds: number[] = [];
      if (photo) {
        const uploaded = await uploadPublicQrImage(asset.publicQrCode, photo);
        fileIds = uploaded.map((f) => f.id);
      }

      const resp = await createPublicQrRequest({
        qrCode: asset.publicQrCode,
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        reporterName: `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
        reporterEmail: user?.email,
        reporterPhone: user?.phone,
        fileIds
      });

      setCreatedTicket(resp.customId);
      setTitle('');
      setDescription('');
      setPhoto(null);
      showSnackBar(`Solicitud ${resp.customId} enviada correctamente`, 'success');
    } catch {
      showSnackBar('No se pudo enviar la solicitud de servicio', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Card style={styles.card}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.title}>
            Reportar Falla por QR
          </Text>
          <Text variant="bodySmall" style={{ color: '#666', marginBottom: 12 }}>
            Escanea la etiqueta QR del equipo para identificarlo al instante.
          </Text>
          <Button
            mode="contained"
            icon="qrcode-scan"
            onPress={handleScanQr}
            style={{ marginBottom: 12 }}
          >
            Escanear QR del Equipo
          </Button>
          <View style={styles.row}>
            <TextInput
              label="Código QR (ej. AST-000001)"
              value={qrInput}
              onChangeText={setQrInput}
              mode="outlined"
              dense
              style={{ flex: 1 }}
            />
            <Button
              mode="outlined"
              loading={lookingUp}
              onPress={() => lookupQr(qrInput)}
              style={{ marginLeft: 8, justifyContent: 'center' }}
            >
              Buscar
            </Button>
          </View>
        </Card.Content>
      </Card>

      {createdTicket && (
        <Card style={[styles.card, { backgroundColor: '#e8f5e9' }]}>
          <Card.Content>
            <Text variant="titleSmall" style={{ color: '#2e7d32', fontWeight: '700' }}>
              Ticket {createdTicket} creado exitosamente
            </Text>
            <Text variant="bodySmall" style={{ color: '#2e7d32' }}>
              Puedes seguir el progreso en la pestaña "Mis Órdenes".
            </Text>
          </Card.Content>
        </Card>
      )}

      {asset && (
        <Card style={styles.card}>
          <Card.Content>
            <View style={styles.assetHeader}>
              <Text variant="titleMedium" style={{ fontWeight: '700', flex: 1 }}>
                {asset.name}
              </Text>
              <Chip compact>{asset.publicQrCode}</Chip>
            </View>
            {!!asset.locationHierarchy && (
              <Text variant="bodySmall" style={{ color: '#555', marginTop: 4 }}>
                Ubicación: {asset.locationHierarchy}
              </Text>
            )}
            {!!asset.model && (
              <Text variant="bodySmall" style={{ color: '#555' }}>
                Modelo: {asset.model}
              </Text>
            )}

            <TextInput
              label="¿Qué falla presenta el equipo?"
              value={title}
              onChangeText={setTitle}
              mode="outlined"
              style={{ marginTop: 14 }}
            />
            <TextInput
              label="Detalles adicionales"
              value={description}
              onChangeText={setDescription}
              mode="outlined"
              multiline
              numberOfLines={3}
              style={{ marginTop: 10 }}
            />
            <Text variant="labelMedium" style={{ marginTop: 12, marginBottom: 6 }}>
              Prioridad
            </Text>
            <SegmentedButtons
              value={priority}
              onValueChange={setPriority}
              buttons={[
                { value: 'LOW', label: 'Baja' },
                { value: 'MEDIUM', label: 'Media' },
                { value: 'HIGH', label: 'Alta' }
              ]}
            />

            <Button
              mode="outlined"
              icon="camera"
              onPress={handleTakePhoto}
              style={{ marginTop: 14 }}
            >
              {photo ? 'Cambiar Foto de Evidencia' : 'Tomar Foto de Evidencia'}
            </Button>

            {photo && (
              <Image
                source={{ uri: photo.uri }}
                style={{ height: 160, borderRadius: 8, marginTop: 10 }}
              />
            )}

            <Button
              mode="contained"
              loading={submitting}
              disabled={submitting}
              onPress={handleSubmit}
              style={{ marginTop: 16 }}
            >
              Enviar Solicitud
            </Button>
          </Card.Content>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 100 },
  card: { marginBottom: 14, borderRadius: 12 },
  title: { fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center' },
  assetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  }
});
