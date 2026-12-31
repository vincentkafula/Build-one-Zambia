import { useState } from 'react';
import { LegalPage, type LegalSection } from '../../components/LegalPage';

/** What the website keeps on a visitor's device. Keep this list the same as the code. */
const ITEMS: [string, string, string, string][] = [
  ['dev_disclaimer_dismissed', 'Everyone', 'Remembers that you closed the notice at the bottom of the page.', 'Until you close the browser tab'],
  ['boz_chat', 'People who use the assistant', 'Keeps your conversation open when you move to another page.', 'Until you close the browser tab'],
  ['boz_session_token, boz_session_created, boz_election_user', 'People who sign in', 'Keep you signed in and end the session after 8 hours.', 'Until you sign out or close the browser tab'],
  ['boz_super_admin_token, boz_super_admin_user', 'Administrators', 'Keep the Admin Panel open.', 'Until you sign out or close the browser tab'],
  ['election_auth_attempts', 'People who sign in', 'Counts wrong passwords, to stop people from guessing.', 'Until you close the browser tab'],
  ['boz_remembered_email', 'People who tick "Remember me"', 'Fills in your email address or username the next time. Your password is never saved here.', 'Until you sign in without the tick, or delete it'],
  ['boz_offline_queue, zambia_election_db and election figures', 'Election staff', 'Keep results that could not be sent, so that nothing is lost without internet. For other visitors the database is empty.', 'Until the results are sent or you delete them'],
  ['boz_voter_roll', 'Administrators who upload a voter list', 'A copy of the list for work without internet.', 'Until the administrator clears the list'],
];

const SECTIONS: LegalSection[] = [
  { title: 'What this policy covers', body: [
    'This policy explains what www.bozplans.org saves on your phone or computer, why, and how you can remove it. Build One Zambia ("BOZ", "we", "us" or "our") is responsible for it. It forms part of /privacy and should be read together with /terms.',
  ] },
  { title: 'What cookies and browser storage are', body: [
    'A cookie is a small text file that a website saves in your browser and that is sent back to the website each time you visit. Browser storage is similar, but it stays on your device and is not sent by itself.',
    'We use browser storage. Our own website does not set cookies. In this policy we use "cookies" for both, because most people know that word.',
  ] },
  { title: 'What we do not do', body: [
    [
      'We do not use advertising cookies.',
      'We do not follow you across other websites.',
      'We do not use Google Analytics, Facebook Pixel or similar tools.',
      'We do not build a profile of you or sell information about your visit.',
    ],
    'We count how often each page is opened. We store only the page and the day, nothing about who opened it.',
  ] },
  { title: 'What we save, and why', body: [
    'The table above lists every item. We save them only because the website, or a service you asked for, does not work properly without them. That is why we do not ask you to accept them first. If we ever want to use other cookies, we will ask for your clear consent before we save them, and you will be able to say no.',
  ] },
  { title: 'Cookies from other companies', body: [
    'Some services on this website come from other companies. They may save their own cookies under their own policies, and we do not control those.',
    [
      'Flutterwave handles payments. Its payment program loads when you go to the checkout in the shop, or press the button to pay on the donation page.',
      'YouTube shows our videos and music. We use its privacy mode, and the player loads only after you press play. Small preview pictures of songs come from YouTube when you open the music page.',
      'Facebook may show a live broadcast. The player loads only after you press the button to show the video.',
      'Links to Facebook, Instagram, X, YouTube and WhatsApp take you to those websites, where their own rules apply. The links themselves save nothing.',
    ],
    'When something loads from another company, that company can see your internet address, as every website can.',
  ] },
  { title: 'Emails', body: [
    'Our website does not record whether you open an email from us or press a link in it. You can stop our news emails at any time with the link at the bottom of each one.',
  ] },
  { title: 'How to remove or block them', body: [
    'Use the button above to delete what this website has saved on this device. You can also delete or block cookies in the settings of your browser, usually under "Privacy" or "Site data".',
    'You can read the whole website without them. If you block them, you may not be able to sign in, and the notice at the bottom will appear on every visit.',
    'If you share a phone or use a computer in an internet cafe, always sign out and close the browser when you finish.',
  ] },
  { title: 'The law', body: [
    'Information that can be linked to you is protected by Article 17 of the Constitution of Zambia and the Data Protection Act No. 3 of 2021. You have the rights described in /privacy, including the right to complain to the Data Protection Commissioner of Zambia. This policy is governed by the laws of the Republic of Zambia.',
  ] },
  { title: 'Changes and questions', body: [
    'We will change this page when the website changes, and show the new date at the top. For questions, write to privacy@bozplans.org.',
  ] },
];

const cell = 'block md:table-cell px-4 py-1.5 md:py-3 align-top';

export default function CookiePolicyPage() {
  return (
    <LegalPage
      path="/cookies"
      title="COOKIE POLICY"
      updated="31 December 2026"
      summary={[
        'We save only what the website needs to work, such as keeping you signed in.',
        'We use no advertising cookies and we do not follow you across other websites.',
        'Videos and payments come from other companies, which may use their own cookies when you use them.',
        'You can delete everything with the button below.',
      ]}
      sections={SECTIONS}
    >
      <Clear />
      <table className="w-full mb-10 text-sm text-left rounded-xl overflow-hidden" style={{ border: '1px solid #d7e3dc', color: '#1f2937' }}>
        <caption className="text-left font-semibold mb-3" style={{ color: '#007F3D', fontSize: '16px' }}>What this website saves on your device</caption>
        <thead className="hidden md:table-header-group" style={{ backgroundColor: '#007F3D', color: '#fff' }}><tr>{['Name', 'For whom', 'What it does', 'How long'].map(h => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{ITEMS.map(([name, who, what, time]) => (
          <tr key={name} className="block md:table-row py-3 md:py-0" style={{ borderTop: '1px solid #d7e3dc' }}>
            <td className={`${cell} font-semibold break-words md:max-w-[210px]`}>{name}</td>
            <td className={cell}><span className="md:hidden font-semibold">For: </span>{who}</td>
            <td className={cell}>{what}</td>
            <td className={cell}><span className="md:hidden font-semibold">How long: </span>{time}</td>
          </tr>
        ))}</tbody>
      </table>
    </LegalPage>
  );
}

/** Deletes everything this website keeps on the device. */
function Clear() {
  const [state, setState] = useState<'' | 'sure' | 'done' | 'failed'>('');
  const clear = () => {
    try {
      localStorage.clear(); sessionStorage.clear();
      const r = indexedDB.deleteDatabase('zambia_election_db');
      r.onsuccess = r.onblocked = () => setState('done'); r.onerror = () => setState('failed');
    } catch { setState('failed'); }
  };
  const btn = 'px-5 py-2.5 rounded-lg text-sm font-semibold';
  return (
    <div className="mb-10 rounded-2xl p-5 sm:p-6" style={{ backgroundColor: '#eef7f1', color: '#1f2937' }}>
      <h2 className="mb-1 font-semibold" style={{ fontSize: '16px' }}>Delete what is saved on this device</h2>
      <div role="status">
        {state === 'done' && <p className="text-sm">Everything this website saved on this device is deleted. If you were signed in, you are now signed out.</p>}
        {state === 'failed' && <p className="text-sm">Your browser did not allow it. Please delete the site data in the settings of your browser.</p>}
      </div>
      {state === '' && <><p className="text-sm mb-4">You will be signed out. Cookies from other companies must be deleted in your browser.</p><button type="button" className={btn} style={{ backgroundColor: '#007F3D', color: '#fff' }} onClick={() => setState('sure')}>Delete saved data</button></>}
      {state === 'sure' && <><p className="text-sm mb-4">Are you sure? Election staff: results that have not been sent yet will be lost.</p><div className="flex flex-wrap gap-3"><button type="button" className={btn} style={{ backgroundColor: '#dc2626', color: '#fff' }} onClick={clear}>Yes, delete</button><button type="button" className={btn} style={{ border: '1.5px solid #007F3D', color: '#007F3D' }} onClick={() => setState('')}>No, keep it</button></div></>}
    </div>
  );
}
