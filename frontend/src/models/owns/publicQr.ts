import { ApprovalStatus } from './approval';
import { Priority } from './workOrder';

export interface PublicAssetQrDTO {
  id: number;
  name: string;
  publicQrCode: string;
  model?: string | null;
  serialNumber?: string | null;
  categoryName?: string | null;
  locationName?: string | null;
  locationHierarchy?: string | null;
  customerName?: string | null;
  companyName?: string | null;
}

export interface PublicQrRequestCreateDTO {
  qrCode: string;
  title: string;
  description?: string;
  priority: Priority;
  reporterName?: string;
  reporterEmail?: string;
  reporterPhone?: string;
  fileIds?: number[];
}

export interface PublicQrRequestResponseDTO {
  id: number;
  customId: string;
  title: string;
  priority: Priority;
  approvalStatus?: ApprovalStatus | null;
  assetName?: string | null;
  publicQrCode: string;
  locationHierarchy?: string | null;
  reporterName?: string | null;
  reporterEmail?: string | null;
  reporterPhone?: string | null;
  createdAt: string;
}

export interface PublicQrTicketStatusDTO {
  id: number;
  customId: string;
  title: string;
  priority: Priority;
  cancelled: boolean;
  approvalStatus?: ApprovalStatus | null;
  workOrderId?: number | null;
  workOrderCustomId?: string | null;
  workOrderStatus?: string | null;
  assetName?: string | null;
  locationHierarchy?: string | null;
  createdAt: string;
}

/**
 * Extracts the normalized public asset QR token from URLs such as
 * https://kelocode.com/request-qr/AST-000001, https://kelocode.comAST-000001,
 * or raw tokens like AST-000001.
 */
export function extractQrCodeFromScan(rawValue: string): string {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/AST-[A-Za-z0-9-]+/i);
  if (match) {
    return match[0].toUpperCase();
  }
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1].trim();
    }
  } catch {
    // Not a full URL
  }
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/').filter(Boolean);
    return (parts[parts.length - 1] || '').trim();
  }
  return trimmed;
}
