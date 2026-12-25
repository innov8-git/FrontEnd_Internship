import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Input, Modal } from '@/shared/components/ui';
import { AuthContext } from '@/shared/context/AuthContext';
import { ROUTES, STORAGE_KEYS, paths } from '@/shared/constants';
import { getDomainProjects } from '@/services/projectService';
import { initiateHdfcCheckout } from '@/services/paymentService';
import { HdfcCheckout } from '@/features/enrollment/components/gateways/HdfcCheckout';
import * as authService from '@/services/authService';
import { getPartnerInternshipQuote } from '@/services/internshipService';
import { PartnerLogo } from './PartnerLogo';
import {
  calculateInternshipPrice,
  formatInr,
  getStoredPartnerCompanies,
  parseDurationMonths,
} from '../data/companyInternshipsStore';
import { queryClient } from '@/services/queryClient';
import { queryKeys } from '@/services/queryKeys';
import { useDebounce } from '@/shared/hooks';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  FileText,
  FolderGit2,
  Globe,
  Loader2,
  Lock,
  Phone,
  Send,
  Sparkles,
  Tag,
  Users,
} from '@/shared/icons';
import { cn } from '@/shared/utils/cn';

/**
 * ThemedSelect
 * Accessible dropdown styled with the platform's warm brand design system.
 * Replaces browser-native OS popups with themed floating option menus.
 */
function ThemedSelect({
  id,
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option',
  error,
  className,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen]);

  const selectedOption = options.find((opt) => (typeof opt === 'object' ? opt.value : opt) === value);
  const selectedLabel =
    (typeof selectedOption === 'object' ? selectedOption.label : selectedOption) ??
    value ??
    placeholder;

  return (
    <div className={cn('relative', className)} ref={containerRef}>
      {label && (
        <label
          htmlFor={id}
          onClick={() => setIsOpen((prev) => !prev)}
          className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 cursor-pointer"
        >
          {label}
        </label>
      )}

      {/* Accessible native select preserved for form submissions & test runners */}
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="sr-only"
        tabIndex={-1}
      >
        {options.map((opt) => {
          const optValue = typeof opt === 'object' ? opt.value : opt;
          const optLabel = typeof opt === 'object' ? opt.label : opt;
          return (
            <option key={optValue} value={optValue}>
              {optLabel}
            </option>
          );
        })}
      </select>

      {/* Custom Themed Trigger Button */}
      <button
        type="button"
        id={`${id}-trigger`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'flex w-full items-center justify-between rounded-xl border bg-white px-3.5 py-2.5 text-sm text-left shadow-xs transition-all',
          'dark:bg-slate-900',
          error
            ? 'border-rose-500 ring-1 ring-rose-500/50 text-slate-900 dark:text-white dark:border-rose-500'
            : isOpen
              ? 'border-brand-500 ring-2 ring-brand-500/20 text-slate-900 dark:text-white dark:border-brand-400 dark:ring-brand-400/20'
              : 'border-slate-300 text-slate-800 hover:border-slate-400 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-600',
        )}
      >
        <span className="truncate font-medium">{selectedLabel}</span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200',
            isOpen && 'rotate-180 text-brand-600 dark:text-brand-400',
          )}
        />
      </button>

      {error && (
        <p className="mt-1 text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      )}

      {/* Custom Themed Floating Dropdown Menu */}
      {isOpen && (
        <div
          role="listbox"
          aria-labelledby={`${id}-trigger`}
          className="absolute z-50 left-0 right-0 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200/90 bg-white p-1.5 shadow-xl ring-1 ring-black/5 animate-in fade-in-0 zoom-in-95 duration-100 dark:border-slate-800 dark:bg-slate-900 dark:ring-white/10"
        >
          {options.map((opt) => {
            const optValue = typeof opt === 'object' ? opt.value : opt;
            const optLabel = typeof opt === 'object' ? opt.label : opt;
            const isSelected = optValue === value;
            return (
              <button
                key={optValue}
                type="button"
                onClick={() => {
                  onChange(optValue);
                  setIsOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors text-left',
                  isSelected
                    ? 'bg-brand-50 text-brand-700 font-semibold dark:bg-brand-950/60 dark:text-brand-300'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                )}
              >
                <span>{optLabel}</span>
                {isSelected && (
                  <Check className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * InternshipDetailsModal
 * Modular modal displaying comprehensive role overviews, 12/13 roles and responsibilities,
 * skills required, real-world deliverables, and application workflows.
 * Supports switching between Web and App development tracks.
 */
export function InternshipDetailsModal({
  partner: propPartner,
  initialRole,
  open,
  onClose,
  initialTab = 'details',
  initialStep = 1,
  enrollment = null,
}) {
  const auth = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const partner = useMemo(() => {
    if (propPartner) return propPartner;
    if (!enrollment) return null;
    const companies = getStoredPartnerCompanies() || [];
    const desigName = enrollment.plan?.designation?.name || '';
    const domainName = enrollment.plan?.domain?.name || '';
    const found = companies.find(
      (c) =>
        c.roles?.some(
          (r) =>
            r.designation?.toLowerCase() === desigName.toLowerCase() ||
            r.role?.toLowerCase() === desigName.toLowerCase()
        ) ||
        c.domain?.toLowerCase() === domainName.toLowerCase() ||
        c.assignedDomains?.some((d) => d.toLowerCase() === domainName.toLowerCase())
    );
    return (
      found ||
      companies[0] || {
        name: 'Alfre Partner Network',
        verified: true,
        domain: domainName || 'Technology',
        roles: [
          {
            id: 'role-1',
            role: desigName || 'Intern',
            designation: desigName || 'Intern',
            track: enrollment.track || 'web',
          },
        ],
      }
    );
  }, [propPartner, enrollment]);

  const [activeTab, setActiveTab] = useState(enrollment ? 'apply' : initialTab);
  const [applyStep, setApplyStep] = useState(initialStep || (enrollment ? 3 : 1));
  const [domainProjects, setDomainProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedRole, setSelectedRole] = useState(null);
  const [isPaying, setIsPaying] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [demoResult, setDemoResult] = useState(null);
  const [hdfcOrder, setHdfcOrder] = useState(null);
  const [checkoutError, setCheckoutError] = useState(null);
  const [serverQuote, setServerQuote] = useState(null);
  const [errors, setErrors] = useState({});
  const [referralCode, setReferralCode] = useState('');
  const [referralError, setReferralError] = useState(null);
  const [verifiedTpo, setVerifiedTpo] = useState(null);
  const [isCheckingReferral, setIsCheckingReferral] = useState(false);
  const referralSeqRef = useRef(0);
  const debouncedReferralCode = useDebounce(referralCode.trim().toUpperCase(), 400);
  const [formData, setFormData] = useState({
    fullName: auth?.user?.name || '',
    email: auth?.user?.email || '',
    phone: '',
    college: '',
    selectedDomain: '',
    duration: '3 Months',
    graduationYear: '2026',
    frontendGithubUrl: '',
    backendGithubUrl: '',
    preferredTrack: 'web',
  });

  const handleApplyTabClick = () => {
    if (auth && !auth.isAuthenticated) {
      navigate(paths.login(location.pathname === '/' ? ROUTES.CATALOG : location.pathname + location.search));
      return;
    }
    setErrors({});
    setApplyStep(1);
    setActiveTab('apply');
  };

  const authUserRef = useRef(auth?.user);
  authUserRef.current = auth?.user;

  useEffect(() => {
    if (auth?.user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || auth.user.name || '',
        email: prev.email || auth.user.email || '',
        college: prev.college || auth.user.college || '',
        phone: prev.phone || auth.user.phone || '',
      }));
    }
  }, [auth]);

  // Sync state when modal opens or partner/initialRole/enrollment changes
  useEffect(() => {
    if (partner) {
      const currentUser = authUserRef.current;
      const defaultRole =
        initialRole ||
        partner.roles?.[0] ||
        partner.internship;
      setSelectedRole(defaultRole);
      const defaultDomain =
        enrollment?.plan?.domain?.name ||
        partner.assignedDomains?.[0] ||
        partner.domain ||
        '';
      const durMonths = enrollment?.plan?.durationMonths;
      const defaultDur = durMonths ? `${durMonths} Month${durMonths > 1 ? 's' : ''}` : '3 Months';

      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || currentUser?.name || '',
        email: prev.email || currentUser?.email || '',
        college: prev.college || currentUser?.college || '',
        phone: prev.phone || currentUser?.phone || '',
        preferredTrack: enrollment?.track || defaultRole?.track || 'web',
        selectedDomain: defaultDomain,
        duration: defaultDur,
      }));
      setActiveTab(enrollment ? 'apply' : initialTab);
      setApplyStep(initialStep || (enrollment ? 3 : 1));
      setSelectedProject(enrollment?.project || null);
      setDomainProjects(enrollment?.project ? [enrollment.project] : []);
      setIsPaying(false);
      setPaymentSuccess(false);
      setErrors({});
      const existingRef = enrollment?.priceSnapshot?.referralCode || '';
      const params = new URLSearchParams(location.search || '');
      const urlRef = (params.get('ref') || params.get('code') || existingRef).trim().toUpperCase();
      setReferralCode(urlRef);
      setReferralError(null);
      setVerifiedTpo(null);
      setIsCheckingReferral(false);
    }
  }, [partner, initialRole, initialTab, initialStep, enrollment, open, location.search]);

  // Live validate optional TPO reference code when student enters it on Step 3
  useEffect(() => {
    const seq = ++referralSeqRef.current;

    if (!debouncedReferralCode) {
      setVerifiedTpo(null);
      setReferralError(null);
      setIsCheckingReferral(false);
      return;
    }

    if (debouncedReferralCode.length < 4) {
      setVerifiedTpo(null);
      setIsCheckingReferral(false);
      return;
    }

    setIsCheckingReferral(true);
    authService
      .validateReferralCode(debouncedReferralCode)
      .then((res) => {
        if (seq !== referralSeqRef.current) return;
        if (res?.valid) {
          setVerifiedTpo(res);
          setReferralError(null);
        } else {
          setVerifiedTpo(null);
          setReferralError('Invalid or inactive TPO reference code.');
        }
      })
      .catch(() => {
        if (seq !== referralSeqRef.current) return;
        setVerifiedTpo(null);
        setReferralError('Invalid or inactive TPO reference code. Please check with your TPO.');
      })
      .finally(() => {
        if (seq === referralSeqRef.current) {
          setIsCheckingReferral(false);
        }
      });
  }, [debouncedReferralCode]);

  // Fetch real backend projects under the selected domain when entering Step 2 or 3
  useEffect(() => {
    if (activeTab !== 'apply' || (applyStep !== 2 && applyStep !== 3) || !formData.selectedDomain) return;
    let isCancelled = false;
    setLoadingProjects(true);

    getDomainProjects(formData.selectedDomain)
      .then((res) => {
        if (isCancelled) return;
        const items = res?.items || res?.data?.items || (Array.isArray(res) ? res : []);
        setDomainProjects(items);
        if (items.length > 0) {
          const defaultProj = items.find((p) => p.isDefault) || items[0];
          setSelectedProject((prev) => {
            if (prev) {
              const prevId = prev.id || prev._id || prev.slug;
              const exists = items.find((p) => (p.id || p._id || p.slug) === prevId);
              if (exists) return exists;
            }
            return defaultProj;
          });
        }
      })
      .catch((err) => {
        if (isCancelled) return;
        console.warn('Could not fetch domain projects from backend:', err);
        setDomainProjects([]);
      })
      .finally(() => {
        if (!isCancelled) setLoadingProjects(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [activeTab, applyStep, formData.selectedDomain]);

  const currentRole =
    selectedRole || initialRole || partner?.role || partner?.roles?.[0] || partner?.internship;

  const localPriceBreakdown = useMemo(
    () =>
      calculateInternshipPrice({
        role: currentRole,
        partner,
        domainName: formData.selectedDomain,
        projectId: selectedProject?.id || selectedProject?._id,
        projectSlug: selectedProject?.slug,
        projectTitle: selectedProject?.title,
        duration: formData.duration,
      }),
    [
      currentRole,
      partner,
      formData.selectedDomain,
      selectedProject?.id,
      selectedProject?._id,
      selectedProject?.slug,
      selectedProject?.title,
      formData.duration,
    ],
  );

  // Sync authoritative quote from backend when Step 3 opens (fallback cleanly to localPriceBreakdown)
  useEffect(() => {
    let cancelled = false;
    if (!open || activeTab !== 'apply' || applyStep !== 3 || !partner) {
      return undefined;
    }

    const durationMonths = parseDurationMonths(formData.duration);
    setServerQuote(null);

    getPartnerInternshipQuote({
      internshipId: currentRole?.id,
      companyName: partner?.name,
      domainName: formData.selectedDomain,
      projectId: selectedProject?.id || selectedProject?._id,
      projectSlug: selectedProject?.slug,
      projectTitle: selectedProject?.title,
      durationMonths,
    })
      .then((res) => {
        const quote = res?.data || res;
        if (
          !cancelled &&
          quote &&
          Number.isFinite(Number(quote.basePrice)) &&
          Number.isFinite(Number(quote.payableAmount))
        ) {
          setServerQuote(quote);
        }
      })
      .catch(() => {
        // Offline/MSW fallback handled by localPriceBreakdown
      });

    return () => {
      cancelled = true;
    };
  }, [
    open,
    activeTab,
    applyStep,
    partner,
    currentRole?.id,
    formData.selectedDomain,
    selectedProject?.id,
    selectedProject?._id,
    selectedProject?.slug,
    selectedProject?.title,
    formData.duration,
  ]);

  const activePrice = useMemo(() => {
    if (enrollment?.priceSnapshot?.payableAmount) {
      const snap = enrollment.priceSnapshot;
      const payableAmountRaw = Number(snap.payableAmount);
      const inRupees = payableAmountRaw > 5000 ? Math.round(payableAmountRaw / 100) : payableAmountRaw;
      const inPaise = inRupees * 100;
      const baseRaw = Number(snap.basePrice) || Math.round(inRupees / 0.9);
      const baseInRupees = baseRaw > 5000 ? Math.round(baseRaw / 100) : Math.round(baseRaw);
      const discount = Number(snap.discountPercent) || 10;
      const discountAmount = Math.max(0, baseInRupees - inRupees);

      return {
        basePrice: baseInRupees,
        concessionPercent: discount,
        discountAmount,
        payableAmount: inRupees,
        payablePaise: inPaise,
      };
    }
    return currentRole?.pricing || !serverQuote ? localPriceBreakdown : serverQuote;
  }, [enrollment, currentRole, serverQuote, localPriceBreakdown]);

  if (!partner) return null;

  const validate = () => {
    const errs = {};
    const fullName = String(formData.fullName ?? '').trim();
    const email = String(formData.email ?? '').trim();
    const phone = String(formData.phone ?? '').trim();
    const college = String(formData.college ?? '').trim();
    const selectedDomain = String(formData.selectedDomain ?? '').trim();
    const duration = String(formData.duration ?? '').trim();
    const frontendGithubUrl = String(formData.frontendGithubUrl ?? '').trim();
    const backendGithubUrl = String(formData.backendGithubUrl ?? '').trim();

    if (!fullName) {
      errs.fullName = 'Please enter your full name.';
    } else if (fullName.length < 2) {
      errs.fullName = 'Full name must be at least 2 characters.';
    } else if (!/[a-zA-Z]/.test(fullName)) {
      errs.fullName = 'Full name must contain letters and cannot be only numbers.';
    }

    if (!email) {
      errs.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errs.email = 'Please enter a valid email address.';
    }

    if (!phone) {
      errs.phone = 'Please enter your contact phone number.';
    } else if (!/^\d{10}$/.test(phone)) {
      errs.phone = 'Please enter a valid 10-digit phone number.';
    }

    if (!college) {
      errs.college = 'Please enter your college or university name.';
    } else if (/^\d+$/.test(college.replace(/[\s\-_,.]/g, '')) || !/[a-zA-Z]/.test(college)) {
      errs.college = 'College or university name cannot be only numbers. Please enter a valid institution name.';
    } else if (college.replace(/[^a-zA-Z]/g, '').length < 2) {
      errs.college = 'College or university name must contain at least 2 letters.';
    } else if (college.length < 2) {
      errs.college = 'Please enter a valid institution name.';
    }

    if (!selectedDomain) {
      errs.selectedDomain = 'Please select a domain.';
    }

    if (!duration) {
      errs.duration = 'Please select an internship duration.';
    }

    if (frontendGithubUrl && !frontendGithubUrl.startsWith('https://github.com/')) {
      errs.frontendGithubUrl = 'Please enter a valid GitHub repo URL (https://github.com/...).';
    }
    if (backendGithubUrl && !backendGithubUrl.startsWith('https://github.com/')) {
      errs.backendGithubUrl = 'Please enter a valid GitHub repo URL (https://github.com/...).';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleBlur = (field) => {
    const val = String(formData[field] ?? '').trim();
    if (!val) return;
    if (field === 'college') {
      if (/^\d+$/.test(val.replace(/[\s\-_,.]/g, '')) || !/[a-zA-Z]/.test(val)) {
        setErrors((prev) => ({
          ...prev,
          college: 'College or university name cannot be only numbers. Please enter a valid institution name.',
        }));
      } else if (val.replace(/[^a-zA-Z]/g, '').length < 2) {
        setErrors((prev) => ({
          ...prev,
          college: 'College or university name must contain at least 2 letters.',
        }));
      }
    } else if (field === 'fullName') {
      if (val.length < 2) {
        setErrors((prev) => ({ ...prev, fullName: 'Full name must be at least 2 characters.' }));
      } else if (!/[a-zA-Z]/.test(val)) {
        setErrors((prev) => ({ ...prev, fullName: 'Full name must contain letters and cannot be only numbers.' }));
      }
    } else if (field === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        setErrors((prev) => ({ ...prev, email: 'Please enter a valid email address.' }));
      }
    } else if (field === 'phone') {
      if (!/^\d{10}$/.test(val)) {
        setErrors((prev) => ({ ...prev, phone: 'Please enter a valid 10-digit phone number.' }));
      }
    }
  };

  const handleStep1Next = (e) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }
    setApplyStep(2);
  };

  const handleStep2Next = (e) => {
    e.preventDefault();
    if (!selectedProject && domainProjects.length > 0) {
      setSelectedProject(domainProjects.find((p) => p.isDefault) || domainProjects[0]);
    }
    setApplyStep(3);
  };

  const handleReferralChange = (event) => {
    const upper = event.target.value.toUpperCase().replace(/\s+/g, '');
    setReferralCode(upper);
    setReferralError(null);
    if (!upper) {
      setVerifiedTpo(null);
    }
  };

  const handleHdfcPayment = async () => {
    const normalizedRef = referralCode.trim().toUpperCase();
    if (normalizedRef && (referralError || isCheckingReferral)) {
      return;
    }

    setIsPaying(true);
    setCheckoutError(null);
    try {
      const durationMonths = parseDurationMonths(formData.duration);

      const payload = {
        fullName: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        college: formData.college,
        domainName: formData.selectedDomain,
        duration: formData.duration,
        durationMonths,
        designationName: currentRole?.designation || currentRole?.role || enrollment?.plan?.designation?.name || null,
        internshipId: currentRole?.id,
        companyName: partner?.name,
        projectId: selectedProject?.id || selectedProject?._id || selectedProject?.slug || enrollment?.projectId,
        projectTitle: selectedProject?.title || selectedProject?.name,
        amount: activePrice.payablePaise,
        track: formData.preferredTrack || currentRole?.track || enrollment?.track || 'web',
        frontendGithubUrl: String(formData.frontendGithubUrl ?? '').trim(),
        backendGithubUrl: String(formData.backendGithubUrl ?? '').trim(),
        ...(normalizedRef ? { referralCode: normalizedRef } : {}),
        ...(enrollment?._id || enrollment?.id ? { enrollmentId: enrollment._id || enrollment.id } : {}),
      };

      const res = await initiateHdfcCheckout(payload);
      const resultData = res?.data || res;
      const paymentUrl =
        resultData?.payment_url ||
        resultData?.paymentUrl ||
        resultData?.checkoutData?.paymentUrl;

      if (resultData?.enrollmentId) {
        try {
          window.sessionStorage.setItem(STORAGE_KEYS.activeEnrollmentId, resultData.enrollmentId);
        } catch {
          // sessionStorage unavailable
        }
      }

      // Invalidate student queries so the dashboard, switcher, and tasks update immediately with the new enrollment
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.list });
      queryClient.invalidateQueries({ queryKey: queryKeys.tasks.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });

      // Invalidate admin queries so that revenue, payments, enrollments, and TPO referrals update live
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.revenue });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.payments });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.enrollments });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.submissions });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.stats });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.tpos });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.users });
      queryClient.invalidateQueries({ queryKey: queryKeys.trainer.all });

      if (paymentUrl) {
        setHdfcOrder(resultData);
        return;
      }

      if (resultData?.enrollmentId) {
        handleResetAndClose();
        navigate(paths.payment(resultData.enrollmentId));
        return;
      }

      setCheckoutError('Payment session URL was not received from the server. Please try again.');
    } catch (err) {
      const details = Array.isArray(err?.details)
        ? err.details
        : Array.isArray(err?.response?.data?.details)
          ? err.response.data.details
          : [];
      const refDetail = details.find((d) => d?.field === 'referralCode');
      if (refDetail?.message) {
        setReferralError(refDetail.message);
        setVerifiedTpo(null);
        return;
      }
      setCheckoutError(
        err?.response?.data?.message ||
        err?.message ||
        'Unable to initiate HDFC SmartGateway checkout. Please try again.',
      );
    } finally {
      setIsPaying(false);
    }
  };

  const handleResetAndClose = () => {
    setApplyStep(1);
    setSelectedProject(null);
    setIsPaying(false);
    setPaymentSuccess(false);
    setDemoResult(null);
    setHdfcOrder(null);
    setCheckoutError(null);
    setErrors({});
    setReferralCode('');
    setReferralError(null);
    setVerifiedTpo(null);
    setIsCheckingReferral(false);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleResetAndClose}
      size={applyStep === 3 ? '2xl' : 'xl'}
      title={
        <div className="flex items-center gap-3">
          <PartnerLogo partner={partner} size="md" className="shadow-md" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-white">{partner.name}</span>
              <Badge variant="success" className="inline-flex items-center gap-1 text-[11px] py-0 px-1.5">
                <BadgeCheck className="h-3 w-3" />
                Verified Partner
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {partner.assignedDomains?.join(' & ') || partner.domain} · {partner.location}
            </p>
          </div>
        </div>
      }
      description={null}
    >
      {/* Navigation tabs inside modal */}
      <div className="scrollbar-thin mt-2 flex overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setActiveTab('details');
            setApplyStep(1);
          }}
          className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${activeTab === 'details'
              ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
              : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
        >
          <Code2 className="h-4 w-4 shrink-0" />
          Program Overview & Responsibilities
        </button>
        <button
          type="button"
          onClick={handleApplyTabClick}
          className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-4 sm:text-sm ${activeTab === 'apply'
              ? 'border-brand-600 text-brand-600 dark:border-brand-400 dark:text-brand-400'
              : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
        >
          {applyStep === 3 ? (
            <>
              <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <span>Review & Payment</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>Apply for this Role</span>
            </>
          )}
        </button>
      </div>

      <div className="py-4">
        {activeTab === 'details' ? (
          <div className="space-y-6">
            {/* Header summary banner */}
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-md bg-brand-50 px-2.5 py-0.5 text-xs font-bold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{currentRole.designation}</span>
                  </div>
                  <h3 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {currentRole.role}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{currentRole.trackType}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                    <FileText className="h-3.5 w-3.5" />
                    Internship Completion Letter
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
                    <Users className="h-3.5 w-3.5" />
                    1-on-1 Mentor
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 dark:bg-purple-950/50 dark:text-purple-400">
                    <Phone className="h-3.5 w-3.5" />
                    Placement Support
                  </span>
                </div>
              </div>

              {/* Meta stats bar */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200/60 pt-3 sm:grid-cols-3 dark:border-slate-800">
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Clock className="h-4 w-4 text-slate-400" />
                  <span>Duration: {currentRole.duration}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Globe className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    100% Online Remote
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <Users className="h-4 w-4 text-slate-400" />
                  <span>{currentRole.applicantsCount} candidates enrolled</span>
                </div>
              </div>
            </div>

            {/* About the role */}
            <div>
              <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Role Overview
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {currentRole.description}
              </p>
            </div>

            {/* Roles and Responsibilities (12 points for Web, 13 points for App) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Role Responsibilities & What You Will Build
                </h4>
                <span className="text-xs font-medium text-slate-400">
                  {currentRole.trackLabel} Track ({currentRole.rolesAndResponsibilities?.length || 12} Core Areas)
                </span>
              </div>
              <ul className="mt-3 space-y-2.5">
                {(currentRole.rolesAndResponsibilities || currentRole.keyDeliverables).map(
                  (item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                        {idx + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ),
                )}
              </ul>
            </div>

            {/* Technical Skills Required */}
            {currentRole.skillsRequired && (
              <div>
                <h4 className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Technical Skills Required
                </h4>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {currentRole.skillsRequired.map((skill, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                      <span>{skill}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Perks & Benefits */}
            <div className="rounded-xl border border-brand-200/60 bg-brand-50/40 p-4 dark:border-brand-900/40 dark:bg-brand-950/20">
              <h4 className="text-xs font-bold uppercase tracking-wider text-brand-800 dark:text-brand-300">
                Key Benefits & Career Outcomes
              </h4>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {currentRole.perks.map((perk, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{perk}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <Button variant="outline" onClick={handleResetAndClose}>
                Close
              </Button>
              <Button
                variant="primary"
                rightIcon={Send}
                onClick={handleApplyTabClick}
              >
                Apply for {currentRole.designation}
              </Button>
            </div>
          </div>
        ) : (
          /* Apply Tab */
          <div>
            <div className="space-y-5">
              {/* 3-Step Progress Indicator */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                      applyStep === 1
                        ? 'bg-brand-600 text-white dark:bg-brand-500'
                        : 'bg-emerald-600 text-white dark:bg-emerald-500',
                    )}
                  >
                    {applyStep > 1 ? <Check className="h-3.5 w-3.5" /> : '1'}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      applyStep === 1
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400',
                    )}
                  >
                    <span className="hidden sm:inline">Step 1: </span>Details
                  </span>
                </div>

                <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">───</span>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                      applyStep === 2
                        ? 'bg-brand-600 text-white dark:bg-brand-500'
                        : applyStep > 2
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                          : 'border border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
                    )}
                  >
                    {applyStep > 2 ? <Check className="h-3.5 w-3.5" /> : '2'}
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      applyStep === 2
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400',
                    )}
                  >
                    <span className="hidden sm:inline">Step 2: </span>Project
                  </span>
                </div>

                <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">───</span>

                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors',
                      applyStep === 3
                        ? 'bg-brand-600 text-white dark:bg-brand-500'
                        : 'border border-slate-300 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400',
                    )}
                  >
                    3
                  </span>
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      applyStep === 3
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400',
                    )}
                  >
                    <span className="hidden sm:inline">Step 3: </span>Payment
                  </span>
                </div>
              </div>

              {applyStep === 1 && (
                /* Step 1: Candidate Form */
                <form onSubmit={handleStep1Next} className="space-y-4">
                  <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200">
                    <p className="font-semibold">
                      Applying to: {partner.name} · {currentRole.designation}
                    </p>
                    <p className="text-[11px] text-blue-700 dark:text-blue-300">
                      Role: {currentRole.role} | Domains: {partner.assignedDomains?.join(' & ') || partner.domain} | Track: {currentRole.trackType}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Full Name"
                      required
                      placeholder="e.g. Rahul Sharma"
                      value={formData.fullName}
                      error={errors.fullName}
                      onChange={(e) => handleInputChange('fullName', e.target.value)}
                      onBlur={() => handleBlur('fullName')}
                    />
                    <Input
                      label="Email Address"
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={formData.email}
                      error={errors.email}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                      onBlur={() => handleBlur('email')}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                      label="Phone Number"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      placeholder="e.g. 9876543210"
                      value={formData.phone}
                      error={errors.phone}
                      onChange={(e) =>
                        handleInputChange('phone', e.target.value.replace(/\D/g, '').slice(0, 10))
                      }
                      onBlur={() => handleBlur('phone')}
                    />
                    <Input
                      label="College / University"
                      required
                      placeholder="e.g. IIT Bombay / NIT Trichy"
                      value={formData.college}
                      error={errors.college}
                      onChange={(e) => handleInputChange('college', e.target.value)}
                      onBlur={() => handleBlur('college')}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <ThemedSelect
                      id="apply-domain-select"
                      label={`Select Domain Offered by ${partner.name} *`}
                      value={formData.selectedDomain}
                      error={errors.selectedDomain}
                      onChange={(val) => handleInputChange('selectedDomain', val)}
                      options={
                        partner.assignedDomains && partner.assignedDomains.length > 0
                          ? partner.assignedDomains
                          : [partner.domain || 'General Engineering']
                      }
                    />
                    <ThemedSelect
                      id="apply-duration-select"
                      label="Select Duration *"
                      value={formData.duration}
                      error={errors.duration}
                      onChange={(val) => handleInputChange('duration', val)}
                      options={['1 Month', '2 Months', '3 Months', '6 Months']}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <ThemedSelect
                      id="apply-graduation-year"
                      label="Graduation Year"
                      value={formData.graduationYear}
                      onChange={(val) => handleInputChange('graduationYear', val)}
                      options={[
                        { value: '2025', label: '2025' },
                        { value: '2026', label: '2026' },
                        { value: '2027', label: '2027' },
                        { value: '2028', label: '2028' },
                        { value: 'Other', label: 'Already Graduated' },
                      ]}
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/40 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Project GitHub Repositories (Optional)
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Create your project repositories on GitHub and paste the links here — they will be saved to your profile and auto-filled on every task submission.
                      </p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input
                        label="Frontend GitHub Repo URL"
                        type="url"
                        placeholder="https://github.com/username/project-frontend"
                        value={formData.frontendGithubUrl}
                        error={errors.frontendGithubUrl}
                        onChange={(e) => handleInputChange('frontendGithubUrl', e.target.value)}
                      />
                      <Input
                        label="Backend GitHub Repo URL"
                        type="url"
                        placeholder="https://github.com/username/project-backend"
                        value={formData.backendGithubUrl}
                        error={errors.backendGithubUrl}
                        onChange={(e) => handleInputChange('backendGithubUrl', e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3">
                    <Button variant="outline" type="button" onClick={() => setActiveTab('details')}>
                      Back to Details
                    </Button>
                    <Button variant="primary" type="submit" rightIcon={ArrowRight}>
                      Next
                    </Button>
                  </div>
                </form>
              )}

              {applyStep === 2 && (
                /* Step 2: Assigned Domain Projects */
                <div className="space-y-4">
                  <div className="rounded-xl border border-brand-200/80 bg-brand-50/60 p-3.5 text-xs text-brand-900 dark:border-brand-900/50 dark:bg-brand-950/40 dark:text-brand-200">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <FolderGit2 className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                      <span>Assigned Industry Project for {formData.selectedDomain}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                      Select <strong>one</strong> project below for your {formData.selectedDomain} ({currentRole.trackType}) internship.
                    </p>
                  </div>

                  {loadingProjects ? (
                    <div className="flex flex-col items-center justify-center py-10 text-slate-500">
                      <Loader2 className="h-8 w-8 animate-spin text-brand-600 dark:text-brand-400" />
                      <span className="mt-2 text-xs">Loading admin assigned projects...</span>
                    </div>
                  ) : domainProjects.length > 0 ? (
                    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                      {domainProjects.map((proj, idx) => {
                        const projId = proj.id || proj._id || proj.slug || `proj-${idx}`;
                        const selectedId = selectedProject?.id || selectedProject?._id || selectedProject?.slug;
                        const isSelected = Boolean(selectedId && selectedId === projId);
                        return (
                          <div
                            key={projId}
                            onClick={() => setSelectedProject(proj)}
                            className={cn(
                              'cursor-pointer rounded-xl border p-4 transition-all',
                              isSelected
                                ? 'border-brand-500 bg-brand-50/50 ring-2 ring-brand-500/20 dark:border-brand-500 dark:bg-brand-950/30'
                                : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700',
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <h5 className="text-sm font-bold text-slate-900 dark:text-white">
                                    {proj.title}
                                  </h5>
                                  {proj.isDefault && (
                                    <Badge variant="primary" size="sm">
                                      Assigned Default
                                    </Badge>
                                  )}
                                </div>
                                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                                  {proj.description || 'Enterprise production project with hands-on daily tasks.'}
                                </p>
                              </div>
                              <div
                                className={cn(
                                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs transition-all',
                                  isSelected
                                    ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500 shadow-sm'
                                    : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-800',
                                )}
                              >
                                {isSelected && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                              </div>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Tech Stack:
                              </span>
                              {(proj.webTechStack || ['React', 'Node.js', 'PostgreSQL']).slice(0, 4).map((tech, i) => (
                                <span
                                  key={i}
                                  className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  {tech}
                                </span>
                              ))}
                              <span className="ml-auto text-[11px] font-semibold text-brand-600 dark:text-brand-400">
                                {formData.duration} Tasks Included
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-5 text-center dark:border-slate-800 dark:bg-slate-900/50">
                      <FolderGit2 className="mx-auto h-7 w-7 text-slate-400" />
                      <h5 className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {formData.selectedDomain} Core Enterprise System
                      </h5>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Your domain track includes fixed daily engineering deliverables designed by industry leads.
                      </p>
                      <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Pre-assigned Project Blueprint Verified</span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      variant="outline"
                      type="button"
                      leftIcon={ArrowLeft}
                      onClick={() => setApplyStep(1)}
                    >
                      Back
                    </Button>
                    <Button
                      variant="primary"
                      type="button"
                      rightIcon={ArrowRight}
                      onClick={handleStep2Next}
                      className="bg-brand-600 hover:bg-brand-700 font-bold"
                    >
                      Submit Application
                    </Button>
                  </div>
                </div>
              )}

              {applyStep === 3 && (
                paymentSuccess ? (
                  /* Payment Success Celebration Screen */
                  <div className="space-y-6 py-4 text-center">
                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400 ring-8 ring-emerald-50 dark:ring-emerald-950/30">
                      <CheckCircle2 className="h-10 w-10" />
                    </div>

                    <div className="space-y-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        Seat Confirmed & Allocated
                      </span>
                      <h3 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                        Demo Payment Successful!
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                        Congratulations, <span className="font-semibold text-slate-900 dark:text-white">{formData.fullName}</span>! You have been successfully enrolled as a{' '}
                        <span className="font-semibold text-brand-600 dark:text-brand-400">{currentRole.designation}</span> at{' '}
                        <span className="font-semibold text-slate-900 dark:text-white">{partner.name}</span>.
                      </p>
                    </div>

                    {/* Allocation Summary Card */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-left text-xs dark:border-slate-800 dark:bg-slate-900/60 max-w-lg mx-auto space-y-2.5">
                      <div className="flex justify-between items-center border-b border-slate-200/80 pb-2 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Assigned Project:</span>
                        <span className="font-bold text-slate-900 dark:text-white">{selectedProject?.title || `${formData.selectedDomain} Core System`}</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-slate-200/80 pb-2 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Domain & Duration:</span>
                        <span className="font-semibold text-brand-600 dark:text-brand-400">{formData.selectedDomain} · {formData.duration}</span>
                      </div>
                      <div className="flex justify-between items-center border-b border-slate-200/80 pb-2 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400">Transaction ID (Demo):</span>
                        <span className="font-mono text-slate-700 dark:text-slate-300">
                          {demoResult?.orderId || `DEMO-TXN-${Date.now().toString().slice(-8)}`}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500 dark:text-slate-400">Demo Amount Paid:</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {formatInr(
                            demoResult?.amount
                              ? Math.round(Number(demoResult.amount) / 100)
                              : activePrice.payableAmount,
                          )}{' '}
                          (Paid)
                        </span>
                      </div>
                      {(demoResult?.referralCodeUsed || verifiedTpo?.referralCode) ? (
                        <div className="flex justify-between items-center border-t border-slate-200/80 pt-2 dark:border-slate-800">
                          <span className="text-slate-500 dark:text-slate-400">TPO Reference Code:</span>
                          <span className="font-mono font-semibold text-brand-700 dark:text-brand-300">
                            {demoResult?.referralCodeUsed || verifiedTpo?.referralCode}
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 p-3 text-xs text-blue-900 dark:border-blue-900/50 dark:bg-blue-950/40 dark:text-blue-200 max-w-lg mx-auto">
                      <p className="font-medium">
                        Daily engineering task templates have been activated. You can now begin submitting commits on your task board.
                      </p>
                    </div>

                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200 max-w-lg mx-auto">
                      <p className="font-medium">
                        📬 Your official Internship Offer Letter will be prepared by the admissions team and sent to your registered email within 1–2 business days.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <Button variant="outline" onClick={handleResetAndClose}>
                        Close
                      </Button>
                      <Button
                        variant="primary"
                        rightIcon={ArrowRight}
                        onClick={() => {
                          if (demoResult?.enrollmentId) {
                            try {
                              window.sessionStorage.setItem(
                                STORAGE_KEYS.activeEnrollmentId,
                                demoResult.enrollmentId,
                              );
                            } catch {
                              // ignore
                            }
                          }
                          handleResetAndClose();
                          navigate(ROUTES.DASHBOARD || '/dashboard');
                        }}
                        className="bg-brand-600 hover:bg-brand-700 font-bold"
                      >
                        Go to Student Dashboard
                      </Button>
                    </div>
                  </div>
                ) : (
                  /* Payment & Checkout Tab */
                  <div className="space-y-4">
                    {/* Review Details & Fee Breakdown Grid */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {/* Review Candidate & Project */}
                      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-2.5">
                        <h5 className="font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800 pb-2 flex flex-wrap items-center justify-between gap-2">
                          <span>Application Summary</span>
                          <Badge variant="primary" size="sm">{partner.name}</Badge>
                        </h5>

                        <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">Candidate:</span>
                            <span className="min-w-0 text-right break-words font-semibold text-slate-900 dark:text-white">{formData.fullName}</span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">Email:</span>
                            <span className="min-w-0 text-right break-all font-medium text-slate-900 dark:text-white">{formData.email}</span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">College:</span>
                            <span className="min-w-0 text-right break-words font-medium text-slate-900 dark:text-white">{formData.college}</span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">Role & Track:</span>
                            <span className="min-w-0 text-right break-words font-semibold text-slate-900 dark:text-white">{currentRole.designation}</span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">Selected Domain:</span>
                            <span className="min-w-0 text-right break-words font-semibold text-brand-600 dark:text-brand-400">{formData.selectedDomain}</span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">Duration:</span>
                            <span className="min-w-0 text-right font-medium text-slate-900 dark:text-white">{formData.duration}</span>
                          </div>
                          <div className="flex items-start justify-between gap-3 border-t border-slate-100 dark:border-slate-800/80 pt-1.5">
                            <span className="shrink-0 text-slate-500 dark:text-slate-400">Assigned Project:</span>
                            <span className="min-w-0 text-right font-bold text-brand-600 dark:text-brand-400 line-clamp-1">{selectedProject?.title || `${formData.selectedDomain} Core System`}</span>
                          </div>
                        </div>
                      </div>

                      {/* Pricing Breakdown */}
                      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900 space-y-2.5 flex flex-col justify-between">
                        <div>
                          <h5 className="font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800 pb-2">
                            Fee & Charges Breakdown
                          </h5>

                          <div className="mt-2.5 space-y-2 text-slate-600 dark:text-slate-300">
                            <div className="flex items-start justify-between gap-3">
                              <span>Internship Tuition:</span>
                              <span className="shrink-0 text-right font-semibold text-emerald-600 dark:text-emerald-400">₹0 (100% Free / Unpaid)</span>
                            </div>
                            <div className="flex items-start justify-between gap-3">
                              <span>Standard Platform Infrastructure ({activePrice.durationMonths} {activePrice.durationMonths === 1 ? 'Month' : 'Months'}):</span>
                              <span className="shrink-0 text-right text-slate-900 dark:text-white font-medium">{formatInr(activePrice.basePrice)}</span>
                            </div>
                            {activePrice.concessionPercent > 0 && activePrice.discountAmount > 0 && (
                              <div className="flex items-start justify-between gap-3 text-emerald-600 dark:text-emerald-400 font-medium">
                                <span>Direct Platform Concession ({activePrice.concessionPercent}%):</span>
                                <span className="shrink-0 text-right">-{formatInr(activePrice.discountAmount)}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                          <div className="flex items-center justify-between gap-3 text-sm font-bold text-slate-900 dark:text-white">
                            <span>Total Payable:</span>
                            <span className="shrink-0 text-lg text-brand-600 dark:text-brand-400">{formatInr(activePrice.payableAmount)}</span>
                          </div>
                          <p className="mt-1 text-[10px] text-slate-400">Includes verified GitHub mentor reviews & certificate validation.</p>
                        </div>
                      </div>
                    </div>

                    {/* TPO Reference Code (Optional) */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-1.5">
                      <Input
                        id="payment-tpo-referral-code"
                        data-testid="payment-referral-code-input"
                        label="TPO Reference Code (Optional)"
                        autoCapitalize="characters"
                        spellCheck={false}
                        maxLength={32}
                        placeholder="e.g. TPO-RS-7K4M9"
                        leftIcon={Tag}
                        value={referralCode}
                        onChange={handleReferralChange}
                        disabled={isPaying}
                        error={referralError}
                        hint={
                          !referralError && !verifiedTpo
                            ? 'Have a TPO reference code from your college? Apply it here to unlock your student discount before payment.'
                            : undefined
                        }
                      />

                      {isCheckingReferral ? (
                        <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          Checking reference code…
                        </p>
                      ) : null}

                      {!isCheckingReferral && verifiedTpo ? (
                        <p
                          data-testid="payment-verified-tpo-banner"
                          className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Code verified — {verifiedTpo.tpoName}
                            {verifiedTpo.college ? ` (${verifiedTpo.college})` : ''}
                          </span>
                        </p>
                      ) : null}
                    </div>

                    {checkoutError ? (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
                      >
                        {checkoutError}
                      </div>
                    ) : null}

                    {/* Step 3 Action Buttons */}
                    <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                      <Button
                        variant="outline"
                        type="button"
                        leftIcon={ArrowLeft}
                        disabled={isPaying}
                        onClick={() => setApplyStep(2)}
                      >
                        Back to Project
                      </Button>
                      <Button
                        variant="primary"
                        type="button"
                        loading={isPaying}
                        disabled={Boolean(referralCode.trim() && (referralError || isCheckingReferral))}
                        leftIcon={Lock}
                        onClick={handleHdfcPayment}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 shadow-md"
                      >
                        Pay {formatInr(activePrice.payableAmount)}
                      </Button>
                    </div>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>
      <HdfcCheckout
        order={hdfcOrder}
        enrollment={{
          _id: hdfcOrder?.enrollmentId,
          plan: {
            designation: { name: currentRole?.designation },
            domain: { name: formData.selectedDomain },
            durationMonths: parseDurationMonths(formData.duration),
          },
        }}
        user={auth?.user}
        open={Boolean(hdfcOrder)}
        onClose={() => setHdfcOrder(null)}
      />
    </Modal>
  );
}
