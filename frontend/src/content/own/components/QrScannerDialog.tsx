import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import QrCodeScannerTwoToneIcon from '@mui/icons-material/QrCodeScannerTwoTone';
import { Html5Qrcode } from 'html5-qrcode';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { extractQrCodeFromScan } from '../../../models/owns/publicQr';

interface QrScannerDialogProps {
  open: boolean;
  onClose: () => void;
  onDetected: (qrCode: string) => void;
}

export default function QrScannerDialog({
  open,
  onClose,
  onDetected
}: QrScannerDialogProps) {
  const { t }: { t: any } = useTranslation();
  const [readerId] = useState(
    () => `qr-scanner-${Math.random().toString(36).slice(2, 10)}`
  );
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const handledRef = useRef<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState<string>('');

  useEffect(() => {
    if (!open) {
      return;
    }
    handledRef.current = false;
    setCameraError(null);
    let cancelled = false;
    let instance: Html5Qrcode | null = null;

    const timer = setTimeout(async () => {
      if (cancelled) return;
      const el = document.getElementById(readerId);
      if (!el) return;
      try {
        instance = new Html5Qrcode(readerId);
        scannerRef.current = instance;
        await instance.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          (decodedText) => {
            if (handledRef.current) return;
            const code = extractQrCodeFromScan(decodedText);
            if (!code) return;
            handledRef.current = true;
            instance
              ?.stop()
              .catch(() => {})
              .finally(() => {
                onDetected(code);
              });
          },
          () => {
            // Ignore frame-by-frame decode misses
          }
        );
      } catch (err: any) {
        if (!cancelled) {
          setCameraError(
            err?.message || t('qr_scanner_camera_unavailable')
          );
        }
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      const current = scannerRef.current || instance;
      scannerRef.current = null;
      if (current) {
        try {
          if (current.isScanning) {
            current.stop().catch(() => {});
          }
          current.clear();
        } catch {
          // Ignore cleanup failure when scanner did not start
        }
      }
    };
  }, [open, readerId]);

  const handleManualSubmit = () => {
    const code = extractQrCodeFromScan(manualCode);
    if (!code) return;
    onDetected(code);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <QrCodeScannerTwoToneIcon color="primary" />
          <Typography variant="h5" fontWeight={700}>
            {t('portal_scan_qr')}
          </Typography>
        </Stack>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            {t('qr_scanner_hint')}
          </Typography>
          <Box
            id={readerId}
            sx={{
              width: '100%',
              minHeight: 260,
              bgcolor: '#111827',
              borderRadius: 2,
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          />
          {cameraError && (
            <Alert severity="warning">{cameraError}</Alert>
          )}
          <Divider>{t('qr_manual_entry')}</Divider>
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth
              size="small"
              label={t('service_qr_code')}
              placeholder="AST-000001"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleManualSubmit();
                }
              }}
            />
            <Button
              variant="contained"
              onClick={handleManualSubmit}
              disabled={!manualCode.trim()}
            >
              {t('open')}
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
