import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { AppThunk } from '../store';
import api from '../utils/api';
import {
  MarketplaceFinanceSummary,
  MarketplaceServiceOrderCreate,
  MarketplaceTransaction,
  PublicTrackingData,
  TechnicianPayout,
  TechnicianProfile,
  TechnicianProfileUpdate,
  WorkOrderTrackingStatus
} from '../models/owns/marketplace';

interface MarketplaceState {
  technicians: TechnicianProfile[];
  myProfile: TechnicianProfile | null;
  companyProfiles: TechnicianProfile[];
  financeSummary: MarketplaceFinanceSummary | null;
  loading: boolean;
  loadingFinance: boolean;
}

const initialState: MarketplaceState = {
  technicians: [],
  myProfile: null,
  companyProfiles: [],
  financeSummary: null,
  loading: false,
  loadingFinance: false
};

const slice = createSlice({
  name: 'marketplace',
  initialState,
  reducers: {
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setLoadingFinance(state, action: PayloadAction<boolean>) {
      state.loadingFinance = action.payload;
    },
    setTechnicians(state, action: PayloadAction<TechnicianProfile[]>) {
      state.technicians = action.payload;
    },
    setMyProfile(state, action: PayloadAction<TechnicianProfile | null>) {
      state.myProfile = action.payload;
    },
    setCompanyProfiles(state, action: PayloadAction<TechnicianProfile[]>) {
      state.companyProfiles = action.payload;
    },
    setFinanceSummary(
      state,
      action: PayloadAction<MarketplaceFinanceSummary | null>
    ) {
      state.financeSummary = action.payload;
    }
  }
});

export const reducer = slice.reducer;

export const searchMarketplaceTechnicians =
  (params?: {
    lat?: number | null;
    lng?: number | null;
    specialty?: string;
    sortBy?: 'DISTANCE' | 'RATING' | 'PRICE';
  }) =>
  async (dispatch: any): Promise<TechnicianProfile[]> => {
    dispatch(slice.actions.setLoading(true));
    try {
      const q = new URLSearchParams();
      if (params?.lat != null) q.set('lat', String(params.lat));
      if (params?.lng != null) q.set('lng', String(params.lng));
      if (params?.specialty) q.set('specialty', params.specialty);
      if (params?.sortBy) q.set('sortBy', params.sortBy);
      const qs = q.toString();
      const data = await api.get<TechnicianProfile[]>(
        `marketplace/technicians/search${qs ? `?${qs}` : ''}`
      );
      dispatch(slice.actions.setTechnicians(data));
      return data;
    } finally {
      dispatch(slice.actions.setLoading(false));
    }
  };

export const getMyTechnicianProfile =
  () => async (dispatch: any): Promise<TechnicianProfile> => {
    const profile = await api.get<TechnicianProfile>('marketplace/profile/me');
    dispatch(slice.actions.setMyProfile(profile));
    return profile;
  };

export const updateMyTechnicianProfile =
  (dto: TechnicianProfileUpdate) =>
  async (dispatch: any): Promise<TechnicianProfile> => {
    const profile = await api.patch<TechnicianProfile>(
      'marketplace/profile/me',
      dto
    );
    dispatch(slice.actions.setMyProfile(profile));
    return profile;
  };

export const getCompanyTechnicianProfiles =
  () => async (dispatch: any): Promise<TechnicianProfile[]> => {
    const list = await api.get<TechnicianProfile[]>('marketplace/profiles');
    dispatch(slice.actions.setCompanyProfiles(list));
    return list;
  };

export const updateTechnicianProfileByAdmin =
  (
    userId: number,
    dto: TechnicianProfileUpdate
  ) =>
  async (dispatch: any): Promise<TechnicianProfile> => {
    const updated = await api.patch<TechnicianProfile>(
      `marketplace/profiles/${userId}`,
      dto
    );
    await dispatch(getCompanyTechnicianProfiles());
    return updated;
  };

export const smartAssignWorkOrder = async (
  workOrderId: number,
  body?: {
    technicianProfileId?: number;
    technicianUserId?: number;
    autoSelect?: boolean;
    preferredSpecialty?: string;
  }
): Promise<TechnicianProfile> => {
  return api.post<TechnicianProfile>(
    `work-orders/${workOrderId}/smart-assign`,
    body || { autoSelect: true }
  );
};

export const createMarketplaceOrder = async (
  dto: MarketplaceServiceOrderCreate
): Promise<any> => {
  return api.post('marketplace/orders', dto);
};

export const startWorkOrderRoute = async (
  workOrderId: number,
  lat?: number,
  lng?: number
): Promise<PublicTrackingData> => {
  const q = new URLSearchParams();
  if (lat != null) q.set('lat', String(lat));
  if (lng != null) q.set('lng', String(lng));
  const qs = q.toString();
  return api.post<PublicTrackingData>(
    `tracking/work-orders/${workOrderId}/start-route${qs ? `?${qs}` : ''}`,
    {}
  );
};

export const sendTrackingPing = async (payload: {
  workOrderId: number;
  latitude: number;
  longitude: number;
  speedKmh?: number;
  heading?: number;
  trackingStatus?: WorkOrderTrackingStatus;
}): Promise<PublicTrackingData> => {
  return api.post<PublicTrackingData>('tracking/ping', payload);
};

export const updateTrackingStatus = async (
  workOrderId: number,
  status: WorkOrderTrackingStatus
): Promise<PublicTrackingData> => {
  return api.post<PublicTrackingData>(
    `tracking/work-orders/${workOrderId}/status?status=${encodeURIComponent(status)}`,
    {}
  );
};

export const checkoutWorkOrder = async (
  workOrderId: number,
  dto?: {
    amount?: number;
    currency?: string;
    provider?: string;
    paymentMethodToken?: string;
    cardLast4?: string;
  }
): Promise<MarketplaceTransaction> => {
  return api.post<MarketplaceTransaction>(
    `payments/checkout/${workOrderId}`,
    dto || {}
  );
};

export const getMarketplaceFinanceSummary =
  () => async (dispatch: any): Promise<MarketplaceFinanceSummary> => {
    dispatch(slice.actions.setLoadingFinance(true));
    try {
      const data = await api.get<MarketplaceFinanceSummary>(
        'payments/finance/summary'
      );
      dispatch(slice.actions.setFinanceSummary(data));
      return data;
    } finally {
      dispatch(slice.actions.setLoadingFinance(false));
    }
  };

export const createTechnicianPayout =
  (dto: {
    technicianProfileId: number;
    referenceNumber?: string;
    transactionIds?: number[];
  }) =>
  async (dispatch: any): Promise<TechnicianPayout> => {
    const res = await api.post<TechnicianPayout>('payments/payouts', dto);
    await dispatch(getMarketplaceFinanceSummary());
    return res;
  };

export default slice;
