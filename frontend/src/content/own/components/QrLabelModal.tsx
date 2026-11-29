import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography
} from '@mui/material';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import PrintIcon from '@mui/icons-material/Print';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { QRCodeCanvas } from 'qrcode.react';

interface QrLabelModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  // Absolute URL encoded in the QR
  value: string;
  fileName?: string;
  modalTitle?: string;
  codeBadge?: string;
  subtitle?: string;
  calloutText?: string;
  previewPath?: string;
}

const QR_SIZE = 260;

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export default function QrLabelModal({
  open,
  onClose,
  title,
  value,
  fileName = 'qr-label',
  modalTitle,
  codeBadge,
  subtitle,
  calloutText,
  previewPath
}: QrLabelModalProps) {
  const { t }: { t: any } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const wrapText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const handleDownload = () => {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas) return;
    const width = Math.max(qrCanvas.width + 80, 420);
    const height = qrCanvas.height + 200;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = '#1976d2';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, out.width - 20, out.height - 20);

    let y = 40;
    ctx.fillStyle = '#111827';
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(title, out.width / 2, y, out.width - 48);
    y += 26;

    if (codeBadge) {
      ctx.fillStyle = '#1976d2';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(codeBadge, out.width / 2, y, out.width - 48);
      y += 22;
    }

    if (subtitle) {
      ctx.fillStyle = '#4b5563';
      ctx.font = '13px sans-serif';
      const lines = wrapText(ctx, subtitle, out.width - 56).slice(0, 2);
      lines.forEach((line) => {
        ctx.fillText(line, out.width / 2, y, out.width - 48);
        y += 18;
      });
    }

    const qrX = (out.width - qrCanvas.width) / 2;
    ctx.drawImage(qrCanvas, qrX, y + 6);
    y += qrCanvas.height + 32;

    if (calloutText) {
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(calloutText, out.width / 2, y, out.width - 48);
      y += 20;
    }

    ctx.fillStyle = '#6b7280';
    ctx.font = '11px sans-serif';
    ctx.fillText(value, out.width / 2, y, out.width - 48);

    const link = document.createElement('a');
    link.href = out.toDataURL('image/png');
    link.download = `${fileName}.png`;
    link.click();
  };

  const handlePrint = () => {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas) return;
    const dataUrl = qrCanvas.toDataURL('image/png');
    const printWindow = window.open('', '_blank', 'width=640,height=780');
    if (!printWindow) return;
    printWindow.document.write(`<html>
  <head>
    <title>${escapeHtml(title)}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; margin: 0; padding: 24px; background: #fff; }
      .card { border: 3px solid #1976d2; border-radius: 16px; padding: 24px 28px; max-width: 360px; width: 100%; text-align: center; box-sizing: border-box; }
      h1 { font-size: 20px; margin: 0 0 6px; color: #111827; }
      .code { display: inline-block; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 999px; padding: 4px 12px; font-family: monospace; font-size: 13px; font-weight: 700; margin-bottom: 8px; }
      .loc { font-size: 13px; color: #4b5563; margin: 0 0 14px; }
      img { width: 240px; height: 240px; margin: 4px auto; display: block; }
      .callout { font-size: 15px; font-weight: 700; color: #111827; margin: 14px 0 6px; }
      .url { font-size: 10px; color: #6b7280; word-break: break-all; margin: 0; }
      @media print { body { padding: 0; } .card { box-shadow: none; } }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${escapeHtml(title)}</h1>
      ${codeBadge ? `<div class="code">${escapeHtml(codeBadge)}</div>` : ''}
      ${subtitle ? `<p class="loc">${escapeHtml(subtitle)}</p>` : ''}
      <img src="${dataUrl}" />
      ${calloutText ? `<p class="callout">${escapeHtml(calloutText)}</p>` : ''}
      <p class="url">${escapeHtml(value)}</p>
    </div>
  </body>
</html>`);
    printWindow.document.close();
    printWindow.onafterprint = () => printWindow.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 300);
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
        <Typography variant="h5" fontWeight={700}>
          {modalTitle || t('qr_label')}
        </Typography>
        <IconButton onClick={onClose} size="small">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <Stack alignItems="center" spacing={2} sx={{ pb: 1 }}>
          <Box
            sx={{
              width: '100%',
              border: '2px solid',
              borderColor: 'primary.main',
              borderRadius: 2,
              p: 2.5,
              bgcolor: '#ffffff',
              color: '#111827',
              textAlign: 'center',
              boxShadow: 1
            }}
          >
            <Typography variant="h5" fontWeight={700} gutterBottom>
              {title}
            </Typography>
            {codeBadge && (
              <Box
                sx={{
                  display: 'inline-block',
                  px: 1.5,
                  py: 0.25,
                  mb: 1,
                  borderRadius: 10,
                  bgcolor: '#eff6ff',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  fontFamily: 'monospace',
                  fontSize: 13,
                  fontWeight: 700
                }}
              >
                {codeBadge}
              </Box>
            )}
            {subtitle && (
              <Typography
                variant="body2"
                sx={{ color: '#4b5563', mb: 1.5 }}
              >
                {subtitle}
              </Typography>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'center', my: 1 }}>
              <QRCodeCanvas
                ref={canvasRef}
                value={value}
                size={QR_SIZE}
                level="M"
                marginSize={2}
              />
            </Box>
            {calloutText && (
              <Typography
                variant="subtitle1"
                fontWeight={700}
                sx={{ mt: 1.5, color: '#111827' }}
              >
                {calloutText}
              </Typography>
            )}
            <Typography
              variant="caption"
              sx={{ color: '#6b7280', wordBreak: 'break-all', display: 'block', mt: 0.5 }}
            >
              {value}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="center">
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleDownload}
            >
              {t('download_png')}
            </Button>
            <Button
              variant="contained"
              startIcon={<PrintIcon />}
              onClick={handlePrint}
            >
              {t('print')}
            </Button>
            {previewPath && (
              <Button
                variant="text"
                endIcon={<OpenInNewIcon />}
                onClick={() => window.open(previewPath, '_blank')}
              >
                {t('open')}
              </Button>
            )}
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
