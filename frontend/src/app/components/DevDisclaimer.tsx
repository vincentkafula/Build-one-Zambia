import { useState, useEffect } from 'react';
import { X, TriangleAlert, ChevronDown, ChevronUp } from 'lucide-react';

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
      <div style={{ backgroundColor: '#ffffff', borderTop: '3px solid #f59e0b' }}>

        {/* Collapsed bar — always visible */}
        <div className="flex items-center gap-3 px-5 py-3">
          <TriangleAlert className="w-4 h-4 shrink-0" style={{ color: '#f59e0b' }} />
          <p style={{ fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em', color: '#92400e' }}>
            DISCLAIMER: Build One Zambia Political Party
          </p>
          <p className="hidden md:block text-xs ml-2" style={{ color: '#475569' }}>We save only what this website needs to work. <a href="/cookies" className="underline font-semibold" style={{ color: '#007F3D' }}>Cookie Policy</a></p>
          <button
            onClick={() => setExpanded(v => !v)}
            className="ml-2 flex items-center gap-1 text-xs px-2 py-1 rounded transition-colors hover:bg-white/10"
            style={{ color: '#475569' }}
          >
            {expanded ? <><ChevronDown className="w-3 h-3" /> Hide</> : <><ChevronUp className="w-3 h-3" /> Read Full Disclaimer</>}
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
                Build One Zambia Political Party: Official Website Disclosure
              </p>
              <div style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', paddingBottom: '4px' }} />

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#92400e' }}>1. PARTY STATUS</p>
                <p>
                  Build One Zambia is a political party currently undergoing formal registration in accordance with the laws of the Republic of Zambia. As such, all activities, publications, and representations on this website are made in that capacity. The founders of Build One Zambia acknowledge that a political party is distinct in nature and purpose from a private commercial entity. It is a constitutional vehicle through which the development and governance of a nation may be pursued on behalf of its citizens.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#92400e' }}>2. OUR MEMBERS</p>
                <p>
                  All people presented on this website as leaders, candidates or representatives of Build One Zambia are members of the party.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#92400e' }}>3. PEOPLE WHO ARE NOT OUR MEMBERS</p>
                <p>
                  Candidates and leaders of other parties appear on this website only in election results and news. They are not members of Build One Zambia, and showing them does not mean that they support the party. The statement about membership does not cover people in crowd or background pictures.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#92400e' }}>4. DONATIONS AND FINANCIAL SUPPORT</p>
                <p>
                  Any person choosing to donate to or financially support Build One Zambia does so on the basis of the party's cause, values, and vision for Zambia, and not on the basis of any individual featured on this website.
                </p>
              </section>

              <section>
                <p className="mb-1" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '12px', letterSpacing: '0.08em', color: '#92400e' }}>5. USER ACKNOWLEDGEMENT</p>
                <p>
                  By accessing and using this website, all users acknowledge that they have read, understood, and accepted the terms of this disclaimer in full. This notice governs the interpretation of all individual profiles, images, and references appearing anywhere on this website.
                </p>
              </section>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={dismiss}
                  className="px-5 py-2 rounded-lg text-xs font-bold transition-colors"
                  style={{ backgroundColor: '#f59e0b', color: '#0d1117', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.08em' }}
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
