import { NewsConsent } from '../../components/NewsConsent';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { ArrowRight, ArrowLeft, CheckCircle, Users, UserCheck, Camera, Loader2, XCircle, BadgeCheck, AlertCircle, Lock, Eye, EyeOff, Copy } from 'lucide-react';
import { SelfieCapture } from '../../components/registration/SelfieCapture';
import { registrationApi } from '../../lib/api';

const ACCENT_COLOR = '#007F3D';

interface CooperativeFormData {
  cooperativeName: string;
  chiefName: string;
  villageName: string;
  groupChairperson: string;
  cellNumber: string;
  password: string;
  confirmPassword: string;
  pin: string;
  confirmPin: string;
  members: {
    membershipNumber: string;
    twoFactorCode: string;
  }[];
}

export default function CooperativeRegistration() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [formComplete, setFormComplete] = useState(false);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [newsConsent, setNewsConsent] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [copied, setCopied] = useState('');
  const [registrationId, setRegistrationId] = useState('');
  const [activatedInfo, setActivatedInfo] = useState<{ username: string } | null>(null);

  // Membership batch validation state
  const [validatingMembers, setValidatingMembers] = useState(false);
  const [memberValidation, setMemberValidation] = useState<{
    results: Record<string, { valid: boolean; fullName?: string; error?: string }>;
    invalidNumbers: string[];
  } | null>(null);

  const { register, handleSubmit, watch, setValue } = useForm<CooperativeFormData>({
    defaultValues: {
      members: Array.from({ length: 20 }, () => ({ membershipNumber: '', twoFactorCode: '' })),
    },
  });

  const members = watch('members') || [];

  const onStep1Submit = (data: CooperativeFormData) => {
    if (!data.cooperativeName || !data.chiefName || !data.villageName || !data.groupChairperson) {
      alert('Please fill in all cooperative details');
      return;
    }
    setCurrentStep(2);
  };

  const onStep2Submit = async (data: CooperativeFormData) => {
    const allMembersFilled = data.members.every(m => m.membershipNumber && m.twoFactorCode && m.twoFactorCode.length === 6);
    if (!allMembersFilled) {
      alert('Please ensure all 20 members have valid membership numbers and 6-digit verification codes');
      return;
    }

    // Validate all 20 membership numbers against the BOZ membership register
    setValidatingMembers(true);
    setMemberValidation(null);
    try {
      const numbers = data.members.map(m => m.membershipNumber.trim());
      const res = await registrationApi.validateMemberships(numbers);
      setMemberValidation({ results: res.results, invalidNumbers: res.invalidNumbers });
      if (res.invalidCount > 0) {
        setValidatingMembers(false);
        return; // Errors shown in UI — do not advance
      }
    } catch {
      alert('Could not verify membership numbers. Please check your connection and try again.');
      setValidatingMembers(false);
      return;
    }
    setValidatingMembers(false);
    setCurrentStep(3);
  };

  const onStep4Submit = () => {
    const data = watch();
    setSecurityError('');
    if (!data.password || data.password.length < 8) {
      setSecurityError('Password must be at least 8 characters.');
      return;
    }
    if (data.password !== data.confirmPassword) {
      setSecurityError('Passwords do not match.');
      return;
    }
    if (!/^\d{4,6}$/.test(data.pin || '')) {
      setSecurityError('PIN must be 4 to 6 digits.');
      return;
    }
    if (data.pin !== data.confirmPin) {
      setSecurityError('PINs do not match.');
      return;
    }
    submitRegistration();
  };

  const submitRegistration = async () => {
    setSubmitting(true);
    setSubmitError('');
    const data = watch();
    try {
      const membershipNumbers = data.members.map(m => m.membershipNumber.trim());
      const res = await registrationApi.submitCooperative({
        newsConsent,
        cooperativeName: data.cooperativeName,
        contactPerson: data.groupChairperson,
        contactPhone: data.cellNumber || data.phone || "",
        nrcId: '',
        members: 20,
        membershipNumbers,
        type: 'agricultural',
        province: '',
        district: '',
        constituency: '',
        address: `${data.villageName}, Chief ${data.chiefName}`,
        selfieDataUrl: selfieDataUrl ?? undefined,
        password: data.password,
        pin: data.pin,
      });
      if (res.registration?.id) setRegistrationId(res.registration.id);
      setFormComplete(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(''), 2500);
    });
  }


  if (formComplete) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-12" style={{ backgroundColor: '#fafafa' }}>
        <div className="absolute inset-0 overflow-hidden flex items-center justify-center pointer-events-none" style={{ opacity: 0.05 }}>
          <div style={{ fontSize: '20rem', fontFamily: 'Oswald, sans-serif', color: ACCENT_COLOR, fontWeight: 'bold' }}>BOZ</div>
        </div>

        <div className="w-full max-w-2xl relative text-center">
          <div className="rounded-2xl p-12" style={{ backgroundColor: '#fff', boxShadow: '0 8px 32px rgba(0,0,0,0.1)' }}>
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6" style={{ backgroundColor: `${ACCENT_COLOR}15`, border: `3px solid ${ACCENT_COLOR}` }}>
              <CheckCircle className="w-10 h-10" style={{ color: ACCENT_COLOR }} />
            </div>

            <h1 className="mb-4" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '2.5rem', letterSpacing: '0.03em', color: '#1e2d4a' }}>
              COOPERATIVE REGISTERED
            </h1>

            <p className="mb-8 text-lg" style={{ color: '#6b7280' }}>
              Your cooperative has been successfully registered with Build One Zambia!
            </p>

            <div className="p-6 rounded-lg mb-6 text-left" style={{ backgroundColor: `${ACCENT_COLOR}08`, border: `1px solid ${ACCENT_COLOR}30` }}>
              <p className="text-sm font-semibold mb-2" style={{ color: '#1e2d4a' }}>What happens next?</p>
              <ul className="text-sm space-y-1 list-disc list-inside" style={{ color: '#4b5563' }}>
                <li>An admin will review the cooperative and its 20 members</li>
                <li>The chairperson's login is already set up with the password and PIN you chose. It will start working once you are approved</li>
                {registrationId && <li>Reference: <span className="font-mono">{registrationId}</span></li>}
              </ul>
            </div>

            {activatedInfo ? (
              <div className="p-4 rounded-lg mb-6 text-left" style={{ backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                <p className="text-sm font-semibold text-green-800 mb-1">Approved. Your account is active</p>
                <div className="flex items-center justify-between">
                  <code className="text-sm font-mono text-gray-900">{activatedInfo.username}</code>
                  <button onClick={() => copyText(activatedInfo.username, 'u')} className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border" style={{ color: ACCENT_COLOR, borderColor: ACCENT_COLOR }}>
                    <Copy size={12} /> {copied === 'u' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-2">Log in with the password and PIN you created when you applied.</p>
              </div>
            ) : registrationId && (
              <button
                onClick={async () => {
                  try {
                    const res = await registrationApi.getCoopCredentials(registrationId);
                    if (res.activated) setActivatedInfo({ username: res.username || '' });
                  } catch { /* not yet approved */ }
                }}
                className="w-full py-3 rounded-lg text-white font-semibold mb-4"
                style={{ backgroundColor: ACCENT_COLOR }}
              >
                Check Application Status
              </button>
            )}

            <p className="text-sm" style={{ color: '#5f6673' }}>
              Redirecting to home page...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-12" style={{ backgroundColor: '#fafafa' }}>
      <div className="absolute inset-0 overflow-hidden flex items-center justify-center pointer-events-none" style={{ opacity: 0.05 }}>
        <div style={{ fontSize: '20rem', fontFamily: 'Oswald, sans-serif', color: ACCENT_COLOR, fontWeight: 'bold' }}>BOZ</div>
      </div>

      <div className="max-w-4xl mx-auto relative">
        <div className="text-center mb-8">
          <h1 className="mb-2" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '2.5rem', letterSpacing: '0.03em', color: '#1e2d4a' }}>
            COOPERATIVE REGISTRATION
          </h1>
          <p className="text-sm" style={{ color: '#6b7280' }}>
            Register your 20-member cooperative group
          </p>
        </div>

        {/* Progress bar */}
        <div className="mb-8">
          <div className="flex items-center justify-center mb-3">
            {[
              { num: 1, label: 'Coop Details', icon: Users },
              { num: 2, label: '20 Members', icon: UserCheck },
              { num: 3, label: 'Selfie', icon: Camera },
              { num: 4, label: 'Security', icon: Lock },
            ].map((step, idx) => (
              <div key={step.num} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center mb-2 transition-all"
                    style={{
                      backgroundColor: currentStep >= step.num ? ACCENT_COLOR : '#e5e7eb',
                      color: currentStep >= step.num ? '#fff' : '#5f6673',
                    }}
                  >
                    <step.icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs text-center" style={{ color: currentStep >= step.num ? ACCENT_COLOR : '#5f6673' }}>
                    {step.label}
                  </span>
                </div>
                {idx < 3 && (
                  <div className="w-4 sm:w-20 h-1 mx-3 rounded" style={{ backgroundColor: currentStep > step.num ? ACCENT_COLOR : '#e5e7eb' }} />
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden mb-6" style={{ backgroundColor: '#fff', boxShadow: '0 8px 32px rgba(0,0,0,0.1)' }}>
          <div className="p-8">
            {currentStep === 1 && (
              <form onSubmit={handleSubmit(onStep1Submit)}>
                <h2 className="mb-6" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.5rem', letterSpacing: '0.03em', color: '#1e2d4a' }}>
                  Step 1: Cooperative Details
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block mb-2 text-sm" style={{ color: '#374151', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                      COOPERATIVE NAME *
                    </label>
                    <input
                      {...register('cooperativeName', { required: true })}
                      className="w-full px-4 py-3 rounded-lg"
                      style={{ border: '1px solid #d1d5db', outline: 'none' }}
                      onFocus={(e) => e.target.style.borderColor = ACCENT_COLOR}
                      onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                    />
                  </div>

                  <div>
                    <label className="block mb-2 text-sm" style={{ color: '#374151', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                      CHIEF NAME *
                    </label>
                    <input
                      {...register('chiefName', { required: true })}
                      className="w-full px-4 py-3 rounded-lg"
                      style={{ border: '1px solid #d1d5db', outline: 'none' }}
                      onFocus={(e) => e.target.style.borderColor = ACCENT_COLOR}
                      onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                    />
                  </div>

                  <div>
                    <label className="block mb-2 text-sm" style={{ color: '#374151', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                      VILLAGE NAME *
                    </label>
                    <input
                      {...register('villageName', { required: true })}
                      className="w-full px-4 py-3 rounded-lg"
                      style={{ border: '1px solid #d1d5db', outline: 'none' }}
                      onFocus={(e) => e.target.style.borderColor = ACCENT_COLOR}
                      onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                    />
                  </div>

                  <div>
                    <label className="block mb-2 text-sm" style={{ color: '#374151', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                      GROUP CHAIRPERSON *
                    </label>
                    <input
                      {...register('groupChairperson', { required: true })}
                      className="w-full px-4 py-3 rounded-lg"
                      style={{ border: '1px solid #d1d5db', outline: 'none' }}
                      onFocus={(e) => e.target.style.borderColor = ACCENT_COLOR}
                      onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block mb-2 text-sm" style={{ color: '#374151', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                      CONTACT NUMBER (VERIFIED)
                    </label>
                    <input
                      type="tel"
                      value=""
                      disabled
                      className="w-full px-4 py-3 rounded-lg"
                      style={{ border: '1px solid #d1d5db', backgroundColor: `${ACCENT_COLOR}08`, color: ACCENT_COLOR }}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full mt-8 flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-white transition-opacity"
                  style={{ backgroundColor: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                >
                  CONTINUE TO MEMBER DETAILS <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {currentStep === 2 && (
              <form onSubmit={handleSubmit(onStep2Submit)}>
                <h2 className="mb-6" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.5rem', letterSpacing: '0.03em', color: '#1e2d4a' }}>
                  Step 2: 20 Member Details
                </h2>

                <div className="mb-4 p-4 rounded-lg" style={{ backgroundColor: `${ACCENT_COLOR}08`, border: `1px solid ${ACCENT_COLOR}30` }}>
                  <p className="text-sm" style={{ color: '#374151' }}>
                    Enter the <strong>BOZ membership number</strong> (format: BOZ-YYYY-XXXXXX) and verification code for all 20 members. Only active BOZ party members are accepted.
                  </p>
                </div>

                {/* Batch validation error summary */}
                {memberValidation && memberValidation.invalidNumbers.length > 0 && (
                  <div className="mb-4 p-4 rounded-lg border border-red-200 bg-red-50">
                    <div className="flex items-start gap-2 mb-2">
                      <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                      <p className="text-sm text-red-800 font-semibold">
                        {memberValidation.invalidNumbers.length} member(s) failed membership verification
                      </p>
                    </div>
                    <ul className="text-xs text-red-700 space-y-1 list-disc list-inside">
                      {memberValidation.invalidNumbers.map(num => (
                        <li key={num}>
                          <code>{num}</code>: {memberValidation.results[num]?.error || 'Not a valid active member'}
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-red-600 mt-2">Please correct these membership numbers before proceeding.</p>
                  </div>
                )}

                <div className="space-y-6 max-h-[500px] overflow-y-auto pr-2">
                  {Array.from({ length: 20 }).map((_, index) => {
                    const memberNum = members[index]?.membershipNumber;
                    const valResult = memberValidation?.results[memberNum];
                    const isInvalid = valResult && !valResult.valid;
                    const isValid = valResult && valResult.valid;
                    return (
                      <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg" style={{ backgroundColor: isInvalid ? '#fef2f2' : isValid ? '#f0fdf4' : '#fafafa', border: `1px solid ${isInvalid ? '#fecaca' : isValid ? '#bbf7d0' : '#e5e7eb'}` }}>
                        <div className="md:col-span-2 flex items-center justify-between">
                          <p className="text-sm" style={{ color: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                            MEMBER {index + 1}
                          </p>
                          {isValid && (
                            <span className="flex items-center gap-1 text-xs text-green-700 bg-green-100 px-2 py-0.5 rounded-full">
                              <BadgeCheck size={11} /> {valResult?.fullName || 'Verified'}
                            </span>
                          )}
                          {isInvalid && (
                            <span className="flex items-center gap-1 text-xs text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                              <XCircle size={11} /> Invalid
                            </span>
                          )}
                        </div>

                        <div>
                          <label className="block mb-2 text-xs" style={{ color: '#6b7280', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                            MEMBERSHIP NUMBER *
                          </label>
                          <input
                            {...register(`members.${index}.membershipNumber`, { required: true })}
                            placeholder="BOZ-2026-XXXXXX"
                            className="w-full px-3 py-2 rounded-lg text-sm"
                            style={{ border: `1px solid ${isInvalid ? '#ef4444' : isValid ? '#16a34a' : '#d1d5db'}`, outline: 'none' }}
                            onFocus={(e) => e.target.style.borderColor = ACCENT_COLOR}
                            onBlur={(e) => { if (!isValid && !isInvalid) e.target.style.borderColor = '#d1d5db'; }}
                            onChange={() => { if (memberValidation) setMemberValidation(null); }}
                          />
                        </div>

                        <div>
                          <label className="block mb-2 text-xs" style={{ color: '#6b7280', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.04em' }}>
                            2FA CODE *
                          </label>
                          <input
                            {...register(`members.${index}.twoFactorCode`, { required: true, minLength: 6, maxLength: 6 })}
                            type="text"
                            maxLength={6}
                            placeholder="000000"
                            className="w-full px-3 py-2 rounded-lg text-sm text-center tracking-wider"
                            style={{ border: '1px solid #d1d5db', outline: 'none' }}
                            onFocus={(e) => e.target.style.borderColor = ACCENT_COLOR}
                            onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-4 mt-8">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg transition-opacity"
                    style={{ border: `2px solid ${ACCENT_COLOR}`, color: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.7'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    <ArrowLeft className="w-4 h-4" /> BACK
                  </button>
                  <button
                    type="submit"
                    disabled={validatingMembers}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-white transition-opacity disabled:opacity-60"
                    style={{ backgroundColor: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    {validatingMembers ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> VERIFYING MEMBERSHIPS…</>
                    ) : (
                      <>CONTINUE TO SELFIE <ArrowRight className="w-4 h-4" /></>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Step 3: Selfie */}
            {currentStep === 3 && (
              <div>
                <h2 className="mb-2" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.5rem', letterSpacing: '0.03em', color: '#1e2d4a' }}>
                  Step 3: Chairperson Identity Selfie
                </h2>
                <p className="text-sm text-gray-500 mb-6">
                  The group chairperson must take a selfie for identity verification of the cooperative registration.
                </p>
                <SelfieCapture onCapture={(dataUrl) => setSelfieDataUrl(dataUrl)} accentColor={ACCENT_COLOR} />
                {submitError && (
                  <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{submitError}</div>
                )}
                <div className="flex gap-4 mt-6">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg transition-opacity"
                    style={{ border: `2px solid ${ACCENT_COLOR}`, color: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.7'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    <ArrowLeft className="w-4 h-4" /> BACK
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(4)}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-white disabled:opacity-50"
                    style={{ backgroundColor: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    {selfieDataUrl ? 'CONTINUE' : 'SKIP & CONTINUE'} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 4: Account Security */}
            {currentStep === 4 && (
              <div>
                <h2 className="mb-2" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.5rem', letterSpacing: '0.03em', color: '#1e2d4a' }}>
                  Step 4: Create the Chairperson Login
                </h2>
                <p className="text-sm text-gray-500 mb-6">
                  Choose the password and PIN the group chairperson will use to log in and manage this cooperative. We create the account now, but it only starts working once an admin approves the registration.
                </p>

                <div className="space-y-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>Password</label>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        {...register('password', { required: true, minLength: 8 })}
                        className="w-full px-4 py-3 rounded-lg pr-11"
                        style={{ border: '1px solid #d1d5db' }}
                        placeholder="At least 8 characters"
                      />
                      <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>Confirm Password</label>
                    <input
                      type={showPass ? 'text' : 'password'}
                      {...register('confirmPassword', { required: true })}
                      className="w-full px-4 py-3 rounded-lg"
                      style={{ border: '1px solid #d1d5db' }}
                      placeholder="Re-enter your password"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>PIN (4 to 6 digits)</label>
                      <input
                        type={showPin ? 'text' : 'password'}
                        inputMode="numeric"
                        {...register('pin', { required: true, pattern: /^\d{4,6}$/ })}
                        className="w-full px-4 py-3 rounded-lg"
                        style={{ border: '1px solid #d1d5db' }}
                        placeholder="e.g. 4821"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1.5" style={{ color: '#374151' }}>Confirm PIN</label>
                      <input
                        type={showPin ? 'text' : 'password'}
                        inputMode="numeric"
                        {...register('confirmPin', { required: true })}
                        className="w-full px-4 py-3 rounded-lg"
                        style={{ border: '1px solid #d1d5db' }}
                        placeholder="Re-enter your PIN"
                      />
                    </div>
                  </div>
                  <button type="button" onClick={() => setShowPin(s => !s)} className="text-xs" style={{ color: ACCENT_COLOR }}>
                    {showPin ? 'Hide PIN' : 'Show PIN'}
                  </button>
                </div>

                {securityError && (
                  <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{securityError}</div>
                )}
                <NewsConsent checked={newsConsent} onChange={setNewsConsent} />
                {submitError && (
                  <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{submitError}</div>
                )}

                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg transition-opacity"
                    style={{ border: `2px solid ${ACCENT_COLOR}`, color: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                  >
                    <ArrowLeft className="w-4 h-4" /> BACK
                  </button>
                  <button
                    type="button"
                    onClick={onStep4Submit}
                    disabled={submitting}
                    className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg text-white disabled:opacity-50"
                    style={{ backgroundColor: ACCENT_COLOR, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em', fontSize: '14px' }}
                  >
                    {submitting ? 'SUBMITTING…' : 'SUBMIT COOPERATIVE'} <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
