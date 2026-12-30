import { useLoadedList } from '../../hooks/useLoadedList';
import { useState, useMemo, useEffect } from 'react';

import {
  LayoutDashboard, Building2, Users, UserCircle, Lock, MapPin,
  Phone, Mail, Edit2, Save, Globe, Award, Briefcase, Clock, Calendar, Flag, RefreshCw
} from 'lucide-react';
import { DashboardShell, DashCard } from '../../components/DashboardShell';
import { getAllChambers, getInternshipsByChamberId, getOpenInternships } from '../../data/allChambers';
import { suggestUSPartners, USChamber } from '../../data/usChambers';
import { ChamberInfo, registrationApi, orgResourcesApi, securityApi } from '../../lib/api';

const A = '#007F3D';
const NAVY = '#ffffff'; // heading/value text on the dark green theme

type SectionKey = 'overview' | 'chamber' | 'us-chambers' | 'internships' | 'cooperatives' | 'personal-details' | 'security' | 'address-book';

const NAV: { group: string; items: { key: SectionKey; label: string; icon: React.ReactNode }[] }[] = [
  {
    group: 'MAIN',
    items: [{ key: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} /> }],
  },
  {
    group: 'OPPORTUNITIES',
    items: [
      { key: 'internships', label: 'Browse Internships', icon: <Briefcase size={16} /> },
    ],
  },
  {
    group: 'WARD RESOURCES',
    items: [
      { key: 'chamber', label: 'Ward Chamber', icon: <Building2 size={16} /> },
      { key: 'us-chambers', label: 'U.S. Partner Chambers', icon: <Flag size={16} /> },
      { key: 'cooperatives', label: 'Cooperatives in District', icon: <Users size={16} /> },
    ],
  },
  {
    group: 'PROFILE',
    items: [
      { key: 'personal-details', label: 'Personal Details', icon: <UserCircle size={16} /> },
      { key: 'security', label: 'Security Settings', icon: <Lock size={16} /> },
      { key: 'address-book', label: 'Address Book', icon: <MapPin size={16} /> },
    ],
  },
];

// Chamber data will be fetched based on intern's ward assignment

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs mb-1" style={{ color: '#45604F', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>{label}</p>
      <p style={{ color: '#45604F', fontSize: '0.9rem' }}>{value}</p>
    </div>
  );
}

function InternshipCooperativesSection() {
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [district, setDistrict] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    orgResourcesApi.internshipCooperatives()
      .then(res => { setItems(res.cooperatives); setDistrict(res.district); })
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load cooperatives.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>Cooperatives in Your District</h2>
      {loading ? (
        <p className="text-sm py-10 text-center text-[#45604F]">Loading…</p>
      ) : error ? (
        <p className="text-sm py-6 text-center" style={{ color: '#B91C1C' }}>{error}</p>
      ) : (
        <>
          <p className="text-sm text-[#45604F] mb-4">{district || 'Your district'}: {items.length} registered cooperative{items.length === 1 ? '' : 's'}</p>
          {items.length === 0 ? (
            <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
              <p className="text-sm text-[#45604F]">No approved cooperatives registered in your district yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((coop) => (
                <div key={String(coop.id)} className="rounded-2xl p-5" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-[#14402A] mb-0.5">{String(coop.cooperativeName || 'Cooperative')}</h4>
                      <p className="text-xs text-[#45604F]">{coop.membershipNumbers ? `${(coop.membershipNumbers as unknown[]).length} Members` : ''}</p>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">Active</span>
                  </div>
                  <div className="border-t border-gray-100 pt-3 space-y-1.5">
                    <p className="text-xs text-[#45604F] mb-1">Contact Person: <strong className="text-[#45604F]">{String(coop.contactPerson || 'N/A')}</strong></p>
                    <div className="flex items-center gap-2 text-sm text-[#45604F]"><Phone size={13} className="text-[#45604F]" />{String(coop.contactPhone || 'N/A')}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function InternshipDashboard() {
  const cooperatives = useLoadedList(() => orgResourcesApi.internshipCooperatives().then(r => r.cooperatives));
  const [active, setActive] = useState<SectionKey>('overview');
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);

  async function submitPasswordChange() {
    setPwMsg(null);
    if (!pwCurrent || !pwNew) { setPwMsg({ type: 'error', text: 'Enter your current and new password.' }); return; }
    if (pwNew !== pwConfirm) { setPwMsg({ type: 'error', text: "New passwords don't match." }); return; }
    if (pwNew.length < 8) { setPwMsg({ type: 'error', text: 'New password must be at least 8 characters.' }); return; }
    setPwSaving(true);
    try {
      await securityApi.changePassword(pwCurrent, pwNew);
      setPwMsg({ type: 'success', text: 'Password updated.' });
      setPwCurrent(''); setPwNew(''); setPwConfirm('');
    } catch (e) {
      setPwMsg({ type: 'error', text: e instanceof Error ? e.message : 'Failed to update password.' });
    } finally {
      setPwSaving(false);
    }
  }
  const [editing, setEditing] = useState(false);
  const [intern, setIntern] = useState({
    firstName: 'Mutale',
    lastName: 'Chipalo',
    phone: '+260 977 345 678',
    email: 'mutale.chipalo@intern.boz.zm',
    ward: 'Monze Central',
    wardId: 'ward-138-1', // First ward of Choma Central constituency
    district: 'Choma District',
    province: 'Southern Province',
    idNumber: 'NRC-234567/89/1',
  });

  // Real identity, loaded from the logged-in account's own internship
  // registration — replaces fields that were previously always the same
  // hardcoded "Mutale Chipalo / Monze Central" placeholder for every intern.
  useEffect(() => {
    registrationApi.mySelf('internship').then(res => {
      const reg = res.registration;
      const [firstName, ...rest] = String(reg.fullName || '').split(' ');
      setIntern(prev => ({
        ...prev,
        firstName: firstName || prev.firstName,
        lastName: rest.join(' ') || prev.lastName,
        phone: String(reg.phone || prev.phone),
        email: String(reg.email || prev.email),
        district: String(reg.district || prev.district),
        province: String(reg.province || prev.province),
        idNumber: String(reg.nrcId || reg.membershipNumber || prev.idNumber),
      }));
    }).catch(() => { /* no real application linked — keep placeholder so the UI still renders */ });
  }, []);

  async function savePersonalDetails() {
    setSavingDetails(true);
    try {
      await registrationApi.updateMySelf('internship', {
        fullName: `${intern.firstName} ${intern.lastName}`.trim(),
        phone: intern.phone,
        email: intern.email,
        district: intern.district,
        province: intern.province,
      });
      setEditing(false);
    } catch {
      // Keep the form open with the entered values on failure.
    } finally {
      setSavingDetails(false);
    }
  }

  // Backend-loaded ward chamber
  const [backendChamber, setBackendChamber] = useState<ChamberInfo | null | undefined>(undefined); // undefined = loading
  const [chamberError, setChamberError] = useState('');

  async function refreshWardChamber() {
    try {
      const res = await orgResourcesApi.internshipChamber();
      const reg = res.chamber;
      setBackendChamber(reg ? {
        id: String(reg.id || ''),
        name: String(reg.chamberName || ''),
        location: String(reg.district || reg.ward || ''),
        type: 'district',
        memberBusinesses: Number(reg.memberBusinesses) || undefined,
        contactEmail: String(reg.email || ''),
        contactPhone: String(reg.contactPhone || reg.phone || ''),
        website: String(reg.website || ''),
        description: `Chamber of Commerce for ${reg.district || reg.ward || 'this area'}.`,
        sectors: [],
        createdAt: String(reg.createdAt || ''),
        updatedAt: String(reg.updatedAt || ''),
      } as ChamberInfo : null);
    } catch {
      setChamberError('Could not load chamber from server. Showing local data.');
      setBackendChamber(null);
    }
  }

  useEffect(() => {
    // chambersApi.getByWard() hit a route that always returned an empty
    // list regardless of ward — replaced with the real endpoint built off
    // actual chamber registrations, matched by district (internship
    // applications only ever collect a district, not a ward).
    refreshWardChamber();
  }, [intern.wardId]);

  // Fallback: local data chamber if backend not yet available
  const localWardChamber = useMemo(() => {
    const allChambers = getAllChambers();
    return allChambers.find(c => c.type === 'ward' && c.wardId === intern.wardId) || null;
  }, [intern.wardId]);

  // Use backend chamber if loaded, otherwise fall back to local
  const wardChamber = backendChamber !== undefined
    ? (backendChamber || localWardChamber)
    : localWardChamber;

  // Get internship programs from this chamber
  const chamberInternships = useMemo(() => {
    if (!wardChamber) return [];
    return getInternshipsByChamberId(wardChamber.id);
  }, [wardChamber]);

  // Get all available internships
  const allInternships = useMemo(() => getOpenInternships(), []);

  function navigate_(key: SectionKey) {
    setActive(key);
  }

  function renderSection() {
    switch (active) {
      case 'overview':
        return (
          <div>
            <h2 className="text-xl mb-2" style={{ color: '#14402A' }}>Internship Dashboard</h2>
            <p className="text-sm text-[#45604F] mb-6">Welcome, {intern.firstName}. Here is your ward assignment overview.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {[
                { label: 'Ward Assigned', value: intern.ward, icon: <MapPin size={20} />, color: A },
                { label: 'Cooperatives in District', value: cooperatives.count(), icon: <Users size={20} />, color: '#007F3D' },
                { label: 'Chamber Contact', value: 'Available', icon: <Building2 size={20} />, color: '#007F3D' },
              ].map(s => (
                <div key={s.label} className="rounded-xl p-4 flex items-center gap-3" style={{backgroundColor: '#ffffff', border: '1px solid #CBE6D4'}}>
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white" style={{ background: s.color }}>
                    {s.icon}
                  </div>
                  <div>
                    <p className="text-xs text-[#45604F]">{s.label}</p>
                    <p className="text-sm" style={{ color: '#14402A' }}>{s.value}</p>
                  </div>
                </div>
              ))}
            </div>
            <DashCard title="Quick Reference">
              <div className="space-y-3">
                {wardChamber && (
                  <div className="flex items-start gap-3 p-3 rounded-lg" style={{backgroundColor:'#ffffff'}}>
                    <Building2 size={16} className="mt-0.5" style={{ color: '#007F3D' }} />
                    <div>
                      <p className="text-sm text-[#45604F]">Your Ward Chamber: <strong>{wardChamber.name}</strong></p>
                      <p className="text-xs text-[#45604F]">{wardChamber.contactPhone} · {wardChamber.contactEmail}</p>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-3 p-3 rounded-lg" style={{backgroundColor:'#ffffff'}}>
                  <Users size={16} className="mt-0.5 text-green-600" />
                  <div>
                    <p className="text-sm text-[#45604F]">{cooperatives.count()} cooperatives registered in {intern.district}</p>
                    <p className="text-xs text-[#45604F]">All are successful BOZ programme applicants</p>
                  </div>
                </div>
              </div>
            </DashCard>
          </div>
        );

      case 'chamber':
        return (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl" style={{ color: '#14402A' }}>Ward Chamber of Commerce</h2>
              <button
                onClick={async () => {
                  setBackendChamber(undefined);
                  await refreshWardChamber();
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 rounded-lg hover:bg-[#E3F4E9]"
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>
            {chamberError && <p className="mb-3 text-xs rounded p-2" style={{color:'#A84708',backgroundColor:'#ffffff',border:"1px solid #f59e0b30"}}>{chamberError}</p>}
            {backendChamber === undefined && (
              <p className="text-sm text-[#45604F] mb-4">Loading chamber from server…</p>
            )}
            {backendChamber !== undefined && (
              <div className="mb-3 text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5" style={{ background: '#F3FBF5', color: '#005D23', border: '1px solid #E0EEE6' }}>
                <Building2 size={11} /> Loaded from BOZ server
              </div>
            )}
            {!wardChamber ? (
              <DashCard title="No Chamber Assigned">
                <p className="text-sm text-[#45604F]">No chamber has been assigned to your ward yet. Contact your ward administrator.</p>
              </DashCard>
            ) : (
              <>
                <DashCard title="Chamber Details">
                  <div className="mb-4 p-3 rounded-lg text-sm" style={{backgroundColor:'#ffffff',color:'#A84708'}}>{wardChamber.description}</div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <Field label="Chamber Name" value={wardChamber.name} />
                    <Field label="Location" value={wardChamber.location} />
                    <Field label="Sector Focus" value={wardChamber.sector} />
                    <Field label="Established" value={wardChamber.established} />
                    <Field label="Member Businesses" value={String(wardChamber.memberBusinesses)} />
                    <Field label="Province" value={wardChamber.provinceName || ''} />
                  </div>
                  <h4 className="text-sm text-[#45604F] mb-3">Chamber Contact Information</h4>
                  <div className="rounded-2xl p-5" style={{backgroundColor: '#ffffff', border: '1px solid #CBE6D4'}}>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm text-[#45604F]">
                        <Phone size={14} className="text-[#45604F]" />{wardChamber.contactPhone}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-[#45604F]">
                        <Mail size={14} className="text-[#45604F]" />{wardChamber.contactEmail}
                      </div>
                      {wardChamber.website && (
                        <div className="flex items-center gap-2 text-sm text-[#45604F]">
                          <Globe size={14} className="text-[#45604F]" />{wardChamber.website}
                        </div>
                      )}
                    </div>
                  </div>
                </DashCard>
                {chamberInternships.length > 0 && (
                  <DashCard title="Available Internship Programs">
                    <ul className="space-y-2">
                      {chamberInternships.map(prog => (
                        <li key={prog.id} className="flex items-start gap-2 text-sm text-[#45604F] p-2 rounded-lg bg-[#E3F4E9]">
                          <Award size={14} style={{ color: '#007F3D' }} className="mt-0.5" />
                          <div>
                            <p className="font-medium">{prog.title}</p>
                            <p className="text-xs text-[#45604F]">{prog.duration} · {prog.positions} positions · {prog.status}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </DashCard>
                )}
              </>
            )}
          </div>
        );

      case 'us-chambers':
        return (
          <div>
            <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>U.S. Partner Chambers</h2>
            
            <div className="mb-6 p-4 rounded-lg" style={{ backgroundColor: 'rgba(139, 92, 246, 0.1)', border: '1px solid rgba(139, 92, 246, 0.2)' }}>
              <div className="flex items-start gap-3">
                <Flag size={20} style={{ color: '#007F3D' }} className="mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold mb-1" style={{ color: '#14402A' }}>International Partnership Program</h3>
                  <p className="text-sm text-[#45604F]">
                    As a Build One Zambia intern, you have access to partnership opportunities with U.S. Chambers of Commerce. 
                    These chambers can provide mentorship, business connections, and export market guidance to support your ward's economic development.
                  </p>
                </div>
              </div>
            </div>

            <DashCard title="Suggested Partner Chambers">
              <p className="text-sm text-[#45604F] mb-4">
                Based on your ward's sector focus ({wardChamber?.sector || 'General Business'}), here are recommended U.S. partner chambers:
              </p>
              <div className="space-y-4">
                {suggestUSPartners(wardChamber?.sector || 'General Business', 10).map(chamber => (
                  <div key={chamber.id} className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-[#14402A] mb-1">{chamber.name}</h4>
                        <div className="flex items-center gap-2 text-xs text-[#45604F]">
                          <MapPin size={12} />
                          {chamber.city}, {chamber.state}
                        </div>
                      </div>
                      {chamber.isUSChamberMember && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-semibold">
                          U.S. Chamber Member
                        </span>
                      )}
                    </div>
                    
                    <div className="mt-3 pt-3 border-t border-gray-100">
                      <button 
                        className="text-sm flex items-center gap-1.5 transition-colors"
                        style={{ color: '#007F3D' }}
                        onMouseEnter={(e) => e.currentTarget.style.color = '#A84708'}
                        onMouseLeave={(e) => e.currentTarget.style.color = '#007F3D'}
                      >
                        <Globe size={13} />
                        Request Partnership Introduction
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </DashCard>

            <DashCard title="Partnership Benefits">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { icon: <Users size={16} />, title: 'Business Networking', desc: 'Connect with U.S. business owners and entrepreneurs' },
                  { icon: <Globe size={16} />, title: 'Export Markets', desc: 'Access guidance on exporting to American markets' },
                  { icon: <Award size={16} />, title: 'Mentorship', desc: 'Learn from experienced chamber professionals' },
                  { icon: <Briefcase size={16} />, title: 'Resources', desc: 'Access business tools and development resources' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-[#E3F4E9]">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: 'rgba(139, 92, 246, 0.1)', color: '#007F3D' }}>
                      {item.icon}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#14402A]">{item.title}</p>
                      <p className="text-xs text-[#45604F]">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </DashCard>
          </div>
        );

      case 'internships':
        return (
          <div>
            <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>Browse Internship Opportunities</h2>
            <p className="text-sm text-[#45604F] mb-6">Explore {allInternships.length} open internship programs from chambers across Zambia</p>
            <div className="space-y-4">
              {allInternships.map(internship => {
                const chamber = getAllChambers().find(c => c.id === internship.chamberId);
                return (
                  <div key={internship.id} className="rounded-2xl p-5" style={{backgroundColor: '#ffffff', border: '1px solid #CBE6D4'}}>
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h4 className="text-[#14402A] mb-0.5">{internship.title}</h4>
                        <p className="text-xs text-[#45604F]">{chamber?.location} · {chamber?.provinceName}</p>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700">{internship.status.toUpperCase()}</span>
                    </div>
                    <p className="text-sm text-[#45604F] mb-3">{internship.description}</p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3 text-sm text-[#45604F]">
                      <div className="flex items-center gap-2"><Clock size={13} className="text-[#45604F]" /> {internship.duration}</div>
                      <div className="flex items-center gap-2"><Users size={13} className="text-[#45604F]" /> {internship.positions} positions</div>
                      <div className="flex items-center gap-2"><Award size={13} className="text-[#45604F]" /> {internship.sector}</div>
                      {internship.applicationDeadline && (
                        <div className="flex items-center gap-2"><Calendar size={13} className="text-[#45604F]" /> {new Date(internship.applicationDeadline).toLocaleDateString()}</div>
                      )}
                    </div>
                    <div className="border-t border-gray-100 pt-3">
                      <details className="text-sm">
                        <summary className="cursor-pointer text-purple-600 hover:text-purple-700">View Details</summary>
                        <div className="mt-3 space-y-3">
                          <div>
                            <p className="text-xs text-[#45604F] mb-1">Requirements:</p>
                            <ul className="text-xs text-[#45604F] space-y-0.5 ml-4">
                              {internship.requirements.map((req, idx) => (
                                <li key={idx} className="list-disc">{req}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="text-xs text-[#45604F] mb-1">Benefits:</p>
                            <ul className="text-xs text-[#45604F] space-y-0.5 ml-4">
                              {internship.benefits.map((ben, idx) => (
                                <li key={idx} className="list-disc">{ben}</li>
                              ))}
                            </ul>
                          </div>
                          {chamber && (
                            <div>
                              <p className="text-xs text-[#45604F] mb-1">Chamber Contact:</p>
                              <p className="text-xs text-[#45604F]">{chamber.contactEmail} · {chamber.contactPhone}</p>
                            </div>
                          )}
                        </div>
                      </details>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'cooperatives':
        return <InternshipCooperativesSection />;

      case 'personal-details':
        return (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl" style={{ color: '#14402A' }}>Personal Details</h2>
              <button onClick={() => (editing ? savePersonalDetails() : setEditing(true))} disabled={savingDetails} className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D', opacity: savingDetails ? 0.6 : 1 }}>
                {editing ? <><Save size={14} /> {savingDetails ? 'Saving…' : 'Save'}</> : <><Edit2 size={14} /> Edit</>}
              </button>
            </div>
            <DashCard title="Personal Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(Object.keys(intern) as (keyof typeof intern)[]).filter(k => k !== 'wardId').map(k => {
                  const labels: Record<string, string> = {
                    firstName: 'First Name', lastName: 'Last Name', phone: 'Phone Number',
                    email: 'Email Address', ward: 'Ward', district: 'District',
                    province: 'Province', idNumber: 'NRC / ID Number',
                  };
                  return editing ? (
                    <div key={k}>
                      <label className="text-xs text-[#45604F] mb-1 block">{labels[k]}</label>
                      <input className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" value={intern[k]} onChange={e => setIntern(p => ({ ...p, [k]: e.target.value }))} />
                    </div>
                  ) : (
                    <Field key={k} label={labels[k]} value={intern[k]} />
                  );
                })}
              </div>
            </DashCard>
          </div>
        );

      case 'security':
        return (
          <div>
            <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>Security Settings</h2>
            <DashCard title="Change Password">
              <div className="max-w-md space-y-4">
                {[
                  { label: 'Current Password', value: pwCurrent, onChange: setPwCurrent },
                  { label: 'New Password', value: pwNew, onChange: setPwNew },
                  { label: 'Confirm New Password', value: pwConfirm, onChange: setPwConfirm },
                ].map(({ label, value, onChange }) => (
                  <div key={label}>
                    <label className="text-xs text-[#45604F] mb-1 block">{label}</label>
                    <input type="password" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none" placeholder="••••••••"
                      value={value} onChange={e => onChange(e.target.value)} />
                  </div>
                ))}
                {pwMsg && <p className="text-sm" style={{ color: pwMsg.type === 'success' ? '#007F3D' : '#dc2626' }}>{pwMsg.text}</p>}
                <button onClick={submitPasswordChange} disabled={pwSaving} className="px-5 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D', opacity: pwSaving ? 0.6 : 1 }}>
                  {pwSaving ? 'Updating…' : 'Update Password'}
                </button>
              </div>
            </DashCard>
          </div>
        );

      case 'address-book':
        return (
          <div>
            <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>Address Book</h2>
            <DashCard title="Primary Address">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[['Street Address', '45 Mapanza Rd'], ['Town', 'Monze'], ['District', 'Monze District'], ['Province', 'Southern Province'], ['Country', 'Zambia'], ['Postal Code', '50300']].map(([l, v]) => (
                  <Field key={l} label={l} value={v} />
                ))}
              </div>
              <button className="mt-4 text-sm flex items-center gap-1" style={{ color: '#007F3D' }}><Edit2 size={13} /> Edit Address</button>
            </DashCard>
          </div>
        );

      default:
        return null;
    }
  }

  return (
    <DashboardShell
      accentColor={A}
      title="Internship Portal"
      subtitle="BOZ ZAMBIA-US PARTNERSHIP"
      user={{ name: `${intern.firstName} ${intern.lastName}`, role: `${intern.ward} · ${intern.district}` }}
      navGroups={NAV}
      activeSection={active}
      onNavigate={(key) => navigate_(key as SectionKey)}
    >
      {renderSection()}
    </DashboardShell>
  );
}