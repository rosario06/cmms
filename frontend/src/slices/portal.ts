import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';
import type { AppThunk } from 'src/store';
import api from '../utils/api';
import { revertAll } from 'src/utils/redux';
import {
  PortalContext,
  PortalRequest,
  PortalRequestCreate,
  PortalWorkOrder
} from '../models/owns/portal';
import { ApprovalRequest } from '../models/owns/approval';
import File from '../models/owns/file';

const basePath = 'portal';

interface PortalState {
  context: PortalContext | null;
  requests: PortalRequest[];
  workOrders: PortalWorkOrder[];
  approvals: ApprovalRequest[];
  loading: boolean;
}

const initialState: PortalState = {
  context: null,
  requests: [],
  workOrders: [],
  approvals: [],
  loading: false
};

const slice = createSlice({
  name: 'portal',
  initialState,
  extraReducers: (builder) => builder.addCase(revertAll, () => initialState),
  reducers: {
    setContext(state, action: PayloadAction<{ context: PortalContext | null }>) {
      state.context = action.payload.context;
    },
    setRequests(state, action: PayloadAction<{ requests: PortalRequest[] }>) {
      state.requests = action.payload.requests;
    },
    addRequest(state, action: PayloadAction<{ request: PortalRequest }>) {
      state.requests = [action.payload.request, ...state.requests];
    },
    setWorkOrders(state, action: PayloadAction<{ workOrders: PortalWorkOrder[] }>) {
      state.workOrders = action.payload.workOrders;
    },
    setApprovals(state, action: PayloadAction<{ approvals: ApprovalRequest[] }>) {
      state.approvals = action.payload.approvals;
    },
    updateApproval(state, action: PayloadAction<{ approval: ApprovalRequest }>) {
      state.approvals = state.approvals.map((a) =>
        a.id === action.payload.approval.id ? action.payload.approval : a
      );
    },
    setLoading(state, action: PayloadAction<{ loading: boolean }>) {
      state.loading = action.payload.loading;
    }
  }
});

export const reducer = slice.reducer;

const customerQuery = (customerId?: number | null) =>
  customerId ? `?customerId=${customerId}` : '';

export const getPortalAll =
  (customerId?: number | null): AppThunk =>
  async (dispatch) => {
    const q = customerQuery(customerId);
    try {
      dispatch(slice.actions.setLoading({ loading: true }));
      const [context, requests, workOrders, approvals] = await Promise.all([
        api.get<PortalContext>(`${basePath}/me${q}`),
        api.get<PortalRequest[]>(`${basePath}/requests${q}`),
        api.get<PortalWorkOrder[]>(`${basePath}/work-orders${q}`),
        api.get<ApprovalRequest[]>(`${basePath}/approvals${q}`)
      ]);
      dispatch(slice.actions.setContext({ context }));
      dispatch(slice.actions.setRequests({ requests }));
      dispatch(slice.actions.setWorkOrders({ workOrders }));
      dispatch(slice.actions.setApprovals({ approvals }));
    } finally {
      dispatch(slice.actions.setLoading({ loading: false }));
    }
  };

export const createPortalRequest =
  (data: PortalRequestCreate, customerId?: number | null): AppThunk =>
  async (dispatch) => {
    const q = customerQuery(customerId);
    const created = await api.post<PortalRequest>(
      `${basePath}/requests${q}`,
      data
    );
    dispatch(slice.actions.addRequest({ request: created }));
    return created;
  };

export const uploadPortalFiles = async (
  files: globalThis.File[],
  customerId?: number | null
): Promise<File[]> => {
  const formData = new FormData();
  files.forEach((f) => formData.append('files', f));
  const q = customerQuery(customerId);
  return api.post<File[]>(`${basePath}/files${q}`, formData, { raw: true });
};

export const respondPortalApproval =
  (
    id: number,
    approved: boolean,
    comment: string,
    customerId?: number | null
  ): AppThunk =>
  async (dispatch) => {
    const q = customerQuery(customerId);
    const updated = await api.post<ApprovalRequest>(
      `${basePath}/approvals/${id}/respond${q}`,
      { approved, comment }
    );
    dispatch(slice.actions.updateApproval({ approval: updated }));
    return updated;
  };

export default slice;
