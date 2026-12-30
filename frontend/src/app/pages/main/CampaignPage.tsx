import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Truck, Tractor, Home, Gem, Building, ChevronDown, ChevronUp } from 'lucide-react';
import nationalAssemblyImg from '../../../assets/hero/national-assembly.webp';
import transportImg from '../../../assets/hero/transport-infrastructure.webp';
import housingImg from '../../../assets/hero/housing.webp';
import miningImg from '../../../assets/hero/mining.webp';
import agricultureImg from '../../../assets/hero/agriculture-mechanisation.webp';
import { ImageWithFallback } from '../../components/figma/ImageWithFallback';
import { EquipmentParade } from '../../components/EquipmentParade';

const ROADS_IMG    = transportImg;
const FARM_IMG     = agricultureImg;
const HOUSING_IMG  = housingImg;
const MINING_IMG   = miningImg;
const GOV_IMG      = nationalAssemblyImg;

const TABS = [
  { id: 'transport',    label: 'TRANSPORT',    icon: Truck    },
  { id: 'agriculture',  label: 'AGRICULTURE',  icon: Tractor  },
  { id: 'housing',      label: 'HOUSING',      icon: Home     },
  { id: 'mining',       label: 'MINING',       icon: Gem      },
  { id: 'governance',   label: 'GOVERNANCE',   icon: Building },
];

function SectionLabel({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="block w-8 h-0.5" style={{ backgroundColor: '#f97316' }} />
      <span className="text-xs tracking-widest uppercase" style={{ color: '#c2410c', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.2em', fontWeight: 600 }}>{text}</span>
    </div>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-5" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.8rem, 3.6vw, 2.9rem)', fontWeight: 700, color: '#1a1a1a', lineHeight: 1.1 }}>{children}</h2>;
}

function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.15rem', letterSpacing: '0.04em', color: '#1f2937' }}>{children}</h3>;
}

// On large screens the picture is as tall as the text beside it. On phones it keeps its own shape.
function IntroPicture({ src, alt, position = 'center' }: { src: string; alt: string; position?: string }) {
  return (
    <div className="relative aspect-[16/9] lg:aspect-auto lg:min-h-[420px] overflow-hidden rounded-2xl" style={{ boxShadow: '0 18px 40px rgba(0,127,61,0.18)' }}>
      <ImageWithFallback src={src} alt={alt} className="absolute inset-0 w-full h-full object-cover" style={{ objectPosition: position }} />
    </div>
  );
}

function BodyText({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`leading-relaxed ${className}`} style={{ color: '#4b5563', fontSize: '16px', lineHeight: 1.8 }}>{children}</p>;
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 my-4">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="w-2 h-2 rounded-full mt-2 shrink-0" style={{ backgroundColor: '#007F3D' }} />
          <span style={{ color: '#374151', fontSize: '15px', lineHeight: 1.75 }}>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Blockquote({ children }: { children: React.ReactNode }) {
  return (
    <blockquote className="my-6 pl-5 italic" style={{ borderLeft: '3px solid #f97316', color: '#475569', fontSize: '15px', lineHeight: 1.8 }}>
      {children}
    </blockquote>
  );
}

function ImpactBox({ text }: { text: string }) {
  return (
    <div className="mt-6 p-5" style={{ backgroundColor: '#fef3c7', border: '2px solid #f59e0b', borderRadius: '8px' }}>
      <p style={{ color: '#92400e', fontSize: '14px', lineHeight: 1.8 }}><strong style={{ color: '#78350f' }}>What This Means for You:</strong> {text}</p>
    </div>
  );
}

function Accordion({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ backgroundColor: '#ffffff', border: '2px solid #e5e7eb', marginBottom: '12px', borderRadius: '8px', overflow: 'hidden' }}>
      <button
        className="w-full flex items-center justify-between p-5 text-left"
        onClick={() => setOpen(o => !o)}
        style={{ backgroundColor: open ? '#f0fdf4' : '#ffffff' }}
      >
        <span style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1rem', letterSpacing: '0.04em', color: '#111827' }}>{title}</span>
        {open ? <ChevronUp className="w-4 h-4 shrink-0" style={{ color: '#007F3D' }} /> : <ChevronDown className="w-4 h-4 shrink-0" style={{ color: '#007F3D' }} />}
      </button>
      {open && <div className="px-5 pb-5" style={{ backgroundColor: '#f9fafb' }}>{children}</div>}
    </div>
  );
}

/* ── Tab panels ────────────────────────────────────────────────────────────── */

function TransportPanel() {
  return (
    <div>
      <div className="grid lg:grid-cols-[44fr_56fr] gap-8 lg:gap-12 items-stretch mb-16">
        <div className="lg:self-center">
          <SectionLabel text="ZAMBIA FIRST" />
          <H2>Transport Infrastructure</H2>
          <p className="text-xs mb-5 px-3 py-2 inline-block" style={{ backgroundColor: 'rgba(220,38,38,0.12)', color: '#b91c1c', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.06em' }}>
            ELECTION DATE: 14 AUGUST 2031
          </p>
          <BodyText className="mb-4">
            On 14 August 2031, Zambians will elect a President, Members of the National Assembly, mayors, council chairs and councillors. It is your chance to choose real, lasting change.
          </BodyText>
          <BodyText className="mb-4">
            Build One Zambia puts Zambia first. Our plans are practical and centred on people. We are firmly against the old system of endless contracts, where foreign firms take the profits, our citizens receive little and corruption drains our national resources.
          </BodyText>
          <BodyText>
            Previous governments let foreign companies take over our key infrastructure projects. These firms often did very little work and shared the money with corrupt officials. Zambian workers were paid low wages or nothing at all, and our communities were left with no new skills and no lasting benefits.
          </BodyText>
        </div>
        <IntroPicture position="0% 50%" src={ROADS_IMG} alt="Modern transport network with roads, rail, an airport and a bus terminal" />
      </div>

      <div className="mb-12 p-8" style={{ backgroundColor: '#f0fdf4', border: '2px solid #16a34a', borderRadius: '8px' }}>
        <H3>Our People-Powered Infrastructure Strategy</H3>
        <BodyText className="mb-4">We will do things differently. Zambians will be the ones building their own country:</BodyText>
        <BulletList items={[
          'The government will buy modern machinery, equipment and materials directly, with no tenders to middlemen or foreign firms.',
          'Local people, including your family and your neighbours, will operate the machines, drive the bulldozers, lay the tracks and build the runways in every province and district.',
          'Zambian workers will do all the manual and skilled labour, which means thousands of decent, well-paid jobs across the country.',
          'We will bring in only specialised foreign engineers, and we will hire them as individuals, never through companies. They will work beside our own qualified engineers, with a clear duty to pass on their skills.',
          'Most of the cement, stone, steel and asphalt will be produced here at home. That supports Zambian industries and keeps the money in our economy.',
        ]} />
      </div>

      <div className="space-y-2">
        <Accordion title="Roads: Our Roads Revolution">
          <BodyText className="mb-4">Imagine a smooth, all-weather road from your village to the nearest market, and from your district to the provincial capital. No more potholes breaking your vehicle. No more families cut off in the rainy season.</BodyText>
          <H3>Core Commitments (2026 to 2031)</H3>
          <BulletList items={[
            'Turn the main national routes into dual carriageways, including Lusaka to Ndola, Lusaka to Livingstone and the Great North Road to Nakonde, using equipment and labour run by Zambians.',
            'Provincial priorities: the Mutanda to Kaoma road in Western Province, feeder roads to the Lobito Corridor, farm-to-market roads in Central Province, haul roads for the Copperbelt mines, and trade routes from Eastern Province to Malawi and Mozambique.',
            'In the districts: all-weather paved or durable gravel roads in every underserved district, especially in rural Luapula, Muchinga, Northern and North-Western Provinces.',
            'In the towns: ring roads and projects to ease traffic in Lusaka, Ndola, Kitwe, Livingstone, Chipata, Solwezi, Mongu, Kasama and Mansa.',
            'Our own quarries and asphalt plants, to bring down costs and create jobs.',
          ]} />
          <ImpactBox text="Shorter trips, cheaper transport, thousands of construction jobs at fair wages, fewer breakdowns and safer journeys every day." />
        </Accordion>

        <Accordion title="Rail: Reviving Our Railways">
          <BodyText className="mb-4">Rail is the cheapest and cleanest way to move heavy loads, yet our network has been neglected for decades. We will bring it back to life, with Zambian workers operating the machines, laying the rails and running the trains.</BodyText>
          <H3>Core Commitments</H3>
          <BulletList items={[
            'Repair the Zambia Railways Limited (ZRL) lines under government leadership, with new tracks, modern signals, locomotives and wagons, built and maintained by Zambian teams.',
            'Bring TAZARA back faster by hiring individual specialists and not foreign contractors, so that we can move more exports to Dar es Salaam.',
            'Build new lines: Chingola to Angola (Lobito Corridor), links in Northern Province, and commuter trains for people who work between Lusaka and the Copperbelt.',
            'Add freight lines to mining areas in the Copperbelt and North-Western Provinces, and loading points for farm produce in Central and Eastern Provinces.',
            'Get rails, sleepers, ballast and fuel depot upgrades from local suppliers.',
          ]} />
          <ImpactBox text="Cheaper exports of copper, cobalt, maize and fertiliser, fewer truck accidents, reliable and cleaner transport, and thousands of jobs building, running and maintaining the railway." />
        </Accordion>

        <Accordion title="Cargo Airports: Zambia's Cargo Powerhouse">
          <BodyText className="mb-4">Zambia has no coastline, so fast air cargo matters. It is how fresh produce, flowers, fish and valuable minerals reach buyers around the world. We will expand our cargo facilities, with Zambian workers leading the construction.</BodyText>
          <H3>Core Commitments</H3>
          <BulletList items={[
            'A much larger cargo terminal at Kenneth Kaunda International Airport (Lusaka), with cold storage, warehouses and freighter parking, built by local teams.',
            'Upgrades at Simon Mwansa Kapwepwe International Airport (Ndola) to serve mining and industrial exports from the Copperbelt.',
            'Improvements at Mfuwe for farming and tourism in Eastern Province, Livingstone in Southern Province, Solwezi for North-Western mining, and key sites in other provinces.',
            'Airport City projects in Lusaka and Ndola, with logistics parks and food-processing zones that create local jobs.',
            'Local materials and Zambian labour for every runway, taxiway and terminal building.',
          ]} />
          <ImpactBox text="Farmers in rural districts can sell fresh produce before it spoils. Mineral exporters reach their markets faster. New logistics and processing jobs open up, and Zambia becomes the main cargo hub in the region." />
        </Accordion>

        <Accordion title="Passenger Airports: Wings for All Zambians">
          <BodyText className="mb-4">Better airports make it easier to do business, visit family, welcome tourists and attract investment. They also put an end to long, costly road trips just to see loved ones or follow an opportunity.</BodyText>
          <H3>Core Commitments</H3>
          <BulletList items={[
            'Fully modernise Kenneth Kaunda International Airport (Lusaka), with bigger terminals, better facilities and more routes, all built by Zambian workers.',
            'Upgrade Harry Mwanga Nkumbula International Airport (Livingstone) for the growing number of visitors to Victoria Falls.',
            'Build or refurbish provincial airports at Choma, Kasaba Bay and Nakonde, with major improvements at Mansa, Mfuwe, Solwezi, Mongu and others.',
            'Better routes within Zambia and to Johannesburg, Dar es Salaam and Nairobi.',
            'Zambian-led construction with local materials throughout.',
          ]} />
          <ImpactBox text="Affordable flights to visit family, busy tourism in our national parks, easier access for investors, and growth that reaches even the most remote provinces." />
        </Accordion>
      </div>

      <Blockquote>
        Your vote on 14 August 2031 can make this happen. Choose progress. Choose ownership. Choose Zambia First. Together we will build the Zambia we deserve.
      </Blockquote>
    </div>
  );
}

function AgriculturePanel() {
  return (
    <div>
      <div className="grid lg:grid-cols-[44fr_56fr] gap-8 lg:gap-12 items-stretch mb-12">
        <div className="lg:self-center">
          <SectionLabel text="ZAMBIAN FARMERS FIRST" />
          <H2>Agricultural Mechanisation</H2>
          <BodyText className="mb-4">
            Our fertile soil is one of the best things Zambia has. We will put modern farming tools directly into the hands of Zambian farmers. We will do it through cooperatives that are open and accountable, with no middlemen and no corruption.
          </BodyText>
        </div>
        <IntroPicture position="20% 50%" src={FARM_IMG} alt="Modern farm with tractors, a planter, a combine harvester, irrigation and a spraying drone" />
      </div>

      {[
        {
          num: '1',
          title: 'Tractors: Power and Prosperity for Zambian Farmers',
          body: 'Imagine finishing weeks of hard land preparation in just a few days. We will set up farmer cooperatives of 20 members each, and each cooperative will receive high-quality tractors from reputable manufacturers in China and the United States. The financing will be open and accountable, with no middlemen. The cooperatives will work with U.S. Chambers of Commerce, including AmCham Zambia, for help with sourcing, maintenance and exports to American markets.',
          benefits: [
            'Plough more land in less time, make the most of each rainy season and grow a wider range of crops.',
            'Cut down on heavy manual work, so that young people and women have time to add value to their produce and care for their families.',
            'Grow far more than your family needs, and turn the surplus into real income and food security.',
            'Stand on your own feet: your cooperative owns its equipment and keeps its own profits.',
          ],
        },
        {
          num: '2',
          title: 'Harrows: Building the Foundation Your Crops Deserve',
          body: 'Every good harvest starts with healthy soil. We will supply harrows from trusted manufacturers in China and the United States to cooperatives of 20 citizens, and we will be open about the financing and who receives them.',
          benefits: [
            'Create fine, uniform seedbeds that maximise germination and plant health.',
            'Mix in fertiliser and crop residue properly, so that your soil stays rich.',
            'Deal with weeds early, and save yourself time and hard labour.',
            'Look after your soil now, and it will keep feeding your household income for years.',
          ],
        },
        {
          num: '3',
          title: "Disc Implements: Cutting Through Barriers to Bigger Yields",
          body: "Zambia has many kinds of soil, and some of it is tough. We will give cooperatives strong disc ploughs and disc harrows from manufacturers in China and the United States. We will buy them openly, with advice from the U.S. Chamber of Commerce.",
          benefits: [
            'Work heavy clay, weedy or compacted soil with far less effort.',
            'Use conservation tillage to keep your soil healthy and stop it washing away.',
            'Get your fields ready sooner, with fewer delays and less loss after harvest.',
            'Make difficult land productive and profitable.',
          ],
        },
        {
          num: '4',
          title: 'Precision Planters: Planting Smarter, Harvesting More',
          body: 'No more uneven rows or wasted seed. We will supply precision planters from China and the United States to cooperatives of 20 members, with accountable financing. U.S. Chamber partnerships will help with training, finding markets and exporting your surplus.',
          benefits: [
            'Plant every seed at the right spacing and depth, so that crops grow well and are easy to manage.',
            'Waste much less seed and see more of it germinate.',
            'Plant quickly when the rains come. Good timing means bigger harvests and better prices.',
            'Add cash crops for a higher and steadier household income.',
          ],
        },
        {
          num: '5',
          title: 'Irrigation Equipment: Farming Every Season, Thriving Every Year',
          body: 'We cannot control the rain, but we can prepare for it. We will supply subsidised irrigation equipment from China and the United States, including pumps, drip systems and sprinklers, to cooperatives of 20 members. Delivery will be open and the U.S. Chamber will give technical support. In dry areas, solar-powered systems that need little maintenance come first.',
          benefits: [
            'Grow crops in the dry season too, and double or triple your yearly income.',
            'Make good money from vegetables, fruit and speciality crops.',
            'Be less at the mercy of the weather, and keep your family well fed all year.',
            'Earn a steady income all year round and depend on no one.',
          ],
        },
      ].map(item => (
        <div key={item.num} className="mb-6 p-7" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
          <div className="flex items-start gap-5">
            <div className="w-10 h-10 flex items-center justify-center shrink-0 font-bold" style={{ backgroundColor: '#dc2626', fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', color: '#fff' }}>
              {item.num}
            </div>
            <div className="flex-1">
              <H3>{item.title}</H3>
              <BodyText className="mb-4">{item.body}</BodyText>
              <p className="text-xs mb-2 font-semibold tracking-wider" style={{ color: '#dc2626', fontFamily: 'Oswald, sans-serif' }}>WHAT THIS MEANS FOR YOU</p>
              <BulletList items={item.benefits} />
            </div>
          </div>
        </div>
      ))}

      <Blockquote>Water is life. With Build One Zambia, every Zambian farmer can do well.</Blockquote>
    </div>
  );
}

function HousingPanel() {
  return (
    <div>
      <div className="grid lg:grid-cols-[44fr_56fr] gap-8 lg:gap-12 items-stretch mb-12">
        <div className="lg:self-center">
          <SectionLabel text="HOMES FOR ZAMBIANS" />
          <H2>Housing Revolution</H2>
          <BodyText className="mb-4">
            A home for every Zambian family is our promise for 2031 and beyond. For too long, families have faced diseases that could be prevented, lived in unsafe and unplanned settlements and paid rent they could not afford. A privileged few have grown rich from corrupt contracts, while many people still have no home or no security.
          </BodyText>
          <p style={{ color: '#dc2626', fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', letterSpacing: '0.04em' }}>That ends now.</p>
          <BodyText className="mt-4">
            Under a Build One Zambia government, we will take direct responsibility for rebuilding our country. There will be no more costly, corrupt contracts. We will own modern construction machines and put them to work in every municipality. Zambian workers, young people and communities will use them to build safe, modern homes for themselves and their neighbours.
          </BodyText>
        </div>
        <IntroPicture position="42% 50%" src={HOUSING_IMG} alt="Modern apartment buildings with balconies, trees and paved streets" />
      </div>

      <div className="mb-8 p-7" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
        <H3>Redeveloping Unplanned Settlements with Dignity</H3>
        <BodyText className="mb-4">We will rebuild unplanned settlements and informal compounds across Zambia, and we will not push residents out to do it. Small, unsafe structures will make way for tall, modern buildings with proper sanitation, clean water, reliable electricity and dignity for every family.</BodyText>
        <BulletList items={[
          'People who hold title in these areas will come first. They can choose the floor they want in the new building, including the ground floor.',
          'The remaining units will go to Zambians who cannot afford secure housing today.',
          'The government will provide free labour, so that no family is left behind.',
          'Only Zambians will own these homes. Foreign nationals may rent, but ownership belongs to our people.',
        ]} />
        <Blockquote>No Zambian should have to rent for life. Owning a home is a right, not a privilege.</Blockquote>
      </div>

      <div className="mb-8 p-7" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
        <H3>Going Further: Infrastructure for Dignity</H3>
        <BulletList items={[
          'Build tourism hotels that Zambian entrepreneurs own and run, to create jobs and strengthen our economy.',
          'Build new dams and improve water systems, so that every home has clean running water day and night.',
          'Put in modern sewage systems across our cities and towns, and end cholera outbreaks for good.',
          'Give every district its own power generation, so that electricity is reliable and affordable for everyone.',
        ]} />
        <BodyText className="mt-4">Zambians will lead every stage of construction. This is our work and our pride. Foreign engineers and architects will be here only to support and train our teams, never to replace them.</BodyText>
      </div>

      <h3 className="mb-6 text-[#111111]" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.3rem', letterSpacing: '0.06em' }}>The Machinery That Will Build the New Zambia</h3>
      <div className="grid md:grid-cols-2 gap-4 mb-8">
        {[
          { title: 'Tower Cranes: Lifting Zambia to New Heights', desc: 'We will place them in every major municipality. They will help us replace low, unsafe structures in unplanned settlements with strong buildings of several storeys. Current residents will choose their floors first, and thousands more families will be able to own a home.' },
          { title: 'Concrete Pumps: Delivering Strength to Every Floor', desc: 'Boom, line and trailer pumps carry fresh concrete straight to the upper floors, walls and slabs. The pour never has to stop, so the concrete sets evenly and strongly.' },
          { title: 'Passenger Hoists: Safe, Fast Access for Zambian Builders', desc: 'These fast, enclosed lifts carry workers, tools and materials safely to the upper floors. They protect our workers, save their energy and let communities put up tall buildings with confidence.' },
          { title: 'Concrete Batching Plants: Quality Concrete, Made in Zambia', desc: 'With plants across the country, we will depend less on distant suppliers and pay less for transport. Every high-rise and public building will get good concrete, and building will go faster.' },
          { title: "Stone Crushers: Turning Zambia's Resources into Homes", desc: 'Stone crushers turn raw rock and recycled materials into the sand, gravel and crushed stone we need for concrete, foundations and roads. With crushers close to the work, we import less and create jobs in the community.' },
        ].map(m => (
          <div key={m.title} className="p-6" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <h4 className="mb-2 text-[#111111]" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '0.95rem', letterSpacing: '0.04em' }}>{m.title}</h4>
            <p style={{ color: '#4b5563', fontSize: '14px', lineHeight: 1.75 }}>{m.desc}</p>
          </div>
        ))}
      </div>

      <Blockquote>
        The old system made foreigners and a handful of corrupt officials rich. Ours will build up Zambian families, Zambian communities and Zambia's future. This is the Zambia we are building together.
      </Blockquote>
    </div>
  );
}

function MiningPanel() {
  return (
    <div>
      <div className="grid lg:grid-cols-[44fr_56fr] gap-8 lg:gap-12 items-stretch mb-12">
        <div className="lg:self-center">
          <SectionLabel text="ZAMBIA'S WEALTH FOR ZAMBIANS" />
          <H2>Mining Strategy</H2>
          <BodyText className="mb-4">
            Zambia has some of the richest mineral deposits on earth. For too long, our people have watched that wealth leave the country while foreign companies and a handful of corrupt officials kept the profits. That ends with Build One Zambia.
          </BodyText>
          <p style={{ color: '#dc2626', fontFamily: 'Oswald, sans-serif', fontSize: '1.1rem', letterSpacing: '0.04em' }}>
            Our aim is simple: Zambians will develop Zambia's minerals for Zambians.
          </p>
        </div>
        <IntroPicture position="70% 50%" src={MINING_IMG} alt="Copper mine and processing plant with stacked copper sheets, workers and a loaded haul truck" />
      </div>

      <div className="mb-8 p-7" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
        <H3>Our Plan</H3>
        <BulletList items={[
          'All new mines will be 100% Zambian-owned.',
          'Foreign-owned mines that already exist will keep their current owners, but they will no longer be allowed to export raw minerals. They must sell all their ore to Zambian-owned processing companies, which will turn it into finished products for the world market.',
          'These Zambian companies will work with reputable investors from China and the United States. They will bring in capital and technology without giving up ownership of our resources.',
          'The government will supply heavy machinery and build modern infrastructure in every municipality with minerals, so that local entrepreneurs can open factories across the country.',
          'Zambian men and women will do all the manual work and operate all the machines. The only foreigners on site will be individual engineers on personal contracts, never foreign companies.',
          'Almost all the materials for factories and infrastructure will be found and made locally.',
        ]} />
        <BodyText className="mt-4">
          This is more than a campaign slogan. It is a full change of system that will multiply government income, create hundreds of thousands of well-paid jobs, put factories in every province and give ordinary families their fair share.
        </BodyText>
      </div>

      {[
        {
          title: "Copper: Zambia's Economic Backbone",
          body: "Copper brings in more than 70% of Zambia's export earnings. We are already Africa's second-largest producer and among the top ten in the world. In 2025, Zambia produced a record 890,346 metric tonnes, an increase of 8%, and Konkola Copper Mines alone quadrupled its output to over 80,000 tonnes. Yet under the old system, most of this wealth left our shores as raw cathodes and concentrates. We will change that. New copper projects will be fully Zambian-owned from the start. The big existing mines, Lumwana, Konkola, Mopani and Kansanshi, will stay with their current owners, but they must sell all their output to Zambian processing companies. Those companies will make finished copper products such as wires, cables, busbars and parts for electric vehicles, renewable energy and artificial intelligence.",
        },
        {
          title: 'Battery and Critical Minerals: Powering the Global Green Revolution from Zambia',
          body: "The world is moving fast towards electric vehicles, renewable energy and new technology. It needs cobalt, nickel, lithium, graphite and rare earth elements, and Zambia is well placed to supply them. Cobalt production has risen sharply. Zambia already has six active operations, and Africa's first major cobalt sulphate refinery is now coming online. High-grade lithium in the Choma Belt and flake graphite in Eastern Province are ready to be developed. All new projects in these minerals will be 100% Zambian-owned.",
        },
        {
          title: 'Gold, Manganese and Gemstones: Spreading Wealth to Every Community',
          body: "Our gold, manganese and world-class gemstones could change life in rural areas and give Zambia more to export. We are the world's largest emerald producer, led by the famous Kagem mine. Manganese output in Luapula Province has more than doubled in the past ten years. Our plan ends exploitation. New mines and processing plants will be Zambian-owned. Partners from China and America will bring the technology for polishing stones and making jewellery, but the ownership will stay here.",
        },
      ].map(s => (
        <div key={s.title} className="mb-6 p-7" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
          <H3>{s.title}</H3>
          <BodyText>{s.body}</BodyText>
        </div>
      ))}

      <Blockquote>
        From the villages of Luapula to the hills of Southern Province, our gemstones, gold and manganese will finally lift families, pay for schools and build clinics, because the wealth will belong to the people who own the land.
      </Blockquote>
    </div>
  );
}

function GovernancePanel() {
  return (
    <div>
      <div className="grid lg:grid-cols-[44fr_56fr] gap-8 lg:gap-12 items-stretch mb-12">
        <div className="lg:self-center">
          <SectionLabel text="PEOPLE-CENTRED POWER" />
          <H2>Our Vision for Governance</H2>
          <BodyText className="mb-4">
            We want to bring government closer to the people. We will set up three levels, national, provincial and local. Each will have its own clear job, so that it works well and people know who is responsible.
          </BodyText>
        </div>
        <IntroPicture src={GOV_IMG} alt="National Assembly of Zambia, Lusaka" />
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-10">
        {[
          { sphere: 'National Government', desc: 'The centre for national laws, defence, foreign relations and economic planning. It holds all the provinces together under one flag.' },
          { sphere: 'Provincial Parliaments', desc: "New bodies in each of Zambia's ten provinces will look after regional development, including infrastructure, education, health and agriculture. The paramount chief will appoint the provincial leader, in keeping with our traditional structures." },
          { sphere: 'Local Council Chambers', desc: 'These councils will be made stronger. They will look after the services you use every day: water, sanitation, community facilities and local business.' },
        ].map(s => (
          <div key={s.sphere} className="p-7" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', borderTop: '3px solid #dc2626' }}>
            <h3 className="mb-3 text-[#111111]" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1rem', letterSpacing: '0.06em' }}>{s.sphere}</h3>
            <p style={{ color: '#4b5563', fontSize: '14px', lineHeight: 1.8 }}>{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="p-7 mb-8" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
        <H3>Strategic Development in Every Province</H3>
        <BulletList items={[
          'Power plants to end load-shedding and help the economy grow.',
          'Fertiliser plants, so that farms produce more and we import less.',
          'Cement plants for affordable, sustainable building materials.',
          'Stone crushing plants to support construction, mining and infrastructure.',
        ]} />
        <BodyText className="mt-4">
          When paramount chiefs appoint provincial leaders, modern government works hand in hand with our culture. That lowers the risk of corruption and builds trust. Decisions will no longer be stuck in Lusaka. With provincial parliaments your voice will be stronger, and you will see the results in your own area: reliable power, a growing economy and good services.
        </BodyText>
      </div>

      {/* Housing & Community Infrastructure Projects */}
      <h3 className="mb-6 text-[#111111]" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '1.3rem', letterSpacing: '0.06em' }}>Projects We Commit to Delivering</h3>
      <div className="grid md:grid-cols-2 gap-4">
        {[
          { title: 'Modern Schools in Every Ward', desc: 'We will build and fully equip modern primary and secondary schools in every ward, with laboratories, libraries, computer rooms, clean water, sanitation and solar power.' },
          { title: 'University of Zambia Campuses in All Ten Provinces', desc: "Good higher education has been kept in Lusaka for too long. We will open a full UNZA campus in each of Zambia's ten provinces, with courses that suit the strengths of the region." },
          { title: 'Technical and Vocational Colleges in Every District', desc: 'We will build and fully equip modern technical and vocational colleges in every district, and train young Zambians in engineering, mechanics, construction, ICT, agriculture and renewable energy.' },
          { title: 'District and Provincial Hospitals', desc: 'We will build modern district hospitals where they are needed most, and upgrade provincial referral hospitals with modern operating theatres, laboratories, maternity wings and specialist clinics.' },
          { title: 'International-Standard Stadiums', desc: 'Modern stadiums and sports complexes in every province, good enough for national league matches, international tournaments, concerts and community events. This is where the next Chipolopolo champions will grow.' },
          { title: 'Recreation Parks, Libraries & Cultural Museums', desc: 'Public parks in every town, well-stocked libraries in every constituency, and museums that honour all 73 of Zambia\'s tribes. We can protect our heritage and still move forward.' },
        ].map(p => (
          <div key={p.title} className="p-6" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <h4 className="mb-2 text-[#111111]" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '0.95rem', letterSpacing: '0.04em' }}>{p.title}</h4>
            <p style={{ color: '#4b5563', fontSize: '14px', lineHeight: 1.75 }}>{p.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Main component ────────────────────────────────────────────────────────── */

export function CampaignPage() {
  const [activeTab, setActiveTab] = useState('transport');

  const panels: Record<string, React.ReactNode> = {
    transport:   <TransportPanel />,
    agriculture: <AgriculturePanel />,
    housing:     <HousingPanel />,
    mining:      <MiningPanel />,
    governance:  <GovernancePanel />,
  };

  return (
    <div style={{ backgroundColor: '#f8fafc', fontFamily: 'Open Sans, sans-serif', color: '#1f2937' }}>

      {/* Hero: heading on top of the full-width slideshow */}
      <EquipmentParade>
        <p className="mb-2 text-[12px] sm:text-[13px]" style={{ color: '#fef3c7', fontFamily: 'Oswald, sans-serif', letterSpacing: '0.14em', fontWeight: 600 }}>2031 GENERAL ELECTION · 14 AUGUST 2031</p>
        <h1 className="mb-3" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(1.75rem, 3.4vw, 2.6rem)', lineHeight: 1.1, letterSpacing: '0.02em', color: '#ffffff' }}>
          OUR <span style={{ color: 'var(--boz-gold)' }}>CAMPAIGN</span> PLATFORM
        </h1>
        <p style={{ color: '#ffffff', fontSize: '15px', lineHeight: 1.6, textWrap: 'pretty' }}>
          Build One Zambia puts Zambia first. Our plans are practical and centred on people. We are firmly against the old system of endless contracts and corruption that drains our national resources.
        </p>
      </EquipmentParade>

      {/* Tab bar */}
      <div className="sticky top-20 z-20 py-4 px-4" style={{ backgroundColor: 'rgba(248,250,252,0.94)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #e5e7eb', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
        <div className="max-w-4xl mx-auto flex flex-wrap justify-center gap-2">
          {TABS.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className="flex items-center gap-2 px-5 py-2.5 transition-all"
                style={{
                  fontFamily: 'Oswald, sans-serif', fontSize: '13px', letterSpacing: '0.1em',
                  backgroundColor: activeTab === t.id ? '#007F3D' : '#f9fafb',
                  color: activeTab === t.id ? '#fff' : '#6b7280',
                  border: `2px solid ${activeTab === t.id ? '#007F3D' : '#e5e7eb'}`,
                  borderRadius: '6px'
                }}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel content */}
      <section className="py-16 px-4">
        <div className="max-w-7xl mx-auto lg:px-8">
          {panels[activeTab]}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4" style={{ background: 'linear-gradient(135deg, #c2570c 0%, #C2570C 100%)' }}>
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="mb-4 text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: 'clamp(2rem, 4vw, 3rem)', letterSpacing: '0.03em' }}>
            We will build Zambia with Zambian hands, Zambian minds and Zambian resources.
          </h2>
          <p className="mb-8" style={{ fontSize: '15px', color: '#ffffff' }}>Vote Build One Zambia on 14 August 2031</p>
          <div className="flex flex-wrap gap-4 justify-center">
            <Link to="/register/member" className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold bg-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', color: '#b45309', borderRadius: '6px' }}>
              JOIN THE MOVEMENT <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/results" className="boz-cta inline-flex items-center gap-2 px-8 py-4 font-bold text-white" style={{ fontFamily: 'Oswald, sans-serif', fontSize: '14px', letterSpacing: '0.1em', border: '2px solid #ffffff', borderRadius: '6px' }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'rgba(255,255,255,0.15)'}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.backgroundColor = 'transparent'}
            >
              VIEW RESULTS PORTAL
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
export { CampaignPage as default };
