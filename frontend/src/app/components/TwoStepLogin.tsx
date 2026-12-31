import { useEffect, useState } from 'react';
import { api, Btn, Field, field, GREEN, RED, useAct } from './social/kit';

/** Shown until the owner of the account has replaced a password that stood in public code. */
export function ExposedPassword() {
  const [show, setShow] = useState(false);
  useEffect(() => { api<{ passwordExposed?: boolean }>('GET', '/auth/two-step').then(r => setShow(!!r.passwordExposed)).catch(() => {}); }, []);
  if (!show) return null;
  return <div role="alert" className="mb-6 p-4 rounded-xl text-sm" style={{ backgroundColor: '#fef2f2', border: '2px solid #dc2626', color: '#7f1d1d' }}><p className="font-bold text-base">Change your password today</p><p className="mt-1">The password you signed in with was published in the website's code, so other people may know it. The main administrator changes it in Railway: open the backend service, then Variables, then ADMIN_PASSWORD. Everyone else can use "Change password" in the dashboard. This message goes away after you sign in with the new password.</p></div>;
}

/** Turns the second login step (a code from an authenticator app) on and off for the signed-in account. */
export function TwoStepLogin() {
  const [state, setState] = useState<{ on: boolean; spareLeft: number } | null>(null);
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [spare, setSpare] = useState<string[] | null>(null);
  const [code, setCode] = useState('');
  const { act, busy, shown } = useAct();
  const load = () => api<{ on: boolean; spareLeft: number }>('GET', '/auth/two-step').then(setState).catch(() => {});
  useEffect(() => { load(); }, []);
  const input = <Field label="6-digit code from the app"><input inputMode="numeric" autoComplete="one-time-code" maxLength={10} className={`${field} !w-40`} value={code} onChange={e => setCode(e.target.value)} /></Field>;
  return (
    <div className="max-w-md space-y-4 text-sm text-gray-800">
      {shown}
      {!state ? null : spare ? <><p><strong>Two-step login is on.</strong> Write down these spare codes and keep them safe. Each one works once if you lose your phone. You will not see them again.</p><ul className="grid grid-cols-2 gap-2 font-mono text-base">{spare.map(s => <li key={s} className="p-2 rounded bg-gray-100 text-center text-gray-900">{s}</li>)}</ul><Btn onClick={() => { setSpare(null); load(); }}>I wrote them down</Btn></>
        : state.on ? <><p><strong style={{ color: GREEN }}>On.</strong> You need your password and a code from your phone to log in. Spare codes left: {state.spareLeft}.</p>{input}<Btn outline color={RED} busy={busy === 'off'} disabled={!code} onClick={() => act('off', async () => { await api('POST', '/auth/two-step/off', { code }); setCode(''); await load(); return 'Two-step login is off.'; })}>Turn off</Btn></>
        : setup ? <><p>1. Open an authenticator app on your phone, for example Google Authenticator, and scan this picture.</p><img src={setup.qr} alt="Code to scan with the authenticator app" width={200} height={200} /><p className="break-all">Or type this key in the app: <strong>{setup.secret}</strong></p><p>2. Enter the code that the app shows.</p>{input}<Btn busy={busy === 'on'} disabled={!code} onClick={() => act('on', async () => { const r = await api<{ spare: string[] }>('POST', '/auth/two-step/finish', { code }); setCode(''); setSetup(null); setSpare(r.spare); })}>Turn on</Btn></>
        : <><p>Off. With two-step login, a stolen password is not enough to get into the dashboard.</p><Btn busy={busy === 'begin'} onClick={() => act('begin', async () => { setSetup(await api('POST', '/auth/two-step/begin')); })}>Set it up</Btn></>}
    </div>
  );
}
