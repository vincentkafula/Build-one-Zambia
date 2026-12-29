// Photos of presidential candidates from elections before 2026.
// Uploaded results spell the same person in different ways ("Dean N. Mung'omba",
// "Micheal C Sata"), so each photo has a pattern. Always include the first name:
// Akashambatwa (1996) and Inonge (2001) Mbikusita-Lewanika are different people.
import deanMungomba from '../../assets/photos/past/dean-mungomba.png';
import akashambatwaMbikusitaLewanika from '../../assets/photos/past/akashambatwa-mbikusita-lewanika.png';
import frederickChiluba from '../../assets/photos/past/frederick-chiluba.png';
import andersonMazoka from '../../assets/photos/past/anderson-mazoka.png';
import edithNawakwi from '../../assets/photos/past/edith-nawakwi.png';
import rupiahBanda from '../../assets/photos/past/rupiah-banda.png';
import edgarLungu from '../../assets/photos/past/edgar-lungu.png';
import levyMwanawasa from '../../assets/photos/past/levy-mwanawasa.png';
import michaelSata from '../../assets/photos/past/michael-sata.png';

const PEOPLE: { id: string; name: RegExp; photo: string }[] = [
  { id: 'past-dean-mungomba', name: /^dean.*mungomba$/, photo: deanMungomba },
  { id: 'past-akashambatwa-mbikusita-lewanika', name: /^(akashambatwa|a)mbikusitalewanika$/, photo: akashambatwaMbikusitaLewanika },
  { id: 'past-frederick-chiluba', name: /^fred.*chiluba$/, photo: frederickChiluba },
  { id: 'past-anderson-mazoka', name: /^anderson.*mazoka$/, photo: andersonMazoka },
  { id: 'past-edith-nawakwi', name: /^edith.*nawakwi$/, photo: edithNawakwi },
  { id: 'past-rupiah-banda', name: /^rupiah.*banda$/, photo: rupiahBanda },
  { id: 'past-edgar-lungu', name: /^edgar.*lungu$/, photo: edgarLungu },
  { id: 'past-levy-mwanawasa', name: /^levy.*mwanawasa$/, photo: levyMwanawasa },
  { id: 'past-michael-sata', name: /^mich(ae|ea)l.*sata$/, photo: michaelSata },
];

export const pastCandidatePhotos: Record<string, string> = Object.fromEntries(PEOPLE.map(p => [p.id, p.photo]));

/** `name` in lower case, letters only. Returns the id its photo is stored under. */
export const pastCandidateId = (name: string) =>
  // Dan Pule also stood in 2026, where his photo is stored as "dp".
  /^daniel.*pule$/.test(name) ? 'dp' : PEOPLE.find(p => p.name.test(name))?.id;
