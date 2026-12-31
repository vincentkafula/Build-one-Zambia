import { useState, useEffect } from 'react';
import { X, BadgeCheck, ChevronDown, ChevronUp } from 'lucide-react';

const STORAGE_KEY = 'dev_disclaimer_dismissed';

export function DevDisclaimer() {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem(STORAGE_KEY)) {
      setVisible(true);
    }
  }, []);

  const dismiss = () => {
    sessionStorage.setItem(STORAGE_KEY, '1');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <>
    {/* Room under the page, so the bar never covers the links at the very bottom. */}
    <div aria-hidden style={{ height: '52px', backgroundColor: '#007F3D' }} />
    <div className="boz-sheet-up fixed bottom-0 left-0 right-0 z-50" style={{ boxShadow: '0 -4px 24px rgba(0,0,0,0.25)' }}>
      <div style={{ backgroundColor: '#ffffff', borderTop: '3px solid #007F3D' }}>

        {/* Collapsed bar — always visible */}
        <div className="flex items-center gap-3 px-5 py-3">
          <BadgeCheck className="w-4 h-4 shrink-0" style={{ color: '#007F3D' }} />
          <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.06em', color: '#005c2c' }}>
            OFFICIAL WEBSITE OF A REGISTERED POLITICAL PARTY
          </p>
          <p className="hidden md:block text-xs ml-2" style={{ color: '#475569' }}>We save only what this website needs to work. <a href="/cookies" className="underline font-semibold" style={{ color: '#007F3D' }}>Cookie Policy</a></p>
          <button
            onClick={() => setExpanded(v => !v)}
            className="ml-2 flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors hover:bg-white/10"
            style={{ color: '#475569' }}
          >
            {expanded ? <><ChevronDown className="w-3 h-3" /> Hide</> : <><ChevronUp className="w-3 h-3" /> Read our disclaimer</>}
          </button>
          <button
            onClick={dismiss}
            aria-label="Dismiss disclaimer"
            className="ml-auto shrink-0 p-1 rounded transition-colors hover:bg-white/10"
            style={{ color: '#475569' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Expanded full disclaimer */}
        {expanded && (
          <div
            className="boz-in px-5 pb-5 overflow-y-auto"
            style={{ maxHeight: '55vh', borderTop: '1px solid rgba(255,255,255,0.07)' }}
          >
            <div className="max-w-4xl mx-auto pt-4 space-y-4" style={{ fontSize: '12px', color: '#334155', lineHeight: 1.8 }}>

              <p style={{ color: '#475569', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '12px', fontSize: '11px', letterSpacing: '0.06em' }}>
                Build One Zambia: official website disclaimer
              </p>
              <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '4px' }} />

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#005c2c' }}>1. PARTY STATUS</p>
                <p>
                  Build One Zambia is a registered political party in the Republic of Zambia. This is its official website, and everything published here is published by the party in that capacity. A political party is not a private business. It exists so that citizens can work together, within the Constitution, for the development and good government of their country.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#005c2c' }}>2. OUR MEMBERS</p>
                <p>
                  All people presented on this website as leaders, candidates or representatives of Build One Zambia are members of the party.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#005c2c' }}>3. PEOPLE WHO ARE NOT OUR MEMBERS</p>
                <p>
                  Candidates and leaders of other parties appear on this website only in election results and news. They are not members of Build One Zambia, and showing them does not mean that they support the party. The statement about membership does not cover people in crowd or background pictures.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#005c2c' }}>4. DONATIONS AND FINANCIAL SUPPORT</p>
                <p>
                  Donations are voluntary gifts to the party, made in support of its values and its plans for Zambia. They do not buy influence, a position or a contract, and they are not gifts to any person shown on this website.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#005c2c' }}>5. USER ACKNOWLEDGEMENT</p>
                <p>
                  By using this website you accept this disclaimer, together with our Terms of Use and Privacy Policy. It applies to every profile, picture and reference on the website.
                </p>
              </section>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={dismiss}
                  className="px-5 py-2 rounded-lg text-xs font-bold transition-colors"
                  style={{ backgroundColor: '#007F3D', color: '#ffffff', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}
                >
                  I UNDERSTAND, CLOSE
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
    </>
  );
}
