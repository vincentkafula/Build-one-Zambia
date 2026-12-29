import { useLoadedList } from '../../hooks/useLoadedList';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  LayoutDashboard, Package, PackagePlus, Globe, Users, UserCircle, Lock, MapPin,
  CheckCircle, Clock, Edit2, Save,
  Phone, Mail, TrendingUp, DollarSign, FileText, Download, ShieldCheck, Loader2, AlertCircle
} from 'lucide-react';
import { DashboardShell, DashCard } from '../../components/DashboardShell';
import { registrationApi, CoopCertificate, orgResourcesApi, EquipmentRecord, ExportRecord, InvestorRecord, securityApi } from '../../lib/api';

const A = '#007F3D';
const NAVY = '#ffffff'; // heading/value text on the dark green theme

type SectionKey = 'overview' | 'equip-approved' | 'equip-applied' | 'exports' | 'investors' | 'documents' | 'personal-details' | 'security' | 'address-book';

const NAV: { group: string; items: { key: SectionKey; label: string; icon: React.ReactNode }[] }[] = [
  {
    group: 'MAIN',
    items: [{ key: 'overview', label: 'Overview', icon: <LayoutDashboard size={16} /> }],
  },
  {
    group: 'EQUIPMENT',
    items: [
      { key: 'equip-approved', label: 'Equipment Approved', icon: <Package size={16} /> },
      { key: 'equip-applied', label: 'Equipment Applied', icon: <PackagePlus size={16} /> },
    ],
  },
  {
    group: 'TRADE',
    items: [
      { key: 'exports', label: 'Products Exported', icon: <Globe size={16} /> },
      { key: 'investors', label: 'List of Investors', icon: <Users size={16} /> },
    ],
  },
  {
    group: 'PROFILE',
    items: [
      { key: 'documents', label: 'Registration Certificate', icon: <FileText size={16} /> },
      { key: 'personal-details', label: 'Organisation Details', icon: <UserCircle size={16} /> },
      { key: 'security', label: 'Security Settings', icon: <Lock size={16} /> },
      { key: 'address-book', label: 'Address Book', icon: <MapPin size={16} /> },
    ],
  },
];



function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    Approved: '#007F3D', Active: '#007F3D', Delivered: '#007F3D',
    Pending: '#A84708', 'Under Review': A, Negotiating: A,
    'In Transit': '#C2570C', Processing: '#C2570C', Interested: '#A84708',
  };
  const c = colors[status] || '#6b7280';
  return (
    <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: `${c}18`, color: c, border: `1px solid ${c}30`, fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
      {status}
    </span>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs mb-1" style={{ color: '#5f6b64', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}>{label}</p>
      <p style={{ color: 'rgba(17,17,17,0.85)', fontSize: '0.9rem' }}>{value}</p>
    </div>
  );
}

function printCertificate() {
  const el = document.getElementById('coop-cert-print');
  if (!el) return;
  const html = `<!DOCTYPE html><html><head><title>BOZ Cooperative Certificate</title>
    <link href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;600;700&family=Open+Sans&display=swap" rel="stylesheet">
    <style>*{margin:0;padding:0;box-sizing:border-box}body{background:#fff;font-family:'Open Sans',sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{size:A4 landscape;margin:0}</style>
    </head><body>${el.outerHTML}</body></html>`;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); w.close(); }, 600);
}

function CertificateVisual({ cert }: { cert: CoopCertificate }) {
  const issued = new Date(cert.dateOfIssue).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div id="coop-cert-print" style={{
      width: '100%', maxWidth: '900px', margin: '0 auto', background: '#fff', color: '#14402A',
      border: `3px double ${A}`, borderRadius: '6px', padding: '40px 48px', position: 'relative',
    }}>
      {cert.isSample && (
        <div style={{
          position: 'absolute', top: '45%', left: '50%', transform: 'translate(-50%, -50%) rotate(-30deg)',
          fontFamily: 'Oswald, sans-serif', fontSize: '4rem', fontWeight: 700, letterSpacing: '0.1em',
          color: 'rgba(220,38,38,0.15)', pointerEvents: 'none', whiteSpace: 'nowrap', zIndex: 1,
        }}>
          SAMPLE — NOT VALID
        </div>
      )}
      <div style={{ textAlign: 'center', marginBottom: '20px' }}>
        <img src="/logo-boz.png" alt="Build One Zambia" style={{ width: '56px', height: '56px', objectFit: 'contain', margin: '0 auto 8px' }} />
        <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '11px', letterSpacing: '0.2em', color: A }}>REPUBLIC OF ZAMBIA</p>
        <p style={{ fontSize: '11px', color: '#555' }}>Registered under the Cooperatives Act, Chapter 119 of the Laws of Zambia</p>
        <h1 style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.6rem', letterSpacing: '0.08em', color: A, margin: '14px 0 4px', textTransform: 'uppercase' }}>
          Cooperative Registration Certificate
        </h1>
      </div>

      <p style={{ textAlign: 'center', fontStyle: 'italic', color: '#555', marginBottom: '8px' }}>This is to certify that</p>
      <p style={{ textAlign: 'center', fontFamily: 'Oswald, sans-serif', fontSize: '1.8rem', color: '#14402A', margin: '0 0 6px', textTransform: 'uppercase' }}>{cert.cooperativeName}</p>
      <p style={{ textAlign: 'center', color: '#555', marginBottom: '20px', fontSize: '0.9rem' }}>
        has been duly registered as a {cert.legalStatus} and is entitled to all rights, privileges and obligations conferred by law.
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 24px', fontSize: '0.85rem', marginBottom: '20px', borderTop: '1px solid #ddd', borderBottom: '1px solid #ddd', padding: '16px 0' }}>
        <p><strong>Certificate No:</strong> {cert.certificateNo}</p>
        <p><strong>Registration No:</strong> {cert.registrationNumber}</p>
        <p><strong>Date of Registration:</strong> {issued}</p>
        <p><strong>Type of Cooperative:</strong> {cert.typeOfCooperative}</p>
        <p style={{ gridColumn: '1 / -1' }}><strong>Registered Office:</strong> {cert.registeredOffice}</p>
        <p style={{ gridColumn: '1 / -1' }}><strong>Group Chairperson / Contact:</strong> {cert.contactPerson} · {cert.contactPhone}</p>
      </div>

      <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '0.8rem', letterSpacing: '0.06em', color: A, marginBottom: '8px' }}>
        REGISTERED MEMBERS ({cert.memberCount})
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2px 20px', fontSize: '0.78rem', marginBottom: '24px' }}>
        {cert.members.map(m => (
          <p key={m.membershipNumber} style={{ margin: 0 }}>
            {m.position}. {m.fullName || <span style={{ color: '#b91c1c' }}>Unknown member ({m.membershipNumber})</span>}
            <span style={{ color: '#888' }}> — {m.membershipNumber}</span>
          </p>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderTop: '1px solid #ddd', paddingTop: '16px' }}>
        <div>
          <div style={{ width: '140px', height: '1px', backgroundColor: '#ffffff', marginBottom: '6px' }} />
          <p style={{ fontSize: '0.7rem', color: '#555' }}>Registrar of Cooperatives</p>
        </div>
        <p style={{ fontSize: '0.68rem', color: '#888', textAlign: 'right' }}>
          Issued {issued} · bozplans.org<br />This certificate is the property of the Registrar of Cooperatives.
        </p>
      </div>
    </div>
  );
}

function EquipmentSection({ view }: { view: 'approved' | 'applied' }) {
  const [items, setItems] = useState<EquipmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', category: '', condition: '', justification: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState('');

  const load = () => {
    setLoading(true);
    orgResourcesApi.listEquipment()
      .then(res => setItems(res.equipment))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load equipment records.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const filtered = view === 'approved' ? items.filter(i => i.status === 'approved') : items;

  const submit = async () => {
    if (!form.name.trim() || !form.category.trim()) { setSubmitMsg('Equipment name and category are required.'); return; }
    setSubmitting(true);
    setSubmitMsg('');
    try {
      await orgResourcesApi.applyForEquipment(form);
      setSubmitMsg('Application submitted successfully.');
      setForm({ name: '', category: '', condition: '', justification: '' });
      setShowForm(false);
      load();
    } catch (e) {
      setSubmitMsg(e instanceof Error ? e.message : 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl" style={{ color: '#14402A' }}>{view === 'approved' ? 'Equipment Approved' : 'Equipment Applied'}</h2>
        {view === 'applied' && (
          <button onClick={() => { setShowForm(s => !s); setSubmitMsg(''); }} className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D' }}>
            <PackagePlus size={16} /> Apply for Equipment
          </button>
        )}
      </div>

      {showForm && (
        <DashCard title="New Equipment Application">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input placeholder="Equipment name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="px-3 py-2 rounded-lg text-sm" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111' }} />
            <input placeholder="Category (e.g. Irrigation, Processing)" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="px-3 py-2 rounded-lg text-sm" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111' }} />
            <textarea placeholder="Why does your cooperative need this?" value={form.justification} onChange={e => setForm(f => ({ ...f, justification: e.target.value }))} className="px-3 py-2 rounded-lg text-sm md:col-span-2" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111', minHeight: 70 }} />
          </div>
          {submitMsg && <p className="text-sm mb-3" style={{ color: submitMsg.includes('success') ? '#007F3D' : '#dc2626' }}>{submitMsg}</p>}
          <button onClick={submit} disabled={submitting} className="px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D' }}>
            {submitting ? 'Submitting…' : 'Submit Application'}
          </button>
        </DashCard>
      )}

      <div className="mt-4">
        <DashCard title={`${filtered.length} ${view === 'approved' ? 'Items Approved' : 'Applications'}`}>
          {loading ? (
            <div className="flex items-center gap-2 py-10 justify-center text-[#45604F]"><Loader2 size={18} className="animate-spin" /> Loading…</div>
          ) : error ? (
            <p className="text-sm py-6 text-center" style={{ color: '#B91C1C' }}>{error}</p>
          ) : filtered.length === 0 ? (
            <p className="text-sm py-10 text-center text-[#45604F]">No {view === 'approved' ? 'approved equipment yet' : 'equipment applications yet'}.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100">
                    {(view === 'approved' ? ['Equipment', 'Category', 'Approved Date', 'Condition', 'Assigned By'] : ['Equipment', 'Category', 'Applied Date', 'Status']).map(h => (
                      <th key={h} className="text-left text-xs text-[#45604F] pb-2 pr-4">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(eq => (
                    <tr key={eq.id} className="border-b hover:bg-[#E3F4E9]" style={{ borderColor: '#CBE6D4' }}>
                      <td className="py-3 pr-4 text-[#45604F]">{eq.name}</td>
                      <td className="py-3 pr-4 text-[#45604F]">{eq.category}</td>
                      {view === 'approved' ? (
                        <>
                          <td className="py-3 pr-4 text-[#45604F]">{eq.approvedDate ? new Date(eq.approvedDate).toLocaleDateString() : '—'}</td>
                          <td className="py-3 pr-4"><StatusBadge status={eq.condition} /></td>
                          <td className="py-3 text-[#45604F]">{eq.assignedBy || '—'}</td>
                        </>
                      ) : (
                        <>
                          <td className="py-3 pr-4 text-[#45604F]">{new Date(eq.appliedDate).toLocaleDateString()}</td>
                          <td className="py-3"><StatusBadge status={eq.status === 'under_review' ? 'Under Review' : eq.status.charAt(0).toUpperCase() + eq.status.slice(1)} /></td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DashCard>
      </div>
    </div>
  );
}

function ExportsSection() {
  const [items, setItems] = useState<ExportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ product: '', destination: '', quantity: '', value: '', date: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState('');

  const load = () => {
    setLoading(true);
    orgResourcesApi.listExports()
      .then(res => setItems(res.exports))
      .catch(e => setError(e instanceof Error ? e.message : 'Could not load export records.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const totalValue = items.reduce((s, e) => s + (parseFloat(String(e.value).replace(/[^0-9.]/g, '')) || 0), 0);
  const delivered = items.filter(e => e.status === 'Delivered').length;

  const submit = async () => {
    if (!form.product.trim() || !form.destination.trim()) { setSubmitMsg('Product and destination are required.'); return; }
    setSubmitting(true);
    setSubmitMsg('');
    try {
      await orgResourcesApi.logExport(form);
      setSubmitMsg('Export record added.');
      setForm({ product: '', destination: '', quantity: '', value: '', date: '' });
      setShowForm(false);
      load();
    } catch (e) {
      setSubmitMsg(e instanceof Error ? e.message : 'Failed to save. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl" style={{ color: '#14402A' }}>Products Exported</h2>
        <button onClick={() => { setShowForm(s => !s); setSubmitMsg(''); }} className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D' }}>
          <Globe size={16} /> Log Export
        </button>
      </div>

      {showForm && (
        <DashCard title="New Export Record">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input placeholder="Product" value={form.product} onChange={e => setForm(f => ({ ...f, product: e.target.value }))} className="px-3 py-2 rounded-lg text-sm" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111' }} />
            <input placeholder="Destination country" value={form.destination} onChange={e => setForm(f => ({ ...f, destination: e.target.value }))} className="px-3 py-2 rounded-lg text-sm" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111' }} />
            <input placeholder="Quantity (e.g. 500 kg)" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} className="px-3 py-2 rounded-lg text-sm" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111' }} />
            <input placeholder="Value (e.g. ZMW 45,000)" value={form.value} onChange={e => setForm(f => ({ ...f, value: e.target.value }))} className="px-3 py-2 rounded-lg text-sm" style={{ backgroundColor: '#fff', border: '1px solid #d1d5db', color: '#111' }} />
          </div>
          {submitMsg && <p className="text-sm mb-3" style={{ color: submitMsg.includes('added') ? '#007F3D' : '#dc2626' }}>{submitMsg}</p>}
          <button onClick={submit} disabled={submitting} className="px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D' }}>
            {submitting ? 'Saving…' : 'Save Export Record'}
          </button>
        </DashCard>
      )}

      <div className="grid grid-cols-3 gap-4 my-6">
        {[
          { label: 'Total Exports', value: items.length },
          { label: 'Total Value', value: `ZMW ${totalValue.toLocaleString()}` },
          { label: 'Delivered', value: delivered },
        ].map(s => (
          <div key={s.label} className="rounded-xl p-4 text-center" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
            <p className="text-2xl" style={{ color: '#007F3D' }}>{s.value}</p>
            <p className="text-xs text-[#45604F] mt-1">{s.label}</p>
          </div>
        ))}
      </div>

      <DashCard title="Export Records">
        {loading ? (
          <div className="flex items-center gap-2 py-10 justify-center text-[#45604F]"><Loader2 size={18} className="animate-spin" /> Loading…</div>
        ) : error ? (
          <p className="text-sm py-6 text-center" style={{ color: '#B91C1C' }}>{error}</p>
        ) : items.length === 0 ? (
          <p className="text-sm py-10 text-center text-[#45604F]">No export records logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Product', 'Destination', 'Quantity', 'Value', 'Date', 'Status'].map(h => (
                    <th key={h} className="text-left text-xs text-[#45604F] pb-2 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map(ex => (
                  <tr key={ex.id} className="border-b hover:bg-[#E3F4E9]" style={{ borderColor: '#CBE6D4' }}>
                    <td className="py-3 pr-4 text-[#45604F]">{ex.product}</td>
                    <td className="py-3 pr-4 text-[#45604F]">{ex.destination}</td>
                    <td className="py-3 pr-4 text-[#45604F]">{ex.quantity}</td>
                    <td className="py-3 pr-4 text-[#45604F]">{ex.value}</td>
                    <td className="py-3 pr-4 text-[#45604F]">{new Date(ex.date).toLocaleDateString()}</td>
                    <td className="py-3"><StatusBadge status={ex.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashCard>
    </div>
  );
}

function InvestorsSection({ source }: { source: 'coop' | 'chamber' }) {
  const [items, setItems] = useState<InvestorRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const call = source === 'coop' ? orgResourcesApi.coopInvestors() : orgResourcesApi.chamberInvestors();
    call.then(res => setItems(res.investors)).catch(e => setError(e instanceof Error ? e.message : 'Could not load investors.')).finally(() => setLoading(false));
  }, [source]);

  return (
    <div>
      <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>List of Investors</h2>
      {loading ? (
        <div className="flex items-center gap-2 py-10 justify-center text-[#45604F]"><Loader2 size={18} className="animate-spin" /> Loading…</div>
      ) : error ? (
        <p className="text-sm py-6 text-center" style={{ color: '#B91C1C' }}>{error}</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl p-8 text-center" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
          <p className="text-sm text-[#45604F]">No investors have been connected to you yet. BOZ's investor-relations team links real investor contacts here as they express interest.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map(inv => (
            <div key={inv.id} className="rounded-2xl p-5" style={{ backgroundColor: '#ffffff', border: '1px solid #CBE6D4' }}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h4 className="text-[#14402A] mb-0.5">{inv.name}</h4>
                  <p className="text-xs text-[#45604F]">{inv.country} · {inv.sector}</p>
                </div>
                <StatusBadge status={inv.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="flex items-center gap-2 text-sm text-[#45604F]"><Users size={14} className="text-[#45604F]" />{inv.contactPerson || '—'}</div>
                <div className="flex items-center gap-2 text-sm text-[#45604F]"><Phone size={14} className="text-[#45604F]" />{inv.phone || '—'}</div>
                <div className="flex items-center gap-2 text-sm text-[#45604F] col-span-2"><Mail size={14} className="text-[#45604F]" />{inv.email || '—'}</div>
              </div>
              {inv.investmentInterest && (
                <div className="rounded-lg px-3 py-2 text-sm" style={{ backgroundColor: '#ffffff', color: '#007F3D' }}>
                  <span className="text-green-600 mr-1">Interest:</span>{inv.investmentInterest}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CertificateSection() {
  const [cert, setCert] = useState<CoopCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await registrationApi.getCoopCertificate();
        setCert(res.certificate);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load your certificate.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div>
      <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>Registration Certificate</h2>
      <DashCard title="Cooperative Registration Certificate">
        {loading ? (
          <div className="flex items-center gap-2 py-10 justify-center text-[#45604F]">
            <Loader2 size={18} className="animate-spin" /> Loading your certificate…
          </div>
        ) : error ? (
          <div className="flex items-start gap-3 rounded-lg px-4 py-3" style={{ backgroundColor: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.25)' }}>
            <AlertCircle size={18} style={{ color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
            <p className="text-sm" style={{ color: '#B91C1C' }}>{error}</p>
          </div>
        ) : cert ? (
          <>
            {cert.isSample ? (
              <div className="flex items-start gap-3 mb-5 rounded-lg px-4 py-3" style={{ backgroundColor: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)' }}>
                <AlertCircle size={18} style={{ color: '#A84708', flexShrink: 0, marginTop: 2 }} />
                <p className="text-sm" style={{ color: '#A84708' }}>
                  <strong>Template preview only</strong> — no real application is linked to this account, so this is sample data
                  showing how the certificate will look. A real cooperative's certificate is populated from their actual
                  approved application.
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-3 mb-5 rounded-lg px-4 py-3" style={{ backgroundColor: '#ffffff', border: '1px solid rgba(0,113,43,0.3)' }}>
                <ShieldCheck size={18} style={{ color: '#007F3D', flexShrink: 0, marginTop: 2 }} />
                <p className="text-sm" style={{ color: '#007F3D' }}>
                  Populated automatically from your online cooperative application — {cert.memberCount} registered members.
                </p>
              </div>
            )}
            <div className="mb-5" style={{ backgroundColor: '#f3f4f6', padding: '20px', borderRadius: '8px' }}>
              <CertificateVisual cert={cert} />
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={printCertificate} className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm" style={{ background: '#007F3D' }}>
                <Download size={15} /> Download / Print Certificate
              </button>
            </div>
          </>
        ) : null}
      </DashCard>
    </div>
  );
}

export default function CooperativeDashboard() {
  const equipment = useLoadedList(() => orgResourcesApi.listEquipment().then(r => r.equipment));
  const exportsList = useLoadedList(() => orgResourcesApi.listExports().then(r => r.exports));
  const investors = useLoadedList(() => orgResourcesApi.coopInvestors().then(r => r.investors));
  const approvedCount = equipment.items.filter(i => i.status === 'approved').length;
  const recentActivity = [
    ...equipment.items.map(i => ({
      text: `${i.name}: ${i.status === 'approved' ? 'approved' : i.status === 'rejected' ? 'not approved' : 'application under review'}`,
      time: i.approvedDate || i.appliedDate || '',
      icon: i.status === 'approved' ? <CheckCircle size={14} className="text-green-500" /> : <Clock size={14} className="text-yellow-500" />,
    })),
    ...exportsList.items.map(x => ({
      text: `${x.product} export to ${x.destination}: ${x.status}`,
      time: x.date || '',
      icon: <TrendingUp size={14} style={{ color: '#007F3D' }} />,
    })),
  ].sort((a, b) => (Date.parse(b.time) || 0) - (Date.parse(a.time) || 0)).slice(0, 5);
  const [active, setActive] = useState<SectionKey>('overview');
  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwConfirm, setPwConfirm] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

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

  const sessionUser = (() => {
    try { return JSON.parse(sessionStorage.getItem('boz_election_user') ?? 'null'); } catch { return null; }
  })();
  const isAdminAccess = sessionUser?.role === 'super_admin' || sessionUser?.role === 'admin';

  const [org, setOrg] = useState({
    name: sessionUser?.name || (isAdminAccess ? 'Admin Access — Preview Cooperative' : 'Cooperative'),
    regNumber: sessionUser?.registrationId || '',
    phone: sessionUser?.phone || '',
    email: sessionUser?.email || '',
    province: sessionUser?.scopeName || '',
    district: '',
    ward: '',
    address: '',
  });
  const [savingOrg, setSavingOrg] = useState(false);

  // The org details above used to always be a mix of hardcoded fallback
  // values ("Choma Valley Cooperative Society", etc.) regardless of who
  // was actually logged in — replaced with the real registration record.
  useEffect(() => {
    registrationApi.mySelf('cooperative').then(res => {
      const reg = res.registration;
      setOrg({
        name: String(reg.cooperativeName || org.name),
        regNumber: String(reg.id || ''),
        phone: String(reg.contactPhone || ''),
        email: String(reg.email || ''),
        province: String(reg.province || ''),
        district: String(reg.district || ''),
        ward: String(reg.ward || ''),
        address: String(reg.address || ''),
      });
    }).catch(() => { /* no real application linked — keep the placeholder so the UI still renders */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveOrgDetails() {
    setSavingOrg(true);
    try {
      await registrationApi.updateMySelf('cooperative', {
        cooperativeName: org.name,
        contactPhone: org.phone,
        email: org.email,
        district: org.district,
        ward: org.ward,
        address: org.address,
      });
      setEditing(false);
    } catch {
      // Keep the form open with the entered values on failure.
    } finally {
      setSavingOrg(false);
    }
  }

  function navigate_(key: SectionKey) {
    setActive(key);
  }

  function renderSection() {
    switch (active) {
      case 'overview':
        return (
          <div>
            <h2 className="text-xl mb-6" style={{ color: '#14402A' }}>Cooperative Overview</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {[
                { label: 'Equipment Approved', value: equipment.count(approvedCount), icon: <Package size={20} />, color: A },
                { label: 'Equipment Applied', value: equipment.count(equipment.items.length - approvedCount), icon: <PackagePlus size={20} />, color: '#007F3D' },
                { label: 'Products Exported', value: exportsList.count(), icon: <Globe size={20} />, color: '#007F3D' },
                { label: 'Investors', value: investors.count(), icon: <Users size={20} />, color: '#007F3D' },
              ].map(s => (
                <div key={s.label} className="rounded-xl p-4 flex items-center gap-3" style={{backgroundColor: '#ffffff', border: '1px solid #CBE6D4'}}>
                  <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white" style={{ background: s.color }}>
                    {s.icon}
                  </div>
                  <div>
                    <p className="text-xs text-[#45604F]">{s.label}</p>
                    <p className="text-xl" style={{ color: '#14402A' }}>{s.value}</p>
                  </div>
                </div>
              ))}
            </div>
            <DashCard title="Recent Activity">
              <div className="space-y-3">
                {recentActivity.map((item, i) => (
                  <div key={i} className="flex items-start gap-3 py-2 border-b border-gray-100 last:border-0">
                    <div className="mt-0.5">{item.icon}</div>
                    <div className="flex-1">
                      <p className="text-sm text-[#45604F]">{item.text}</p>
                      <p className="text-xs text-[#45604F]">{Number.isNaN(Date.parse(item.time)) ? item.time : new Date(item.time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                  </div>
                ))}
                {recentActivity.length === 0 && (
                  <p className="text-sm text-[#45604F]">
                    {equipment.state === 'loading' ? 'Loading…' : equipment.state === 'failed' ? 'Your activity could not be loaded. Please try again later.' : 'No activity yet. Equipment applications and exports will appear here.'}
                  </p>
                )}
              </div>
            </DashCard>
          </div>
        );

      case 'equip-approved':
        return <EquipmentSection view="approved" />;

      case 'equip-applied':
        return <EquipmentSection view="applied" />;

      case 'exports':
        return <ExportsSection />;

      case 'investors':
        return <InvestorsSection source="coop" />;

      case 'documents':
        return <CertificateSection />;

      case 'personal-details':
        return (
          <div>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl" style={{ color: '#14402A' }}>Organisation Details</h2>
              <button
                onClick={() => (editing ? saveOrgDetails() : setEditing(true))}
                disabled={savingOrg}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm"
                style={{ background: '#007F3D', opacity: savingOrg ? 0.6 : 1 }}
              >
                {editing ? <><Save size={14} /> {savingOrg ? 'Saving…' : 'Save'}</> : <><Edit2 size={14} /> Edit</>}
              </button>
            </div>
            <DashCard title="Organisation Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(Object.keys(org) as (keyof typeof org)[]).map(k => {
                  const labels: Record<keyof typeof org, string> = {
                    name: 'Organisation Name', regNumber: 'Registration Number',
                    phone: 'Phone Number', email: 'Email Address',
                    province: 'Province', district: 'District', ward: 'Ward', address: 'Physical Address',
                  };
                  return editing ? (
                    <div key={k}>
                      <label className="text-xs text-[#45604F] mb-1 block">{labels[k]}</label>
                      <input
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-[#45604F] focus:outline-none"
                        value={org[k]}
                        onChange={e => setOrg(prev => ({ ...prev, [k]: e.target.value }))}
                        style={{ '--tw-ring-color': A } as React.CSSProperties}
                      />
                    </div>
                  ) : (
                    <Field key={k} label={labels[k]} value={org[k]} />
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
            <DashCard title="Two-Factor Authentication">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-[#45604F] mb-1">SMS Authentication</p>
                  <p className="text-xs text-[#45604F]">Receive a code via SMS when signing in</p>
                </div>
                <div className="w-11 h-6 rounded-full relative cursor-pointer" style={{backgroundColor:'#E3F4E9'}}>
                  <div className="w-4 h-4 rounded-full absolute top-1 left-1" style={{backgroundColor:"white"}} />
                </div>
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
                {[
                  ['Street Address', 'Plot 12, Mapanza Road'],
                  ['City/Town', 'Choma'],
                  ['District', 'Choma District'],
                  ['Province', 'Southern Province'],
                  ['Country', 'Zambia'],
                  ['Postal Code', '50400'],
                ].map(([label, val]) => (
                  <Field key={label} label={label} value={val} />
                ))}
              </div>
              <button className="mt-4 text-sm flex items-center gap-1" style={{ color: '#007F3D' }}>
                <Edit2 size={13} /> Edit Address
              </button>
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
      title="Cooperative"
      subtitle="BOZ COOPERATIVE PORTAL"
      user={{ name: org.name, role: `Reg. ${org.regNumber}` }}
      navGroups={NAV}
      activeSection={active}
      onNavigate={(key) => navigate_(key as SectionKey)}
      notifications={2}
    >
      {renderSection()}
    </DashboardShell>
  );
}
