import { api } from './api';

/** Public catalog (MM4, MM5, MM9). Lists return { items, page, limit, total }. */
export const getDesignations = (params = {}) =>
  api.get('/designations', { limit: 50, ...params });

/** Accepts an ObjectId or a slug. */
export const getDesignation = (idOrSlug) =>
  api.get(`/designations/${encodeURIComponent(idOrSlug)}`);

export const getDomains = (params = {}) => api.get('/domains', { limit: 50, ...params });

/** params: { designationId, domainId, durationMonths, page, limit } */
export const getPlans = (params = {}) => api.get('/internship-plans', { limit: 100, ...params });

/** Day titles only (never SOP content) for the locked schedule preview. */
export const getSchedulePreview = (planId) =>
  api.get(`/internship-plans/${encodeURIComponent(planId)}/schedule-preview`);

/** Public group discount & team size bounds configured by Admin. */
export const getGroupPricing = () => api.get('/group-pricing');

/** Distinct standardized college names for autocomplete. */
export const getColleges = (q = '') => api.get('/colleges', q ? { q } : {});

// Partner Internships (Public & Admin Catalog)
export const getPartnerInternships = (params = {}) => api.get('/internships', params);
export const getPartnerInternshipQuote = (params = {}) => api.get('/internships/quote', params);
export const getPartnerInternship = (id) => api.get(`/internships/${encodeURIComponent(id)}`);
export const createPartnerInternship = (data) => api.post('/admin/internships', data);
export const updatePartnerInternship = (id, data) => api.put(`/admin/internships/${encodeURIComponent(id)}`, data);
export const deletePartnerInternship = (id) => api.delete(`/admin/internships/${encodeURIComponent(id)}`);
export const resetPartnerInternships = () => api.post('/admin/internships/reset');
export const uploadPartnerLogo = (file) => {
  const form = new FormData();
  form.append('logo', file);
  return api.post('/admin/internships/logo', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

