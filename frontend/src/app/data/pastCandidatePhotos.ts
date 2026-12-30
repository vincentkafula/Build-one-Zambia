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
import highvieHamududu from '../../assets/photos/past/highvie-hamududu.png';
import chishalaKateka from '../../assets/photos/past/chishala-kateka.png';
import charlesChanda from '../../assets/photos/past/charles-chanda.png';
import lazarusChisela from '../../assets/photos/past/lazarus-chisela.png';
import enockTonga from '../../assets/photos/past/enock-tonga.png';
import musondaMwamba from '../../assets/photos/past/musonda-mwamba.png';
import seanTembo from '../../assets/photos/past/sean-tembo.png';
import stephenNyirenda from '../../assets/photos/past/stephen-nyirenda.png';
import kasondeMwenda from '../../assets/photos/past/kasonde-mwenda.png';
import andyfordBanda from '../../assets/photos/past/andyford-banda.png';
import chamaChakomboka from '../../assets/photos/past/chama-chakomboka.png';
import neversMumba from '../../assets/photos/past/nevers-mumba.png';
import humphreyMulemba from '../../assets/photos/past/humphrey-mulemba.png';
import charlesMilupi from '../../assets/photos/past/charles-milupi.png';
import maxwellMwamba from '../../assets/photos/past/maxwell-mwamba.png';
import tilyenjiKaunda from '../../assets/photos/past/tilyenji-kaunda.png';
import inongeMbikusitaLewanika from '../../assets/photos/past/inonge-mbikusita-lewanika.png';
import gwendolineKonie from '../../assets/photos/past/gwendoline-konie.png';
import benjaminMwila from '../../assets/photos/past/benjamin-mwila.png';
import christonTembo from '../../assets/photos/past/christon-tembo.png';
import ludwigSondashi from '../../assets/photos/past/ludwig-sondashi.png';
import ericChanda from '../../assets/photos/past/eric-chanda.png';
import saviourChishimba from '../../assets/photos/past/saviour-chishimba.png';
import wynterKabimba from '../../assets/photos/past/wynter-kabimba.png';
import peterSinkamba from '../../assets/photos/past/peter-sinkamba.png';
import fredrickMutesa from '../../assets/photos/past/fredrick-mutesa.png';
import godfreyMiyanda from '../../assets/photos/past/godfrey-miyanda.png';
import nganduMagande from '../../assets/photos/past/ngandu-magande.png';
import eliasChipimo from '../../assets/photos/past/elias-chipimo.png';
import yobertShamapande from '../../assets/photos/past/yobert-shamapande.png';
import winrightNgondo from '../../assets/photos/past/winright-ngondo.png';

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
  { id: 'past-highvie-hamududu', name: /^(highvie|hambulo).*hamududu$/, photo: highvieHamududu },
  { id: 'past-chishala-kateka', name: /^chishala.*kateka$/, photo: chishalaKateka },
  { id: 'past-charles-chanda', name: /^charles.*chanda$/, photo: charlesChanda },
  { id: 'past-lazarus-chisela', name: /^lazarus.*chisela$/, photo: lazarusChisela },
  { id: 'past-enock-tonga', name: /^enoc[hk].*tonga$/, photo: enockTonga },
  { id: 'past-musonda-mwamba', name: /^musonda.*mwamba$/, photo: musondaMwamba },
  { id: 'past-sean-tembo', name: /^sean.*tembo$/, photo: seanTembo },
  { id: 'past-stephen-nyirenda', name: /^ste(ph|v)en.*nyirenda$/, photo: stephenNyirenda },
  { id: 'past-kasonde-mwenda', name: /^kasonde.*mwenda$/, photo: kasondeMwenda },
  { id: 'past-andyford-banda', name: /^andyford.*banda$/, photo: andyfordBanda },
  { id: 'past-chama-chakomboka', name: /^chama.*chakomboka$/, photo: chamaChakomboka },
  { id: 'past-nevers-mumba', name: /^nevers.*mumba$/, photo: neversMumba },
  { id: 'past-humphrey-mulemba', name: /^humphrey.*mulemba$/, photo: humphreyMulemba },
  { id: 'past-charles-milupi', name: /^charles.*milupi$/, photo: charlesMilupi },
  { id: 'past-maxwell-mwamba', name: /^maxwell.*mwamba$/, photo: maxwellMwamba },
  { id: 'past-tilyenji-kaunda', name: /^til[yi]enji.*kaunda$/, photo: tilyenjiKaunda },
  { id: 'past-inonge-mbikusita-lewanika', name: /inonge.*lewanika$/, photo: inongeMbikusitaLewanika },
  { id: 'past-gwendoline-konie', name: /gwendoline.*konie$/, photo: gwendolineKonie },
  { id: 'past-benjamin-mwila', name: /^benjamin.*mwila$/, photo: benjaminMwila },
  { id: 'past-christon-tembo', name: /christon.*tembo$/, photo: christonTembo },
  { id: 'past-ludwig-sondashi', name: /ludwig.*sondashi$/, photo: ludwigSondashi },
  { id: 'past-eric-chanda', name: /^eric.*chanda$/, photo: ericChanda },
  { id: 'past-saviour-chishimba', name: /^saviour.*chishimba$/, photo: saviourChishimba },
  { id: 'past-wynter-kabimba', name: /^w[yi]nter.*kabimba$/, photo: wynterKabimba },
  { id: 'past-peter-sinkamba', name: /^peter.*sinkamba$/, photo: peterSinkamba },
  { id: 'past-fredrick-mutesa', name: /^fred.*mutesa$/, photo: fredrickMutesa },
  { id: 'past-godfrey-miyanda', name: /godfrey.*miyanda$/, photo: godfreyMiyanda },
  { id: 'past-ngandu-magande', name: /^ng.*magande$/, photo: nganduMagande },
  { id: 'past-elias-chipimo', name: /^elias.*chipimo$/, photo: eliasChipimo },
  { id: 'past-yobert-shamapande', name: /yobert.*shamapande$/, photo: yobertShamapande },
  { id: 'past-winright-ngondo', name: /^win.*ngondo$/, photo: winrightNgondo },
];

export const pastCandidatePhotos: Record<string, string> = Object.fromEntries(PEOPLE.map(p => [p.id, p.photo]));

/** `name` in lower case, letters only. Returns the id its photo is stored under. */
export const pastCandidateId = (name: string) =>
  // Dan Pule also stood in 2026, where his photo is stored as "dp".
  /^daniel.*pule$/.test(name) ? 'dp' : PEOPLE.find(p => p.name.test(name))?.id;

/** Photos nobody has confirmed show this person. The card says so. Remove the id once it is confirmed. */
export const unconfirmedPhotos = new Set(['past-yobert-shamapande']);
