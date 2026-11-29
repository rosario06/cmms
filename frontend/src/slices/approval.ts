import type { PayloadAction } from '@reduxjs/toolkit';
import { createSlice } from '@reduxjs/toolkit';
import type { AppThunk } from 'src/store';
import api from '../utils/api';
import { revertAll } from 'src/utils/redux';
import {
  ApprovalRequest,
  ApprovalRule,
  ApprovalRuleInput,
  ApprovalStatus
} from '../models/owns/approval';

const basePath = 'approvals';

interface ApprovalState {
  rules: ApprovalRule[];
  requests: ApprovalRequest[];
  loadingRules: boolean;
  loadingRequests: boolean;
}

const initialState: ApprovalState = {
  rules: [],
  requests: [],
  loadingRules: false,
  loadingRequests: false
};

const slice = createSlice({
  name: 'approvals',
  initialState,
  extraReducers: (builder) => builder.addCase(revertAll, () => initialState),
  reducers: {
    setRules(state, action: PayloadAction<{ rules: ApprovalRule[] }>) {
      state.rules = action.payload.rules;
    },
    addRule(state, action: PayloadAction<{ rule: ApprovalRule }>) {
      state.rules = [action.payload.rule, ...state.rules];
    },
    editRule(state, action: PayloadAction<{ rule: ApprovalRule }>) {
      state.rules = state.rules.map((r) =>
        r.id === action.payload.rule.id ? action.payload.rule : r
      );
    },
    deleteRule(state, action: PayloadAction<{ id: number }>) {
      state.rules = state.rules.filter((r) => r.id !== action.payload.id);
    },
    setRequests(state, action: PayloadAction<{ requests: ApprovalRequest[] }>) {
      state.requests = action.payload.requests;
    },
    editRequest(state, action: PayloadAction<{ request: ApprovalRequest }>) {
      state.requests = state.requests.map((r) =>
        r.id === action.payload.request.id ? action.payload.request : r
      );
    },
    setLoadingRules(state, action: PayloadAction<{ loading: boolean }>) {
      state.loadingRules = action.payload.loading;
    },
    setLoadingRequests(state, action: PayloadAction<{ loading: boolean }>) {
      state.loadingRequests = action.payload.loading;
    }
  }
});

export const reducer = slice.reducer;

export const getApprovalRules = (): AppThunk => async (dispatch) => {
  try {
    dispatch(slice.actions.setLoadingRules({ loading: true }));
    const rules = await api.get<ApprovalRule[]>(`${basePath}/rules`);
    dispatch(slice.actions.setRules({ rules }));
  } finally {
    dispatch(slice.actions.setLoadingRules({ loading: false }));
  }
};

export const createApprovalRule =
  (data: ApprovalRuleInput): AppThunk =>
  async (dispatch) => {
    const rule = await api.post<ApprovalRule>(`${basePath}/rules`, data);
    dispatch(slice.actions.addRule({ rule }));
    return rule;
  };

export const updateApprovalRule =
  (id: number, data: ApprovalRuleInput): AppThunk =>
  async (dispatch) => {
    const rule = await api.patch<ApprovalRule>(`${basePath}/rules/${id}`, data);
    dispatch(slice.actions.editRule({ rule }));
    return rule;
  };

export const toggleApprovalRule =
  (id: number, active: boolean): AppThunk =>
  async (dispatch) => {
    const rule = await api.patch<ApprovalRule>(
      `${basePath}/rules/${id}/toggle?active=${active}`,
      {}
    );
    dispatch(slice.actions.editRule({ rule }));
    return rule;
  };

export const deleteApprovalRule =
  (id: number): AppThunk =>
  async (dispatch) => {
    await api.deletes(`${basePath}/rules/${id}`);
    dispatch(slice.actions.deleteRule({ id }));
  };

export const getApprovalRequests =
  (status?: ApprovalStatus | ''): AppThunk =>
  async (dispatch) => {
    try {
      dispatch(slice.actions.setLoadingRequests({ loading: true }));
      const q = status ? `?status=${status}` : '';
      const requests = await api.get<ApprovalRequest[]>(
        `${basePath}/requests${q}`
      );
      dispatch(slice.actions.setRequests({ requests }));
    } finally {
      dispatch(slice.actions.setLoadingRequests({ loading: false }));
    }
  };

export const respondApprovalRequest =
  (id: number, approved: boolean, comment: string): AppThunk =>
  async (dispatch) => {
    const request = await api.post<ApprovalRequest>(
      `${basePath}/requests/${id}/respond`,
      { approved, comment }
    );
    dispatch(slice.actions.editRequest({ request }));
    return request;
  };

export default slice;
