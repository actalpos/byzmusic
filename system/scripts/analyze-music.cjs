/**
 * Modificări din 2027-01-27
 * - Recunoaște data liturgică YYYY-MM-DD și tipul Divine-Liturgy-Variables din numele PDF-urilor.
 * - În antetul slujbei, sare peste glas și Eothinon. Oprește lista sărbătorilor la indicația zilei și orei.
 * - Folosește OCR pentru intervalul de cântare al Catavasiilor și al partiturilor pentru Sunday before Theophany.
 * - Identifică separat odele 1–8 și oda 9 din primul canon, cu utilizare între 2 și 5 ianuarie.
 * - Asociază Exapostilaria și Laudele cu o singură Utrenie din intervalul tipărit.
 * - Distinge stihirile LIHC de Theotokion și Doxastikonul Stihoavnei Laudelor de cel al Vecerniei.
 * - Verifică „Christ the Truth Cometh” în textul Vecerniei înainte de atribuirea la LIHC.
 * - Exportă funcțiile de analiză pentru teste. Importul modulului nu pornește procesarea PDF-urilor.
 */
/* v6.3.3 — validare titluri Menaion, antet englezesc si normalizare titluri. */
/* v6.3.2 — OCR selectiv pentru partituri: Ghostscript, ImageMagick, Tesseract stdin. */
/* v6.3.0 — general Menaion matching; optional Poppler extraction; preserve existing modes. */
/* v6.2.12 — --rename-only with manifest and future move support. */
/* v6.2.11 — Fix 1121 Entry/Entrance of the Theotokos in filename. */
/* v6.2.10 — Nume specific Exaposteilaria St Katherine; fara modificari de clasificare. */
/* v6.2.9 — Exceptie stricta filename-only pentru cele doua Canoane Ode 9 fara text PDFKit; glas necunoscut. */
/* v6.2.8 — Diagnostic detaliat pentru SKIP in preview, fara schimbarea regulilor de mutare. */
/* v6.2.7 — Accepta 1121 din numele PDF pentru Canon Ode 9 Entry Theotokos; restul regulilor neschimbate. */
/* v6.2.6 — Canon Ode 9; St Catherine 25 Nov; Praises Glory; composite safety. */
/*
 * BYZMUSIC — analyze-music.cjs
 * Versiune: 6.3.3
 * Data: 2026-11-13
 *
 * ISTORIC MODIFICĂRI
 * v6.2.6 — Identificare din antet PDF pentru Entrance (21 Nov) și
 *          After-Feast (22 Nov), cu destinații Menaion separate.
 *          Nu modifică regulile Octoichos sau protecțiile LIVE.
 * v6.2.4 — Glas necunoscut (?) permis în nume și procesare; fără blocare LIVE.
 * v6.2.3 — Recunoaștere Guria/Shamuna/Habib, Glory-at-LIHC și Glory-at-Aposticha;
 *          destinație confirmată pentru 15 November.
 * v6.2.2 — Corecție acoladă la îmbinarea fragmentelor text.
 * v6.2.1 — Redenumire la analyze-music.cjs și documentarea
 *          comenzilor, intrărilor și siguranței. Logica v6.2 intactă.
 * v6.2   — Versiunea originală din arhiva furnizată.
 *
 * PORNIRE DIN ~/Projects/byzmusic/system
 *   node scripts/analyze-music.cjs
 *   node scripts/analyze-music.cjs --rename-only
 *   node scripts/analyze-music.cjs --apply
 *
 * Preview-ul este implicit; --apply solicită confirmarea
 * interactivă înainte de mutarea locală a PDF-urilor eligibile.
 * Intrări: ~/Documents/ByzMusic-Inbox/Music-PDF/Public și Restricted
 * Ieșiri: ~/Documents/ByzMusic-Inbox/Processed/Public și Restricted
 * Jurnal: ~/Documents/ByzMusic-Inbox/Processed/_logs
 * Nu efectuează încărcări Google Drive sau modificări HTML/JSON.
 *
 * DEPENDINȚĂ: scripts/extract-pdf.swift (PDFKit pe macOS)
 * PĂSTRAT: clasificarea, regulile Octoechos/Menaion,
 * separarea Public/Restricted, preview, confirmarea și mutarea.
 */

'use strict';
const readline = require('node:readline');
const { parseDateFromFilename } = require('./service/dates.js');
const { isToneLine } = require('./service/titles.js');

/*
 BYZMUSIC — MUSIC LIVE LOCAL v6.2.9 (preview implicit)
 =========================================
 FORMAT: <number> <Section>[-<tone>]-<Author>-<Service>-<Feast>.pdf
 VESPERS:
 01 LihcSticheras; 02 LihcDoxastikon; 03 LihcTheotokion;
 04 LitiaSticheras; 05 LitiaDoxastikon; 06 Aposticha;
 07 ApostichaDoxastikon; 07 ApostichaTheotokion; 08 Apolytikion.
 ORTHROS:
 21 Kathismata; 22 Prokeimenon; 23 AfterPsalm50Hymns;
 25 Exaposteilarion; 26 Praises; 27 PraisesDoxastikon;
 28 PraisesTheotokion. 24 ramane rezervat.

 TONE:
 - un glas cunoscut: il pastram; necunoscut: '?'.
 - mai multe cantari cu glasuri DIFERITE, confirmate: omitem
   complet campul tone; acelasi glas: il pastram.
 - exceptie Apolytikion: glasul Apolytikionului principal,
   chiar daca PDF-ul contine si Kontakion pe alt glas.
 - Mode Pa NU identifica singur glasul.
 NUMEROTARE:
 - o singura pozitie liturgica: numar simplu.
 - pozitii distincte cu acelasi numar: A, B, C dupa ordinea
   slujbei, NU dupa ordinea alfabetica a fisierelor.
 - 07A ApostichaDoxastikon / 07B ApostichaTheotokion
   numai daca ambele pozitii sunt confirmate.
 - versiuni muzicale alternative NU primesc automat A/B.
 - ordine incerta => ORDINE NECONFIRMATA.
 AUTORI / SURSE:
 - AA = eticheta implicita Public; GC = eticheta implicita
   Restricted; NU sunt autori confirmati.
 - SA = St Anthony's Monastery (sursa); CK = Chadi Karam;
   JEM = Fr John El Massih (adaptare).
 - drepturile sunt stabilite EXCLUSIV prin folderul de intrare,
   nu prin numele autorului. Nu schimbam Public/Restricted.
 PDF-URI COMPUSE:
 - pastram PDF-ul intreg, enumeram cantarile in Description;
   separarea se face ulterior.
 DECIZII CONFIRMATE:
 - After-the-Orthros-Gospel => 23 AfterPsalm50Hymns.
 - Theotokion-O_Lady_do_thou_receive.pdf => Unknown.
 - aposticha-1113-john_chrysostom.pdf => JEM.
 - Dogmatic Theotokion general => candidat Octoichos, NU
   atribuire automata unei sarbatori.
 - Litia Partial => cuprinde Litia Sticheras si Doxastikon.
 - exapost-1113-john_chrysostom.pdf: doua cantari in glasurile
   3rd si 2nd; eliminam campul tone, pastram ambele in Description.
 - Prokeimenon "My mouth shall speak wisdom": asociere cu
   St John Chrysostom NUMAI daca incipitul se gaseste in
   textul extras din PDF-ul slujbei Orthros corespunzatoare.
 - O cantare generala poate fi folosita la mai multe sarbatori;
   potrivirea incipitului confirma folosirea in acea slujba,
   NU exclusivitatea cantarii.
 - Folderul confirmat pentru 13 November este:
   Menaion/03 November/13 John Chrysostom, archbishop of Constantinople.
 - Extractorul Swift actual citeste doar primele 3 pagini;
   absenta incipitului NU demonstreaza absenta din slujba.
 SIGURANTA: implicit PREVIEW. --apply cere confirmare interactiva.
 Mutam doar fisierele confirmate in Processed/Public sau Restricted.
 Nu stergem, nu suprascriem, nu incarcam in Google Drive.
 Unknown / NECONFIRMAT / Octoichos candidat / erori se omit.
 Salvam jurnal JSONL pentru fiecare mutare, util la revenire.
 =========================================
*/

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');

const ROOT = path.join(os.homedir(), 'Documents', 'ByzMusic-Inbox');
const VERSION = '6.3.12';
require('./feast-calendar.js');
const { scoreIdiomelon } = require('./idiomela.js');
const { permanentFeast, serviceFeastLabels } = globalThis.FeastCalendar;
const SWIFT = path.join(__dirname, 'extract-pdf.swift');
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const TONES = {1:'1st',2:'2nd',3:'3rd',4:'4th',5:'pl1st',6:'pl2nd',7:'pl3rd-grave',8:'pl4th'};
const PLAGAL = {first:'pl1st',second:'pl2nd',third:'pl3rd-grave',fourth:'pl4th','1st':'pl1st','2nd':'pl2nd','3rd':'pl3rd-grave','4th':'pl4th'};
const SECTIONS = [
  ['Vespers','02','LihcDoxastikon',/lihc.{0,25}doxastik[oc]n|doxastik[oc]n.{0,45}(lord.{0,15}cried|lihc)|doxastikon.at.lord/i],
  ['Vespers','03','LihcTheotokion',/dogmatic.{0,15}theotokion|lihc.{0,25}theotokion/i],
  ['Vespers','01','LihcSticheras',/stichera.{0,35}(lihc|lord.{0,15}cried)|stichera.on.lihc/i],
  ['Vespers','05','LitiaDoxastikon',/(lity|litia).{0,25}doxastikon|doxastikon.{0,25}(lity|litia)/i],
  ['Vespers','04','LitiaSticheras',/(lity|litia).{0,35}(stichera|idiomelon|partial)|st.john.chrysostom.lity/i],
  ['Vespers','07','ApostichaDoxastikon',/doxastikon.{0,30}aposticha|aposticha.{0,30}doxastikon/i],
  ['Vespers','07','ApostichaTheotokion',/aposticha.{0,30}theotokion|theotokion.{0,30}aposticha/i],
  ['Vespers','06','Aposticha',/aposticha/i],
  ['Vespers','08','Apolytikion',/apolytikion|troparion/i],
  ['Orthros','23','AfterPsalm50Hymns',/after.{0,12}(orthros.gospel|psalm.{0,5}50)|psalm.{0,5}50.{0,25}hymns/i],
  ['Orthros','24','CanonOde9',/9th.ode|ode.nine|ode.9|ninth.ode/i],
  ['Orthros','21','Kathismata',/kathismata|kathisma|sessional.hymns?/i],
  ['Orthros','22','Prokeimenon',/prokeimenon|prokimenon/i],
  ['Orthros','25','Exaposteilarion',/exapost|exapoteilarion|photagogikon/i],
  ['Orthros','27','PraisesDoxastikon',/praises.{0,30}doxastikon|doxastikon.{0,30}praises/i],
  ['Orthros','28','PraisesTheotokion',/praises.{0,30}theotokion|theotokion.{0,30}praises/i],
  ['Orthros','26','Praises',/praises|ainoi|lauds/i]
];

function clean(s) { return String(s || '').replace(/[\uE000-\uF8FF]/g, ' ').replace(/\s+/g,' ').trim(); }
function safe(s) { return clean(s).replace(/[\\/:*?"<>|]/g, '').replace(/\.+$/,'').trim(); }
function lines(s) { return String(s || '').split(/\r?\n/).map(clean).filter(Boolean); }
function norm(s) { return clean(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(); }
function extract(file, full=false) {
  const pop = spawnSync('pdftotext',[...(full?[]:['-f','1','-l','3']),'-layout',file,'-'],{encoding:'utf8',timeout:90000,maxBuffer:8*1024*1024});
  if (!pop.error && pop.status===0 && pop.stdout.trim()) return {text:pop.stdout,status:'PDFKit',engine:'pdftotext'};
  if (!fs.existsSync(SWIFT)) return {text:'',status:'LIPSESTE extract-pdf.swift'};
  const r = spawnSync('swift',[SWIFT,file,...(full?['--full']:[])],{encoding:'utf8',timeout:90000,maxBuffer:8*1024*1024});
  if (r.error || r.status !== 0) return {text:'',status:'EROARE PDFKit',error:r.error?.message || clean(r.stderr).slice(0,250)};
  return {text:r.stdout || '',status:r.stdout?.trim()?'PDFKit':'PDFKit: fara text',engine:'PDFKit'};
}
// OCR numai pentru partituri; imaginile circula prin pipe/buffer, fara fisiere temporare.
function musicOCR(file, base, filename, access, services) {
  const head = lines(base.text).slice(0,65).join(' ');
  const needHeader = /^theophany[-_]katavasia/i.test(filename) ||
    /Sunday Before Theophany/i.test(head) || !tonesIn(lines(base.text).slice(0,35).join(' ')).length ||
    sectionFrom(filename,base.text).section === 'Unknown' ||
    !(feastFrom(filename+' '+head) || matchMenaion(filename,base.text,services));
  const needAuthor = authorFrom(filename,head,access).note.includes('autor neconfirmat');
  if (!needHeader && !needAuthor) return base;
  const options = {timeout:30000,maxBuffer:32*1024*1024};
  const run = (cmd,args,input) => {
    const r = spawnSync(cmd,args,{...options,input});
    if (r.error || r.status !== 0) throw new Error(cmd+': '+(r.error?.message || clean(r.stderr?.toString()).slice(0,250) || r.status));
    return r.stdout;
  };
  let header = '', footer = '';
  try {
    const png = run('gs',['-q','-dSAFER','-dNOPAUSE','-dBATCH','-dFirstPage=1','-dLastPage=1','-sDEVICE=pnggray','-r300','-sOutputFile=%stdout',file]);
    const cropOCR = (gravity,geometry) => {
      const crop = run('magick',['png:-','-gravity',gravity,'-crop',geometry,'+repage','png:-'],png);
      return run('tesseract',['stdin','stdout','-l','eng','--psm','11'],crop).toString('utf8');
    };
    if (needHeader) header = cropOCR('North','100%x25%+0+0');
    if (needAuthor && authorFrom(filename,head+' '+header,access).note.includes('autor neconfirmat')) footer = cropOCR('South','100%x15%+0+0');
  } catch(e) {
    return {...base,ocrHeader:header,ocrFooter:footer,ocrError:e.message};
  }
  return {...base,ocrHeader:header,ocrFooter:footer};
}
function explicitDate(text, compact=false) {
  const n=String(text); const m=n.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)[ ._-]+(\d{1,2})(?:st|nd|rd|th)?\b/i);
  let month,day;
  if(m){month=MONTHS.findIndex(x=>x.slice(0,3).toLowerCase()===m[1].slice(0,3).toLowerCase())+1;day=+m[2];}
  else if(compact){const all=[...n.matchAll(/(?:^|[-_ ])(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:[a-z])?(?=[-_. ]|$)/gi)];if(all.length!==1)return null;month=+all[0][1];day=+all[0][2];}
  else return null;
  const d=new Date(Date.UTC(2024,month-1,day));return d.getUTCMonth()+1===month&&d.getUTCDate()===day?{month,day}:null;
}
function validFeastTitle(title) {
  return typeof title === 'string' && /^[A-Za-z]/.test(title.trim()) &&
    /[A-Za-z]{3}/.test(title) && !/^(?:tone|priest|reader|choir|glory|both now|amen)\b/i.test(title.trim());
}
function serviceHeading(raw){
  const l=lines(raw).slice(0,8); const i=l.findIndex(x=>/^(?:great |festal |daily )?(?:vespers|orthros|divine liturgy variables|the litia and artoklasia)\b/i.test(x));
  if(i<0)return null;
  const date=explicitDate(l[i]); if(!date)return null;
  let start = i+1;
  while (isToneLine(l[start]) || /^tone\b/i.test(l[start] || '')) start++;
  const title=(l[start]||'').replace(/[\u0600-\u08ff]/g,' ').trim(); if(!validFeastTitle(title))return {date,title:null};
  // The three names continue the preceding title, not a second commemoration.
  const continuation = l[start+1] || '';
  const children = /\bthree (?:holy )?children$/i.test(title) &&
    /^Ananias,? Azari(?:as|us),? and Misael$/i.test(continuation);
  const heading = children ? title+' '+continuation : title.replace(/\s*&$/, '');
  const feasts=[heading];
  for(const row of l.slice(start+(children ? 2 : 1))) {
    if (/^(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+(?:morning|evening)\b/i.test(row) || isToneLine(row)) break;
    if(!validFeastTitle(row)||/^(?:the second antiphon|served|blessed|amen|come|save us|people|during|after|today|glory|o heavenly|the psalm)\b/i.test(row)||row.length>160||/[.!?:]$/.test(row)) break;
    feasts.push(row);
  }
  const individual = feasts.flatMap(row => {
    const labels = serviceFeastLabels(row);
    return labels.length > 1 && labels.some(label => permanentFeast(label, null, true))
      ? labels : [row];
  });
  return {date,title:heading,feasts:individual};
}
// Match individual feast independently of the common day folder.
function combinedFeast(filename,raw,services,confirmedService=null){
  const key=x=>norm(x).replace(/\bconsecr(?:ation|aton|ate|ated|ating)?\b/g,'consecration');
  const name=key(filename), head=key(lines(raw).slice(0,12).join(' '));
  const date=explicitDate(filename,true)||explicitDate(raw);
  const groups=new Map();
  for(const svc of services){
    if(!svc.date||!validFeastTitle(svc.heading)||svc.feasts?.length<2)continue;
    if(confirmedService&&!sameDate(svc.date,confirmedService.date))continue;
    const k=JSON.stringify([svc.date,svc.heading]);
    groups.set(k,{date:svc.date,title:svc.heading,feasts:svc.feasts});
  }
  const hits=[];
  for(const g of groups.values()){
    const stop=new Set('church theotokos righteous saint holy great martyr apostle bishop archbishop sunday tone jerusalem'.split(' '));
    const matches=g.feasts.filter(f=>key(f).split(' ').some(w=>w.length>=6&&!stop.has(w)&&name.split(' ').includes(w)));
    const fallback=g.feasts.filter(f=>key(f).split(' ').some(w=>w.length>=6&&!stop.has(w)&&head.split(' ').includes(w)));
    const chosen=fallback.length===1?fallback:matches.length?matches:fallback;
    if(chosen.length===1&&(confirmedService||!date||sameDate(date,g.date)))hits.push({...g,hymnFeast:chosen[0]});
    else if(chosen.length===2&&matches.length===2&&(confirmedService||!date||sameDate(date,g.date)))hits.push({...g,hymnFeast:chosen.join(' and ')});
  }
  return hits.length===1?hits[0]:null;
}
function matchMenaion(filename,raw,services){
  const head=lines(raw).slice(0,12).join(' ');
  const a=explicitDate(filename,true), b=explicitDate(head);
  if(a&&b&&!sameDate(a,b))return null;
  const date=a||b;if(!date){ const n=norm(filename+' '+head).replace(/doxastikonofst/g,' saint ').replace(/\bst(?=[a-z]{5,})/g,'saint '); const candidates=services.filter(x=>validFeastTitle(x.heading)&&x.date&&norm(x.heading).split(' ').some(w=>w.length>=6&&!/^(?:wonderworker|archbishop|martyrs|apostle|sunday|theotokos)$/.test(w)&&n.split(' ').includes(w))); const keys=new Set(candidates.map(x=>JSON.stringify([x.date,x.heading]))); return keys.size===1?{date:candidates[0].date,title:candidates[0].heading}:null; }
  if(/(?:pre\s*feast|fore\s*feast|prefestal)/i.test(norm(filename+' '+head)))return null;
  const titles=[...new Set(services.filter(x=>sameDate(x.date,date)&&validFeastTitle(x.heading)).map(x=>x.heading))];
  const stop=new Set('the holy saint martyr martyrs apostle great called first and of in on st venerable bishop archbishop sunday tone'.split(' '));
  const words=new Set(norm((filename+' '+lines(raw).slice(0,6).join(' ')).replace(/(?:doxastikonof)?st(?=[a-z]{5,})/gi,' saint ')).split(' '));
  const matches=titles.filter(t=>norm(t).split(' ').some(w=>w.length>=5&&!stop.has(w)&&words.has(w)));
  return matches.length===1?{date,title:matches[0]}:null;
}
function existingMenaion(access,date,title){
  if(!validFeastTitle(title)) return null;
  const month=String((date.month+3)%12+1).padStart(2,'0')+' '+MONTHS[date.month-1];
  const day=String(date.day).padStart(2,'0');
  const roots=[path.join(ROOT,'Processed',access,'Menaion')];
  const cloud=path.join(os.homedir(),'Library','CloudStorage');
  if(fs.existsSync(cloud))for(const n of fs.readdirSync(cloud).filter(n=>n.startsWith('GoogleDrive-'))){
    const drive=path.join(cloud,n,'My Drive');roots.push(path.join(drive,...(access==='Public'?['Byzantine Music','EnglishByzantineMusic','Menaion']:['MyPrivateEnglishMusic','Menaion'])));
  }
  const candidates=new Set();
  for(const root of roots){const dir=path.join(root,month);if(!fs.existsSync(dir))continue;for(const e of fs.readdirSync(dir,{withFileTypes:true}))if(e.name.startsWith(day+' ')&&norm(e.name.slice(3))===norm(title)&&fs.statSync(path.join(dir,e.name)).isDirectory())candidates.add(e.name);}
  if(candidates.size>1)return null;
  return {relative:month+'/'+([...candidates][0]||day+' '+safe(title)),exists:candidates.size===1};
}
function tonesIn(s) {
  const text = clean(s).toLowerCase();
  const found = [];
  const greek = text.match(/(?:mode|tone)\s*(?:(π\s*[./]?\s*λ|p\s*[./]?\s*l|plagal)\.?\s*)?(πα|pa|νη|ni)(?![a-zα-ω])/iu);
  if(greek) { if(greek[1]) found.push(/^(πα|pa)$/iu.test(greek[2])?'pl1st':'pl4th'); else if(/^(πα|pa)$/iu.test(greek[2])) found.push('1st'); }
  if (/\b(?:mode|tone)\s+thi\b/i.test(text)) found.push('4th');
  const named=text.match(/\b(?:mode|tone)\s+(one|two|three|four|five|six|seven|eight)\b/);
  if(named) found.push(TONES[['one','two','three','four','five','six','seven','eight'].indexOf(named[1])+1]);
  const ordinal={first:'1st',second:'2nd',third:'3rd',fourth:'4th'};
  
  const patterns = [
    /\bplagal\s+(first|second|third|fourth|1st|2nd|3rd|4th)\s+(?:mode|tone)\b/g,
    /\b(?:tone|mode|glas)\s*(?:number\s*)?([1-8])\b/g,
    /\bgrave\s+(?:mode|tone)\b/g
  ];
  for (const m of text.matchAll(patterns[0])) found.push(PLAGAL[m[1]]);
  for (const m of text.matchAll(patterns[1])) found.push(TONES[Number(m[1])]);
  if (patterns[2].test(text)) found.push('pl3rd-grave');
  if(!found.length)for(const m of text.matchAll(/\b(first|second|third|fourth)\s+(?:mode|tone)\b/g)) found.push(ordinal[m[1]]);
  return [...new Set(found.filter(Boolean))];
}
function sectionFrom(filename, text) {
  // Nu atribuim un serviciu pe baza unui singur cuvant generic.
  const n = filename.replace(/\.pdf$/i,'').replace(/[_-]/g,' ');
  if (/\bpraises aposticha doxa\b/i.test(n) ||
      /doxasti[ck]on at the aposticha of the praises/i.test(clean(text))) {
    return {service:'Orthros',number:'27',section:'PraisesApostichaDoxastikon',source:'nume sau antet'};
  }
  if (/\bstichera (?:on|at) (?:the )?lihc\b/i.test(n))
    return {service:'Vespers',number:'01',section:'LihcSticheras',source:'nume'};
  const lihc = n.match(/\b(?:(\d+)(?:st|nd|rd|th) )?idiomelon at (?:the )?(?:lihc|lord i have cried)\b/i);
  if (lihc) return {service:'Vespers',number:'01',section:'LihcIdiomelon'+(lihc[1]||''),source:'nume'};
  // A megalynarion in honour of a saint is not necessarily the Liturgy's hymn to the Theotokos.
  if (/\bmegalynarion for (?:st\.|st|saint) /i.test(n) && /megalynarion\s+for\s+saint\b/i.test(clean(text)))
    return {service:'Common',number:'31',section:'Megalynarion',source:'nume + PDF'};
  if (/\bdoxa\s+praises\b/i.test(n)) return {service:'Orthros',number:'27',section:'PraisesDoxastikon',source:'nume'};
  if (/\b(?:kont|kontakion)\b/i.test(n) && /prefeast|forefeast/i.test(n)) return {service:'DivineLiturgy',number:'31',section:'Kontakion',source:'nume'};
  if (/\bdoxastika at (?:the )?lihc\b/i.test(n) &&
      /\bdoxastikon\b/i.test(lines(text).slice(0,12).join(' '))) {
    return {service:'Vespers',number:'02',section:'LihcDoxastikon',source:'nume + PDF'};
  }
  if (/\b(?:doxa\s+aposticha|aposticha\s+glory)\b/i.test(n)) return {service:'Vespers',number:'07',section:'ApostichaDoxastikon',source:'nume'};
  if (/\bdoxa\s+lihc\b/i.test(n)) return {service:'Vespers',number:'02',section:'LihcDoxastikon',source:'nume'};
  if (/forefeast|prefeast|prefestal/i.test(n)) { if(/lihc/i.test(n)) return {service:'Vespers',number:'03',section:'LihcTheotokion',source:'nume'}; if(/aposticha/i.test(n)) return {service:'Vespers',number:'07',section:'ApostichaTheotokion',source:'nume'}; }
  if (/doxastikon.*olihc/i.test(n)) return {service:'Vespers',number:'02',section:'LihcDoxastikon',source:'nume'};
  if (/afterpsalm5[p0]idiomelon/i.test(n)) return {service:'Orthros',number:'23',section:'AfterPsalm50Idiomelon',source:'nume'};
  if (/\bboth now at (?:the )?lihc\b/i.test(n)) return {service:'Vespers',number:'03',section:'LihcTheotokion',source:'nume'};
  if (/\bglory\s+at\s+(?:the\s+)?lihc\b/i.test(n)) {
    return {service:'Vespers',number:'02',section:'LihcDoxastikon',source:'nume'};
  }
  if (/\bglory\s+(?:(?:and|&)\s+both\s+now\s+)?at\s+(?:the\s+)?aposticha\b/i.test(n)) {
    return {service:'Vespers',number:'07',section:'ApostichaDoxastikon',source:'nume'};
  }
  if (/\bglory\s+at\s+(?:the\s+)?praises\b/i.test(n))
    return {service:'Orthros',number:'27',section:'PraisesDoxastikon',source:'nume'};
  if (/\b9th\s+ode\b/i.test(n))
    return {service:'Orthros',number:'24',section:'CanonOde9',source:'nume'};
  for (const [service,number,section,re] of SECTIONS) {
    if (re.test(n)) return {service,number,section,source:'nume'};
  }
  const h = lines(text).slice(0,35).join(' ');
  for (const [service,number,section,re] of SECTIONS) {
    if (re.test(h)) return {service,number,section,source:'PDF'};
  }
  return {service:'?',number:'??',section:'Unknown',source:'neidentificat'};
}
function hasIncipit(haystack, incipit) {
  const h = norm(haystack);
  const needle = norm(incipit);
  return needle.length >= 12 && (` ${h} `).includes(` ${needle} `);
}
function musicIncipits(filename, text, section) {
  // Potriviri explicite, verificabile. Nu atribuim sarbatori
  // dintr-un cuvant generic sau doar din existenta unui Orthros.
  const name = norm(filename);
  const result = [];
  if (section === 'Prokeimenon' &&
      (name.includes('my mouth shall speak wisdom') ||
       hasIncipit(text, 'my mouth shall speak wisdom'))) {
    result.push('my mouth shall speak wisdom');
  }
  return result;
}
function feastFrom(s) {
  const text = norm(s);
  if (/\bafter\s*feast\b/.test(text) && /\b(entrance|entry)\b/.test(text) &&
      /\btheotokos\b/.test(text)) return 'After-feast of the Entrance of the Theotokos';
  if (/\b(entrance|entry)\b/.test(text) && /\btheotokos\b/.test(text))
    return 'Entrance of the Theotokos into the Temple';
  if (/\b(katherine|catherine)\b/.test(text)) return 'Great-martyr Katherine the all-wise of Alexandria';
  if (/\b(chrysostom|chrysostomos)\b/.test(text)) return 'St John Chrysostom';
  if (/\b(guria|gurias|gurius|shamuna|shamoun|habib|abibus)\b/.test(text)) {
    return 'Martyrs Guria, Shamuna and Habib the Deacon of Edessa';
  }
  return null;
}
function serviceDate(filename, service) {
  const parsed = parseDateFromFilename(filename);
  if (parsed?.isFeastDate) return {month:parsed.month, day:parsed.day};
  const m = filename.match(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[ ._-]+(\d{1,2})\b/i);
  const month = filename.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)/i);
  if (!m || !month) return null;
  const mi = MONTHS.findIndex(x => x.toLowerCase().startsWith(month[1].toLowerCase().slice(0,3)));
  if (mi < 0) return null;
  const day = Number(m[1]);
  if (day < 1 || day > 31) return null;
  // Vespers in ajun: data liturgica este ziua urmatoare.
  const d = new Date(Date.UTC(2024,mi,day + (service === 'Vespers' ? 1 : 0)));
  return {month:d.getUTCMonth()+1,day:d.getUTCDate()};
}
function feastDateFromText(text) {
  const m = text.match(/\b(?:November|Nov)\s+13\b/i);
  return m ? {month:11,day:13} : null;
}
function sameDate(a,b) { return !!(a && b && a.month===b.month && a.day===b.day); }
function serviceType(filename) {
  if (/\b(?:READ|Divine[- ]Liturgy)\b/i.test(filename)) return 'DivineLiturgy';
  if (/\bORTHROS\b|\bORTH\b/i.test(filename)) return 'Orthros';
  if (/\b(?:VESP(?:ERS)?|LITART|LITIA)\b/i.test(filename)) return 'Vespers';
  return null;
}
function serviceDocuments() {
  const dir = path.join(ROOT,'Service-PDF');
  if (!fs.existsSync(dir)) return [];
  const docs=fs.readdirSync(dir).filter(n => /\.pdf$/i.test(n)).sort().map(name => {
    const service = serviceType(name);
    const data = extract(path.join(dir,name),true);
    const text = lines(data.text).join(' ');
    const heading=serviceHeading(data.text);
    return {name,service,date:heading?.date||serviceDate(name,service),heading:heading?.title,feasts:heading?.feasts||[],raw:data.text,text,status:data.status,feast:heading?.title||feastFrom(name+' '+text)};
  });
  for(const d of docs){ if(validFeastTitle(d.heading))continue; const titles=[...new Set(docs.filter(x=>sameDate(x.date,d.date)&&validFeastTitle(x.heading)).map(x=>x.heading))]; if(titles.length===1){d.heading=titles[0];d.feast=titles[0];} }
  return docs;
}
function authorFrom(filename,header,access) {
  if (/fr\.?\s+john el massih/i.test(header) || /\bJEM\b/i.test(filename)) return {code:'JEM',note:'Fr John El Massih (adaptare)'};
  if (/basil crow/i.test(header) || /(?:^|[-_])crow(?:[-_.]|$)/i.test(filename)) return {code:'BC',note:'Basil Crow'};
  if (/chadi karam/i.test(header) || /\bCK\b/i.test(filename)) return {code:'CK',note:'Chadi Karam'};
  if (/st\.?\s*anthony.s monastery|stanthonysmonastery/i.test(header) || /(?:^|[-_])sta\.pdf$/i.test(filename)) return {code:'SA',note:"St Anthony's Monastery (sursa)"};
  return {code:access==='Public'?'AA':'GC',note:'eticheta implicita; autor neconfirmat'};
}

function lyricKey(s) { return String(s||'').toLowerCase().replace(/[^a-z]/g,''); }
function serviceBlocks(svc) {
  const blocks=[]; let b={title:'',text:'',group:0}; let group=0;
  for(const raw of String(svc.raw||'').split(/\r?\n/)) {
    const l=raw.replace(/[\u0600-\u08ff]/g,' ').trim();
    if (/^(?:also\s+)?for .+ in tone |^(?:the )?(?:doxasticon|theotokion|aposticha|apolytikion|exaposteilaria|stichera|praises|kontakion|after the gospel|lord, i have cried)/i.test(l) && l.length<140) {
      if(b.text) blocks.push(b);
      if(/^(?:also\s+)?for .+ in tone /i.test(l)) group++; else group=0;
      b={title:l,text:'',group};
    } else if(/^in tone /i.test(l)&&b.text.length<80) b.title+=' '+l;
    else if(!/^(?:verse\s*\d|priest:|reader:|choir:|\(\*\*)/i.test(l)) b.text+=' '+l;
  }
  if(b.text) blocks.push(b); return blocks;
}
function textMatch(file,ex,sec,services) {
  const candidates=services.filter(s=>s.service===sec.service&&validFeastTitle(s.heading)&&s.date);
  if(!candidates.length)return null;
  const blocks=candidates.flatMap(s=>serviceBlocks(s).map(b=>({...b,svc:s,key:lyricKey(b.text)})));
  const score=(text)=>{
    const key=lyricKey(text); const grams=new Set();
    for(let i=0;i+24<=key.length;i+=4) grams.add(key.slice(i,i+24));
    const ranked=blocks.map(b=>({...b,score:[...grams].filter(g=>b.key.includes(g)).length})).sort((a,b)=>b.score-a.score);
    const a=ranked[0],b=ranked[1]; return a&&a.score>=5&&a.score>=(b?.score||0)*1.7?a:null;
  };
  let m=score(ex.text); if(m)return m;
  // OCR integral numai cand extragerea textuala nu permite corelarea.
  const opts={timeout:30000,maxBuffer:32*1024*1024};
  const png=spawnSync('gs',['-q','-dSAFER','-dNOPAUSE','-dBATCH','-dFirstPage=1','-dLastPage=1','-sDEVICE=pnggray','-r300','-sOutputFile=%stdout',file],opts);
  if(png.status!==0)return null;
  const ocr=spawnSync('tesseract',['stdin','stdout','-l','eng','--psm','11'],{...opts,input:png.stdout});
  return ocr.status===0?score(ocr.stdout.toString()):null;
}

// The feast date in the heading differs from the printed singing period.
function forefeastCanon(filename, header) {
  const m = norm(filename).match(/^theophany katavasiae? canon 1 (odes 1 8|ode 9)\b/);
  if (!m || !/theophany january 6\b/.test(norm(header)) ||
      !/\bfirst canon\b/i.test(header) || !/\bsecond mode\b/i.test(header) ||
      !/\bsung january 2nd\s*[-–—]\s*(?:5|s)th\b/i.test(header)) return null;
  const section = m[1]==='ode 9' ? 'KatavasiaOde9First' : 'KatavasiaeOdes1to8First';
  return {section,tone:'2nd',range:permanentFeast('Forefeast of Theophany')};
}

function sundayScore(header, sec, services) {
  if (sec.service !== 'Orthros' || !['Exaposteilarion','Praises'].includes(sec.section)) return null;
  const usage = header.match(/January 2nd\s*[-–—]\s*([45])th,?\s+Sunday Before Theophany/i);
  if (!usage) return null;
  const matches = services.filter(s => s.service === sec.service && s.date?.month === 1 &&
    s.date.day >= 2 && s.date.day <= Number(usage[1]) && /^Sunday before Theophany\b/i.test(s.heading));
  if (matches.length !== 1) return null;
  return {date:matches[0].date, title:matches[0].heading, hymnFeast:'Sunday before Theophany'};
}

function forefeastDoxa(filename, header, services) {
  if (!/\bchrist the truth cometh pl 2nd\b/.test(norm(filename)) ||
      !/forefeast of the feast of lights/i.test(header) ||
      !lyricKey(header).includes('christthetruthcometh')) return false;
  return services.some(s => s.service === 'Vespers' && /forefeast of theophany/i.test(s.heading) &&
    serviceBlocks(s).some(b => /^doxasti[ck]on for the forefeast/i.test(b.title) &&
      /plagal second tone/i.test(b.text) && lyricKey(b.text).includes('christthetruthcometh') &&
      /\baposticha\b/i.test(s.raw.slice(s.raw.toLowerCase().indexOf('christ the truth cometh')))));
}

function commonCanon(filename,header) {
  const m=norm(filename).match(/\bkatavasiae? canon ([12]) (odes 1 8|ode 9)\b/);
  if (!m) return null;
  const date=explicitDate(header);
  if (!date) return null;
  const day=[date.day,date.month].map(n=>String(n).padStart(2,'0')).join('-');
  const entry=globalThis.FeastCalendar.calendar.find(f=>f.feast_day===day && f.commonTitle &&
    f.canonTones?.[m[1]] && norm(header).includes(norm(f.feast_name.split(' (')[0])));
  const ordinal=m[1]==='2'?'Second':'First';
  if (!entry || !norm(header).includes(ordinal.toLowerCase()+' ') || !/\bcanon\b/i.test(header)) return null;
  const title=entry.commonTitle;
  return {tone:entry.canonTones[m[1]],section:'Katavasia'+(m[2]==='ode 9'?'Ode9':'eOdes1to8')+ordinal,
    range:{month:date.month,feast_name:title,folder:day+'_to_'+entry.leave_taking+' '+title+' - Common hymns'}};
}

function catalogName(filename) {
  const m = filename.match(/^(\d{2}[AB]?) ([A-Za-z][A-Za-z0-9]*(?:\+[A-Za-z]+)?)-((?:(?:pl)?(?:1st|2nd|3rd(?:-grave)?|4th)-)+)([A-Za-z0-9]+)-(Orthros|Vespers|Common|DivineLiturgy)-(.+)\.pdf$/i);
  if (!m || !validFeastTitle(m[6])) return null;
  return {number:m[1],section:m[2],tone:m[3].slice(0,-1),code:m[4],service:m[5],title:m[6]};
}

function analyze(file,access,services,originalName=null) {
  const filename = originalName || path.basename(file);
  const base = extract(file);
  const ex = musicOCR(file,base,filename,access,services);
  const ocrHead = ex.ocrHeader || '';
  const ocrFooter = ex.ocrFooter || '';
  const originalHead = lines(base.text).slice(0,65).join(' ');
  const header = originalHead+' '+ocrHead;
  const catalog = catalogName(filename);
  const sec = catalog ? {...catalog,source:'nume structurat'} : sectionFrom(filename,base.text);
  if (sec.section==='Unknown' && ocrHead) Object.assign(sec,sectionFrom(filename,ocrHead));
  const doxa = !catalog && forefeastDoxa(filename,header,services);
  if (doxa) Object.assign(sec,{service:'Vespers',number:'02',section:'LihcDoxastikon',source:'antet si text Service-PDF'});
  const author = authorFrom(filename,header+' '+ocrFooter,access);
  const notes = [];
  if (ocrHead.trim() || ocrFooter.trim()) notes.push('OCR selectiv: '+[ocrHead.trim()?'antet':'',ocrFooter.trim()?'subsol':''].filter(Boolean).join(' + '));
  if (ex.ocrError) notes.push('OCR: '+ex.ocrError);
  if (ocrHead.trim() && ex.status !== 'PDFKit' && (tonesIn(ocrHead).length || explicitDate(ocrHead))) ex.status='OCR';
  let hymns = [];
  let tone = tonesIn(lines(ex.text).slice(0,35).join(' '))[0] || '?';
  if (tone === '?') { const ts=tonesIn(ocrHead); if(ts.length===1) tone=ts[0]; else if(ts.length>1) notes.push('OCR: glasuri multiple, verificare manuala.'); }
  if(tone==='?') { const t=filename.match(/(?:^|[-_])(pl[124](?:st|nd|th)|[1234](?:st|nd|rd|th))(?=[-_.]|$)/i); if(t) tone=t[1].toLowerCase(); }
  if (doxa) tone='pl2nd';
  if (sec.section==='PraisesApostichaDoxastikon' && /Mode\s+(?:Νη|Ni)(?=\s)/iu.test(originalHead+' ')) tone='pl4th';
  // The ordinal before Idiomelon specifies its position, not its mode.
  if (/^LihcIdiomelon/.test(sec.section) && !tonesIn(originalHead).length) tone='?';
  if (/^Lihc/.test(sec.section) && /\bMode\s+Ni\b/i.test(originalHead) && !tonesIn(originalHead).length) tone='pl4th';
  let multiTone = false;
  let feast = feastFrom(filename+' '+header);
  let feastSource = feast ? 'partitura' : 'neconfirmata';
  let general = !feast ? (matchMenaion(filename,ex.text,services) || matchMenaion(filename,ocrHead,services)) : null;
  const combined=combinedFeast(filename,header,services);
  if(combined)general=combined;
  // Reutilizare: data originala nu exclude o cantare confirmata in slujba.
  if(!general && sec.section!=='Unknown') {
    const hits=new Map();
    for(const svc of services.filter(s=>s.service===sec.service && s.date && validFeastTitle(s.heading))) {
      const g=combinedFeast(filename,header,services,svc);
      const labels=g?[g.hymnFeast]:[svc.heading];
      const stop=new Set('church theotokos righteous saint holy great martyr apostle bishop archbishop sunday tone jerusalem elevation'.split(' '));
      const key=x=>norm(x).replace(/\bconsecr(?:ation|aton|ate|ated|ating)?\b/g,'consecration');
      const evidence=key(filename+' '+header);
      const sectionKey=sec.section.replace(/(?:A|B)$/,'').toLowerCase();
      for(const label of labels){
        const words=key(label).split(' ').filter(w=>w.length>=5&&!stop.has(w));
        if(!words.some(w=>evidence.split(' ').includes(w)))continue;
        const confirmed=serviceBlocks(svc).some(b=>{
          const title=key(b.title);
          const moment=sectionKey==='apolytikion'?/\bapolytikion\b/.test(title):sectionFrom('',b.title).section.toLowerCase()===sectionKey;
          return moment && words.some(w=>title.split(' ').includes(w));
        });
        if(confirmed)hits.set(JSON.stringify([svc.date,svc.heading,label]),g||{date:svc.date,title:svc.heading,hymnFeast:label});
      }
    }
    if(hits.size===1){general=[...hits.values()][0];notes.push('Reutilizare confirmata prin titlul si momentul din Service-PDF; data originala nu limiteaza destinatia.');}
    else if(hits.size>1)notes.push('Reutilizare: mai multe servicii candidate; selectati serviciul curent.');
  }
  if(general){feast=general.hymnFeast||general.title;feastSource='data si titlu Service-PDF + partitura';}
  let category = 'Menaion';
  let matchedIncipit = null;

  if (/glory-at-the-aposticha-and-idiomelon-after-the-orthros-gospel/i.test(filename)) {
    notes.push('PDF compus: Aposticha Doxastikon + Idiomelon dupa Evanghelia Orthros; verificare manuala inainte de mutare.');
  }
  if (/^exapost-1125-katherine/i.test(filename)) {
    notes.push('PDF compus: Katherine, Mercurius si Leave-taking; verificati reutilizarea in mai multe slujbe.');
  }
  if (/^9th_ode-first_canon/i.test(filename)) notes.push('Canon Ode 9: First Canon.');
  if (/^9th_ode-second_canon/i.test(filename)) notes.push('Canon Ode 9: Second Canon.');
  // Exceptie: acest fisier nu este atribuit unei sectiuni prin inferenta.
  if (/^Theotokion-O_Lady_do_thou_receive\.pdf$/i.test(filename)) {
    Object.assign(sec,{service:'?',number:'??',section:'Unknown',source:'decizie confirmata'});
  }
  if (/^aposticha-1113-john_chrysostom\.pdf$/i.test(filename)) {
    author.code='JEM'; author.note='Fr John El Massih (confirmat)';
  }
  if (sec.section==='Apolytikion' && /\bkontakion\s+second mode\b/i.test(clean(ex.text)) && tone==='2nd') {
    hymns=['Apolytikion — 2nd','Kontakion — 2nd'];
    notes.push('PDF compus: pastram ambele cantari sub numele Apolytikionului.');
  }
  if (/^b5213\.pdf$/i.test(filename) && /apolytikion/i.test(header)) {
    Object.assign(sec,{service:'Vespers',number:'08',section:'Apolytikion',source:'PDF'});
    author.code='SA'; author.note="St Anthony's Monastery (sursa)";
    tone='pl4th';
    hymns=['Apolytikion — pl4th','Kontakion — pl2nd'];
    notes.push('PDF compus: pastram ambele cantari; glasul principal este pl4th.');
  }
  if (/st.john.chrysostom.lity.partial/i.test(filename)) {
    Object.assign(sec,{service:'Vespers',number:'04',section:'LitiaSticheras',source:'nume'});
    tone='?';
    hymns=['Litia Sticheras — 1st Idiomelon (By Anatolius)','Litia Doxastikon — glas neconfirmat'];
    notes.push('PDF compus: Litia Sticheras + Litia Doxastikon; separare ulterioara.');
  }
  
  // Confirmare manuala: doua cantari distincte, glasuri 3rd/2nd.
  if (/^exapost-1113-john_chrysostom\.pdf$/i.test(filename)) {
    Object.assign(sec,{service:'Orthros',number:'25',section:'Exaposteilarion'});
    tone='?';
    multiTone=true;
    hymns=['Exaposteilarion — 3rd','Exaposteilarion — 2nd'];
    notes.push('Glasuri multiple confirmate: campul tone este omis.');
  }
  // Detectam glasuri multiple numai cand apar explicit pe linii
  // diferite de titlu/sectiune; altfel marcam pentru verificare.
  if (!hymns.length) {
    const extractedLines = lines(ex.text).slice(0,65);
    const toneLines = extractedLines.filter(s => /\b(?:tone|mode|glas|plagal)\b/i.test(s));
    const detected = [...new Set(toneLines.flatMap(tonesIn))];
    if (detected.length > 1 && sec.section !== 'Apolytikion') {
      notes.push('Mai multe indicatii de glas ('+detected.join(', ')+'); verificati daca apartin unor cantari distincte.');
      // NU eliminam automat tone doar din mai multe mentiuni.
    }
    hymns=[`${sec.section} — ${tone}`];
  }
  // Daca avem cantarile separate explicit, putem omite tone.
  if (hymns.length>1 && sec.section!=='Apolytikion') {
    const found = [...new Set(hymns.flatMap(tonesIn))];
    if (found.length>1) multiTone=true;
  }
  if (sec.section==='LihcTheotokion' && /dogmatic/i.test(filename+' '+header)) {
    category='Octoichos (candidat)';
    feast=null; feastSource='cantare generala';
    notes.push('Dogmatic Theotokion general: NU atribuim automat Menaionului.');
  }
  const idiomelon = !multiTone && scoreIdiomelon(filename+' '+header, tone);
  if (idiomelon) notes.push("Idiomelon reutilizabil: incipit, glas si sarbatoare.");
  else if (/(?:prefestal|prefeast|forefeast)/i.test(filename)) notes.push('Forefeast: destinatie numai cu text confirmat in serviciu.');
  if (!idiomelon && sec.section==='Unknown') {
    category='NECONFIRMAT';
    notes.push('Sectiune Unknown: necesita verificare manuala.');
  }
  const canon = forefeastCanon(filename,header) || commonCanon(filename,header);
  let textual=null;
  if(!catalog && !canon && category==='Menaion' && sec.section!=='Unknown' && (!feast || general || /forefeast|prefeast|prefestal|stichera.on.lihc/i.test(filename))) {
    textual=textMatch(file,ex,sec,services);
    if (sec.section==='Kathismata' && textual && /^(theotokion|apolytikion|kontakion|praises|aposticha)\b/i.test(textual.title)) textual=null;
    if(textual){ const svc=textual.svc; general=combinedFeast(filename,header,services,svc)||(general && sameDate(general.date,svc.date)?general:{date:svc.date,title:svc.heading}); feast=general.hymnFeast||svc.heading; feastSource='text Service-PDF'; notes.push('Text confirmat: '+svc.name+' / '+textual.title+' / scor '+textual.score);
      const words={one:'1st',two:'2nd',three:'3rd',four:'4th',five:'pl1st',six:'pl2nd',seven:'pl3rd-grave',eight:'pl4th'}; const t=textual.title.match(/in tone (one|two|three|four|five|six|seven|eight)/i); if(t && tone==='?') {
        tone=words[t[1].toLowerCase()];
        if(hymns.length===1 && hymns[0]===sec.section+' — ?') hymns[0]=sec.section+' — '+tone;
      }
      if(sec.section==='LihcSticheras' && !general.feasts?.length && /^(?:also )?for /i.test(textual.title)) sec.section+=/^also /i.test(textual.title)?'B':'A';
    }
  }
  const candidateServices=services.filter(s => s.service===sec.service);
  const incipits = musicIncipits(filename,ex.text,sec.section);
  if (!feast && category==='Menaion' && incipits.length) {
    const matches=[];
    for (const svc of candidateServices) {
      if (!svc.feast) continue;
      for (const incipit of incipits) {
        if (hasIncipit(svc.text, incipit)) {
          matches.push({svc,incipit});
        }
      }
    }
    const uniqueFeasts=[...new Set(matches.map(x=>x.svc.feast))];
    if (uniqueFeasts.length===1) {
      feast=uniqueFeasts[0];
      feastSource='incipit Service-PDF';
      matchedIncipit=matches[0].incipit;
      notes.push('Incipit confirmat in '+matches.map(x=>x.svc.name).join('; ')+': "'+matchedIncipit+'".');
      notes.push('Cantarea poate fi folosita si la alte sarbatori.');
    } else if (uniqueFeasts.length>1) {
      notes.push('Incipit gasit la mai multe sarbatori: atribuire neconfirmata.');
    } else {
      notes.push('Incipit negasit in paginile extrase din Service-PDF; nu atribuim sarbatoarea.');
    }
  }
  const matched=[];
  for (const s of candidateServices) {
    if (feast && s.feast && feast!==s.feast) continue;
    // Potrivire prudenta: numele sarbatorii este confirmat in partitura
    // sau textul cantarii este suficient de specific.
    const words = norm(filename.replace(/\.pdf$/i,'')).split(' ').filter(w => w.length>=6 && !/^(orthros|vespers|theotokion|doxastikon|aposticha|praises|prokeimenon|chrysostom)$/.test(w));
    const titleMatch = words.some(w => norm(s.text).includes(w));
    if ((feast && s.feast===feast) || (titleMatch && s.feast)) matched.push(s);
  }
  if (!feast && category==='Menaion') {
    const choices=[...new Set(matched.map(s=>s.feast).filter(Boolean))];
    if (choices.length===1) {
      // Doar sugestie, nu identificare certa dintr-un titlu generic.
      notes.push('Posibila sarbatoare din Service-PDF: '+choices[0]+' (verificare manuala).');
    }
  }
  if (matched.length) notes.push('Service-PDF candidat: '+matched.map(s=>s.name).join('; '));
  if (!idiomelon && !feast && category==='Menaion') notes.push('Sarbatoarea NU este confirmata: nu alegem automat un folder Menaion.');
  if (category==='Menaion' && !feast) category='NECONFIRMAT';
  if (sec.section==='CanonOde9') {
    sec.section = /first.canon/i.test(filename) ? 'CanonOde9First' :
                  /second.canon/i.test(filename) ? 'CanonOde9Second' : 'CanonOde9';
  }
  if(general && sec.section==='Exaposteilarion' && /\b1st Exaposteilarion\b/i.test(ex.text) && /\b2nd Exaposteilarion\b/i.test(ex.text)){const ts=tonesIn(ex.text);if(ts.length>1){multiTone=true;hymns=ts.map(t=>'Exaposteilarion — '+t);sec.section='Exaposteilaria';}}
  // A structured score can name one of two commemorations in a single fixed folder.
  if (catalog && general && !general.hymnFeast) {
    const label = norm(catalog.title).replace(/^(?:st|saint) /,'');
    const parts = general.title.split(/\s+&\s+/);
    if (parts.length>1 && parts.every(x=>!permanentFeast(x)) &&
        parts.some(x=>norm(x).replace(/^(?:st|saint) /,'')===label) &&
        (' '+norm(originalHead)+' ').includes(' '+label+' ')) general.hymnFeast=catalog.title;
  }
  if(general && !general.hymnFeast && services.some(s=>sameDate(s.date,general.date)&&s.feasts?.length>1)){
    // Chant notation can split a saint's name across syllables. Use the matched service heading.
    const matchedDoxa = textual && /Doxastikon$/i.test(sec.section) &&
      /^doxasti[ck]on\b/i.test(textual.title) && sameDate(textual.svc.date,general.date);
    const resolved=combinedFeast(filename,matchedDoxa ? textual.title : header,services,textual?.svc);
    if(resolved){general=resolved;feast=resolved.hymnFeast;}
    else {category='NECONFIRMAT';notes.push('Sarbatoarea individuala sau data de utilizare neconfirmata.');}
  }
  // Identitate explicita a cantarii, nu doar titlul slujbei sau data.
  let range = permanentFeast(idiomelon ? idiomelon.feast : filename+' '+lines(base.text).slice(0,12).join(' ')+' '+ocrHead);
  if (doxa || (sec.section==='LihcSticheras' && /forefeast of theophany/i.test(originalHead))) {
    range=permanentFeast('Forefeast of Theophany');
  }
  // A joint title (saint + feast) does not establish a reusable feast-only score.
  const kathisma = sec.section==='Kathismata';
  const afterPart = kathisma && /after[ _-]?feast/i.test(filename) &&
    [...lines(base.text),...lines(ocrHead)].some(line=>/^for the after[ -]?feast$/i.test(line));
  const saintPart = kathisma && filename.match(/(?:^|[-_])(?:st|saint)[ ._-]*([a-z]{4,})(?:[-_.]|$)/i);
  const saint = saintPart && general?.title && norm(general.title).split(' ').includes(saintPart[1].toLowerCase()) &&
    norm(header).split(' ').includes(saintPart[1].toLowerCase());
  let mixed = range && [...lines(base.text).slice(0,4),...lines(ocrHead).slice(0,4)].some(line =>
    line.split(/[,;&]/).some(part => permanentFeast(part)?.folder===range.folder) &&
    line.split(/[,;&]/).some(part => /\b(?:martyr|saint|apostle|bishop)\b/i.test(part) && !permanentFeast(part)));
  if (mixed && saint && !afterPart) {
    mixed=false;
    range=null;
    category='Menaion';
    feast=general.title;
    feastSource='sfant confirmat in nume, antet si Service-PDF';
  } else if (mixed && afterPart && !saint && /^for the after[ -]?feast in tone /i.test(textual?.title || '')) {
    mixed=false;
    hymns=[sec.section+' — '+tone];
  } else if (mixed) {
    notes.push('Titlu mixt: sfant si praznic. Verificati continutul inainte de clasificare.');
    category='NECONFIRMAT';
    range=null;
  }
  if (range && (category==='Menaion' || category==='NECONFIRMAT') && (idiomelon || sec.section!=='Unknown')) {
    feast=range.feast_name; feastSource='identitate explicita: calendar permanent'; category='Menaion';
    notes.push('Folder permanent: '+range.folder);
  }
  // In a mixed fixed/variable service, use the individual fixed feast.
  if (!mixed && !range && sec.section !== 'Unknown') {
    const hits = new Map();
    const evidence = norm(filename+' '+lines(base.text).slice(0,12).join(' ')+' '+ocrHead).split(' ');
    for (const svc of services.filter(s=>s.service===sec.service && s.date && !/LITART|LITIA/i.test(s.name) && s.feasts?.some(f=>permanentFeast(f)))) {
      for (const label of svc.feasts.filter(f=>!permanentFeast(f))) {
        const words=norm(label).split(' ').filter(w=>w.length>=6 && !/^(enlightener|wonderworker|archbishop|apostle|martyr|theotokos|righteous)$/.test(w));
        if(words.some(w=>evidence.includes(w))) hits.set(JSON.stringify([svc.date,label]),{date:svc.date,title:label});
      }
    }
    if(hits.size===1){general=[...hits.values()][0];feast=general.title;category='Menaion';feastSource='individual fixed feast in Service-PDF';}
  }
  const sunday = !catalog && !mixed && sundayScore(header,sec,services);
  if (sunday) {
    general=sunday;
    range=null;
    category='Menaion';
    feast=sunday.hymnFeast;
    feastSource='interval tiparit si antet unic Orthros';
  }
  const date = explicitDate(header) || general?.date;
  const dayId = date && [date.day,date.month].map(n=>String(n).padStart(2,'0')).join('-');
  const after = catalog && dayId && /BothNow$/i.test(catalog.section)
    ? permanentFeast('Afterfeast of the '+catalog.title.replace(/^the /i,''),dayId,true) : null;
  if (after && !mixed && !range) {
    range=after;
    feast=after.feast_name;
    category='Menaion';
    feastSource='Both Now: titlu si data in perioada de dupa-praznuire';
  }
  if (canon && !mixed && !catalog) {
    range=canon.range;
    category='Menaion';
    feast=range.feast_name;
    feastSource='data si titlul praznicului, canon si ode';
    Object.assign(sec,{number:'24',section:canon.section,service:'Orthros',source:'nume si antet'});
    tone=canon.tone;
    hymns=[sec.section+' — '+tone];
  }
  if (catalog) {
    Object.assign(sec,{number:catalog.number,section:catalog.section,service:catalog.service,source:'nume structurat'});
    Object.assign(author,{code:catalog.code,note:'nume structurat'});
    tone=catalog.tone;
    multiTone=/-(?:pl)?[1-4]/.test(tone);
    hymns=[sec.section+' — '+tone];
  }
  if (!catalog && sec.section==='Apolytikion' && /^b\d+\.pdf$/i.test(filename)) {
    const full=extract(file,true);
    const parts=lines(full.text).filter(line=>!/^\d+$/.test(line));
    const group=[];
    for (let i=0;i<parts.length;i++) {
      if (!/^(Apolytikion|Kontakion)$/i.test(parts[i])) continue;
      const mode=tonesIn(parts[i+1])[0];
      if (mode) group.push({name:parts[i],mode});
    }
    if (group.length>=4 && group.filter(x=>/^Kontakion$/i.test(x.name)).length>=2 &&
        group.filter(x=>/^Apolytikion$/i.test(x.name)).length>=2) {
      hymns=group.map(x=>x.name+' — '+x.mode);
      tone=[...new Set(group.map(x=>x.mode))].join('-');
      multiTone=new Set(group.map(x=>x.mode)).size>1;
      Object.assign(sec,{section:'Apolytikia+Kontakia',service:'Common',source:'PDF integral'});
      notes.push('PDF compus: '+group.length+' imnuri. Pastram toate paginile.');
    }
  }
  const feastLabel = feast || 'Feast-UNCONFIRMED';
  const tonePart = multiTone && sec.section!=='Apolytikia+Kontakia'?'':`-${tone}`;
  // Exceptie confirmata: PDF-ul Katherine contine trei exaposteilaria;
  // pastram fisierul integral si folosim un nume neutru pentru grup.
  const reusable = idiomelon && feast === idiomelon.feast && category === 'Menaion';
  const proposed = catalog ? filename : reusable
    ? `${idiomelon.incipit}-${tone}-${author.code}-${feast}.pdf`
    : /^exapost-1125-katherine\.pdf$/i.test(filename)
    ? `25 Exaposteilaria-3rd-AA-Orthros-St Katherine.pdf`
    : `${sec.number} ${sec.section}${tonePart}-${author.code}-${sec.service}-${safe(feastLabel)}.pdf`;
  const root = access==='Public'?'Byzantine Music/EnglishByzantineMusic':'MyPrivateEnglishMusic';
  let destination = `${root}/${category}`;
  if (category==='Menaion' && feast) {
    // Data/folderul zilei se confirma ulterior; nu inventam nume de folder.
    const feastServices = services.filter(s=>s.feast===feast && s.service===sec.service);
    const nov13 = feast==='St John Chrysostom' && feastServices.some(s=>sameDate(s.date,{month:11,day:13}));
    const guriaFeast = 'Martyrs Guria, Shamuna and Habib the Deacon of Edessa';
    const nov15 = feast === guriaFeast && (
      /(?:^|[^0-9])1115(?:[^0-9]|$)/i.test(filename) ||
      /november[\s._-]*15|nov[\s._-]*15|15th/i.test(filename) ||
      feastServices.some(s => sameDate(s.date,{month:11,day:15}))
    );
    const pdfHeader = norm(lines(ex.text).slice(0,12).join(' ')+' '+ocrHead);
    const datedNov22 = /\bnovember 22(nd)?\b/.test(pdfHeader);
    const datedNov21 = /\bnovember 21(st)?\b/.test(pdfHeader) ||
      (/(?:^|[^0-9])1121(?:[^0-9]|$)/.test(filename) &&
       /(?:entry|entrance)[-_ ](?:of[-_ ](?:the[-_ ])?)?theotokos|theotokos[-_ ](?:entry|entrance)/i.test(filename));
    if (range && feast===range.feast_name) {
      destination += '/'+String((range.month+3)%12+1).padStart(2,'0')+' '+MONTHS[range.month-1]+'/'+range.folder;
    } else if (feast==='After-feast of the Entrance of the Theotokos' && datedNov22) {
      destination += '/03 November/22 Sunday Tone 8, After-feast of the Entrance of the Theotokos';
    } else if (feast==='Entrance of the Theotokos into the Temple' && datedNov21) {
      destination += '/03 November/21 Entrance of the Theotokos into the Temple';
    } else if (feast==='Great-martyr Katherine the all-wise of Alexandria' &&
               (/\b1125\b|\bnov[ ._-]*25\b/i.test(filename) || /\bnovember 25(th)?\b/.test(pdfHeader))) {
      destination += '/03 November/25 Great-martyr Katherine the all-wise of Alexandria';
      notes.push('Verificati numele exact al folderului Google Drive pentru 25 noiembrie.');
    } else if (general) {
      const folder=existingMenaion(access,general.date,general.title);
      if(folder){destination += '/'+folder.relative;notes.push(folder.exists?'Folder existent verificat':'Folder propus din antet Service-PDF; confirmati in preview.');}
      else destination += '/[folder ambiguu]';
    } else if (nov13) {
      destination += '/03 November/13 John Chrysostom, archbishop of Constantinople';
    } else if (nov15) {
      destination += '/03 November/15 Sunday Tone 7, Martyrs Guria, Shamuna and Habib the Deacon of Edessa';
    } else {
      destination += '/[luna si ziua de verificat]';
      notes.push('Folderul Menaion necesita verificarea datei liturgice.');
    }
  }
  if (category==='Octoichos (candidat)') destination=`${root}/Octoichos [DE CONFIRMAT]`;
  return {mixed:!!mixed,reusable:!!reusable,textual:!!textual,access,filename,ex,sec,author,feast,feastSource,matchedIncipit,hymns,tone,multiTone,notes,proposed,destination};
}
// LIVE LOCAL: analiza v5 ramane sursa propunerilor. Niciun upload.
// Exceptie stricta: doua Canoane Ode 9, 21 Nov, fara text PDFKit.
// Acceptam numai metadatele explicite din nume; glasul ramane '?'.
function filenameOnlyCanonConfirmed(r) {
  return r.access === 'Public' &&
    /^9th_Ode-(?:First|Second)_Canon-Entry-Theotokos-1121-CK-WNBN\.pdf$/i.test(r.filename) &&
    r.ex.status === 'PDFKit: fara text' &&
    r.feast === 'Entrance of the Theotokos into the Temple' &&
    r.sec.service === 'Orthros' &&
    /^CanonOde9(?:First|Second)$/.test(r.sec.section) &&
    r.author.code === 'CK' && r.tone === '?' &&
    r.destination.endsWith('/03 November/21 Entrance of the Theotokos into the Temple');
}
function localTarget(r) {
  if (/lihc.*sticheras.*doxastikon/i.test(r.filename)) return null;
  if (/glory-at-the-aposticha-and-idiomelon-after-the-orthros-gospel/i.test(r.filename)) return null;
  if (/(?:prefestal|prefeast|forefeast)/i.test(r.filename) && !r.textual && !permanentFeast(r.feast)) return null;
  const prefix = r.access === 'Public'
    ? 'Byzantine Music/EnglishByzantineMusic/'
    : 'MyPrivateEnglishMusic/';
  if (!r.destination.startsWith(prefix)) return null;
  const relative = r.destination.slice(prefix.length);
  if (!relative.startsWith('Menaion/')) return null;
  if (/\[|\]|NECONFIRMAT|UNCONFIRMED|DE CONFIRMAT/i.test(relative)) return null;
  if (!validFeastTitle(r.feast) || (!r.reusable && (r.sec.service === '?' || r.sec.section === 'Unknown'))) return null;
  if ((!r.reusable && r.sec.number === '??') || (!['PDFKit','OCR'].includes(r.ex.status) && !filenameOnlyCanonConfirmed(r))) return null;
  if (/UNCONFIRMED|NECONFIRMAT|\?|\[|\]/i.test(r.proposed.replace(/-\?-/g, '-'))) return null;
  const segments = relative.split('/');
  if (segments.some(x => !x || x === '.' || x === '..')) return null;
  const base = path.resolve(ROOT, 'Processed', r.access);
  const dest = path.resolve(base, ...segments, r.proposed);
  if (!dest.startsWith(base + path.sep)) return null;
  return dest;
}
const MANIFEST_PATH = path.join(ROOT, 'Music-PDF', '_rename-manifest.json');
function readManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) return [];
  const records = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  if (!Array.isArray(records)) throw new Error('Manifest invalid: ' + MANIFEST_PATH);
  return records;
}
function saveManifest(records) {
  const temp = MANIFEST_PATH + '.tmp-' + process.pid;
  fs.writeFileSync(temp, JSON.stringify(records, null, 2) + '\n', {flag:'wx'});
  fs.renameSync(temp, MANIFEST_PATH);
}
async function confirmAction(prompt) {
  if (!process.stdin.isTTY) {
    console.error('Este necesar Terminal interactiv.');
    process.exitCode=2; return false;
  }
  const rl=readline.createInterface({input:process.stdin,output:process.stdout});
  let answer;
  try { answer=await new Promise(resolve=>rl.question(prompt,resolve)); }
  finally {rl.close();}
  return answer.trim()==='LIVE LOCAL';
}
async function renameOnly(plan, manifest) {
  const reserved=new Set();
  const eligible=[];
  for (const p of plan.filter(x=>!x.reason)) {
    const target=path.join(path.dirname(p.source),path.basename(p.target));
    if (target===p.source) {
      console.log('DEJA DENUMIT:',path.basename(p.source));
      continue;
    }
    if (fs.existsSync(target) || reserved.has(target)) {
      console.log('SKIP RENAME:',path.basename(p.source),'— destinatie ocupata');
      continue;
    }
    reserved.add(target);
    eligible.push({p,target});
  }
  console.log('\n========== PLAN RENAME ONLY ==========');
  for (const {p,target} of eligible) console.log('RENAME:',p.source,'=>',target);
  console.log('Redenumiri propuse:',eligible.length,'; fara mutare, fara Google Drive.');
  if (!eligible.length) return;
  if (!await confirmAction('Scrie exact LIVE LOCAL pentru redenumire: ')) {
    console.log('Anulat.'); return;
  }
  const logs=path.join(ROOT,'Processed','_logs');
  fs.mkdirSync(logs,{recursive:true});
  const logFile=path.join(logs,'rename-only-'+new Date().toISOString().replace(/[:.]/g,'-')+'.jsonl');
  let done=0, failed=0;
  for (const {p,target} of eligible) {
    try {
      if (!fs.existsSync(p.source) || fs.existsSync(target)) throw new Error('Sursa lipseste sau numele exista');
      const sha256=fingerprint(p.source);
      // Mutare atomica in acelasi director, fara suprascriere.
      fs.linkSync(p.source,target);
      try {fs.unlinkSync(p.source);}
      catch(e) {fs.unlinkSync(target);throw e;}
      const record={source:p.source,renamed:target,finalTarget:p.target,sha256,result:{...p.result,filename:path.basename(target)},time:new Date().toISOString()};
      const old=manifest.findIndex(m=>m.renamed===p.source);
      if(old>=0){record.source=manifest[old].source; manifest.splice(old,1);}
      delete record.result.manifestRecord; delete record.result.actualSource;
      manifest.push(record);
      saveManifest(manifest);
      fs.appendFileSync(logFile,JSON.stringify({status:'RENAMED',...record})+'\n');
      console.log('REDENUMIT:',path.basename(p.source),'=>',path.basename(target));
      done++;
    } catch(e) {
      failed++;
      fs.appendFileSync(logFile,JSON.stringify({status:'ERROR',source:p.source,target,error:e.message})+'\n');
      console.error('EROARE RENAME:',path.basename(p.source),e.message);
    }
  }
  console.log(`\nRENAME: ${done} reusite; ${failed} erori; jurnal: ${logFile}`);
}
function fingerprint(file) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    let n;
    while ((n = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0)
      hash.update(buffer.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}
function buildPlan(results) {
  const plan = [];
  const reserved = new Set();
  for (const r of results) {
    const source = r.actualSource || path.join(ROOT, 'Music-PDF', r.access, r.filename);
    const target = localTarget(r);
    let reason = '';
    if (!target) {
      const rdest = r.destination;
      const checks = [];
      if (r.mixed) checks.push('titlu mixt: sfant si praznic');
      const prefix = r.access === 'Public' ? 'Byzantine Music/EnglishByzantineMusic/' : 'MyPrivateEnglishMusic/';
      const rel = rdest.startsWith(prefix) ? rdest.slice(prefix.length) : '';
      if (!rdest.startsWith(prefix)) checks.push('prefix destinatie');
      if (!rel.startsWith('Menaion/')) checks.push('categorie Menaion');
      if (/\[|\]|NECONFIRMAT|UNCONFIRMED|DE CONFIRMAT/i.test(rel)) checks.push('folder neconfirmat');
      if (!r.feast) checks.push('sarbatoare');
      if (r.sec.service === '?' || r.sec.section === 'Unknown' || r.sec.number === '??') checks.push('moment liturgic');
      if (!['PDFKit','OCR'].includes(r.ex.status) && !filenameOnlyCanonConfirmed(r)) checks.push('extragere PDF: '+r.ex.status);
      if (/UNCONFIRMED|NECONFIRMAT|\?|\[|\]/i.test(r.proposed.replace(/-\?-/g, '-'))) checks.push('nume neconfirmat');
      if (/glory-at-the-aposticha-and-idiomelon-after-the-orthros-gospel/i.test(r.filename)) checks.push('PDF compus: verificare manuala');
      reason = 'clasificare/destinatie neconfirmata' + (checks.length ? ' [' + checks.join('; ') + ']' : ' [verificare suplimentara]');
    }
    else if (reserved.has(target)) reason = 'doua partituri propun acelasi nume';
    else if (fs.existsSync(target)) reason = 'destinatia exista deja';
    else if (!fs.existsSync(source)) reason = 'sursa lipseste';
    if (target) reserved.add(target);
    plan.push({source, target, reason, result:r, fromManifest:!!r.manifestRecord});
  }
  return plan;
}
async function applyPlan(plan,manifest) {
  const eligible = plan.filter(p => !p.reason);
  if (!eligible.length) { console.log('Nicio mutare eligibila.'); return; }
  if (!process.stdin.isTTY) {
    console.error('LIVE necesita Terminal interactiv (nu redirectiona stdin).');
    process.exitCode = 2;
    return;
  }
  console.log('\nATENTIE: --apply va MUTA fisierele eligibile din Music-PDF in Processed.');
  console.log('Nu se modifica Google Drive. Fisierele neconfirmate raman in Inbox.');
  const rl = readline.createInterface({input: process.stdin, output: process.stdout});
  let confirmation;
  try {
    confirmation = await new Promise(resolve => {
      rl.question('Scrie exact LIVE LOCAL pentru confirmare: ', resolve);
      rl.once('close', () => resolve(''));
    });
  } finally {
    rl.close();
  }
  if (confirmation.trim() !== 'LIVE LOCAL') {
    console.log('Anulat. Niciun fisier modificat.'); return;
  }
  const logs = path.join(ROOT, 'Processed', '_logs');
  fs.mkdirSync(logs, {recursive:true});
  const logFile = path.join(logs, 'live-local-' + new Date().toISOString().replace(/[:.]/g,'-') + '.jsonl');
  let moved=0, failed=0;
  for (const p of eligible) {
    try {
      // Revalidam chiar inainte de mutare, evitam suprascrierea.
      if (!fs.existsSync(p.source) || fs.existsSync(p.target))
        throw new Error('Sursa lipseste sau destinatia exista');
      const sha256 = fingerprint(p.source);
      fs.mkdirSync(path.dirname(p.target), {recursive:true});
      // Exclusivitate: hard-link + unlink evita suprascrierea si
      // functioneaza pentru Inbox/Processed aflate pe acelasi volum.
      fs.linkSync(p.source, p.target);
      try { fs.unlinkSync(p.source); }
      catch (e) { fs.unlinkSync(p.target); throw e; }
      const record = {time:new Date().toISOString(), status:'MOVED', source:p.source, target:p.target, sha256,
        description:{feast:p.result.feast,service:p.result.sec.service,section:p.result.sec.section,
          hymns:p.result.hymns,notes:p.result.notes,author:p.result.author.code}};
      fs.appendFileSync(logFile, JSON.stringify(record)+'\n');
      if (p.fromManifest) {
        const idx=manifest.findIndex(m=>m.renamed===p.source);
        if (idx>=0) {manifest.splice(idx,1);saveManifest(manifest);}
      }
      console.log('MUTAT:',p.result.filename,'=>',p.target);
      moved++;
    } catch(e) {
      failed++;
      fs.appendFileSync(logFile,JSON.stringify({time:new Date().toISOString(),status:'ERROR',source:p.source,target:p.target,error:e.message})+'\n');
      console.error('EROARE:',p.result.filename,e.message);
    }
  }
  console.log(`\nLIVE: mutate ${moved}; erori ${failed}; jurnal: ${logFile}`);
}
async function main() {
  console.log(`\n========== BYZMUSIC — MUSIC LIVE LOCAL v${VERSION} (preview implicit) ==========`);
  const apply = process.argv.includes('--apply');
  const rename = process.argv.includes('--rename-only');
  if (apply && rename) throw new Error('Alege numai --apply sau --rename-only');
  const manifest=readManifest();
  console.log(apply ? 'LIVE LOCAL cerut — mutare doar dupa confirmare.' : rename ? 'RENAME ONLY cerut — fara mutare.' : 'PREVIEW implicit — fara modificari.');
  console.log('Fara upload Google Drive.\n');
  const services=serviceDocuments();
  console.log('SERVICE-PDF:');
  if (!services.length) console.log('  Nu au fost gasite PDF-uri de slujba.');
  for (const s of services) console.log(`  ${s.name} | ${s.service||'?'} | ${s.feast||'feast neconfirmat'} | ${s.status}`);
  const results=[];
  for (const access of ['Public','Restricted']) {
    const dir=path.join(ROOT,'Music-PDF',access);
    if (!fs.existsSync(dir)) {console.log('Folder lipsa:',dir);continue;}
    const alreadyRenamed=new Map(manifest.map(m=>[m.renamed,m]));
    for (const name of fs.readdirSync(dir).filter(n=>/\.pdf$/i.test(n)).sort()) {
      const file=path.join(dir,name), m=alreadyRenamed.get(file);
      if(m){
        if(path.dirname(m.source)!==dir || fingerprint(file)!==m.sha256) continue;
        const r=analyze(file,access,services,path.basename(m.source));
        r.actualSource=file; r.manifestRecord=m; results.push(r);
      } else results.push(analyze(file,access,services));
    }
  }
  // A/B numai pentru pozitii distincte 07 in aceeasi sarbatoare.
  for (const item of results) {
    if (catalogName(item.filename) || item.sec.service!=='Vespers'||item.sec.number!=='07'||!item.feast) continue;
    const otherSection=item.sec.section==='ApostichaDoxastikon'?'ApostichaTheotokion':'ApostichaDoxastikon';
    if (results.some(x=>x!==item && x.feast===item.feast && x.sec.section===otherSection)) {
      const letter=item.sec.section==='ApostichaDoxastikon'?'A':'B';
      item.proposed=item.proposed.replace(/^07 /,`07${letter} `);
    }
  }
  for (const r of results) {
    console.log('\n------------------------------------------------');
    console.log('Folder:       ',r.access);
    console.log('Original:     ',r.filename);
    console.log('Propus:       ',r.proposed);
    console.log('Destinatie:   ',r.destination);
    console.log('Sectiune din: ',r.sec.source);
    console.log('Text extras:  ',r.ex.engine||r.ex.status);
    console.log('Autor/sursa:  ',`${r.author.code} (${r.author.note})`);
    console.log('Description:');
    console.log('  Feast: '+(r.feast||'NECONFIRMAT'));
    console.log('  Feast source: '+r.feastSource);
    console.log('  Service: '+r.sec.service);
    console.log('  Section: '+r.sec.section);
    console.log('  Contains:');
    r.hymns.forEach((h,i)=>console.log(`    ${i+1}. ${h}`));
    r.notes.forEach(n=>console.log('  NOTE: '+n));
    if (r.ex.error) console.log('  ERROR: '+r.ex.error);
  }
  console.log(`\nTotal PDF-uri muzicale: ${results.length + manifest.filter(m=>fs.existsSync(m.renamed)&&!results.some(r=>r.actualSource===m.renamed)).length}`);
  const plan = buildPlan(results);
  // Fisiere redenumite anterior: folosim clasificarea validata in manifest,
  // nu incercam sa deducem din nou sarbatoarea din numele normalizat.
  for (const m of manifest) {
    if (!fs.existsSync(m.renamed) || plan.some(p=>p.source===m.renamed)) continue;
    const original=plan.findIndex(p=>p.source===m.source);
    if (original>=0) plan.splice(original,1);
    const valid=path.dirname(m.renamed)===path.dirname(m.source) &&
      path.basename(m.renamed)===path.basename(m.finalTarget) &&
      fs.existsSync(m.renamed) && fingerprint(m.renamed)===m.sha256;
    plan.push({source:m.renamed,target:m.finalTarget,
      reason:valid ? (fs.existsSync(m.finalTarget)?'destinatia exista deja':'') : 'manifest/hash neconfirmat',
      result:m.result,fromManifest:true});
  }
  console.log('\n========== PLAN LIVE LOCAL ==========');
  for (const p of plan) console.log((p.reason ? 'SKIP' : 'READY') + ': ' + p.result.filename +
    (p.reason ? ' — ' + p.reason : ' => ' + p.target));
  console.log(`READY: ${plan.filter(p=>!p.reason).length}; SKIP: ${plan.filter(p=>p.reason).length}`);
  if (rename) await renameOnly(plan,manifest);
  else if (apply) await applyPlan(plan,manifest);
  else console.log('PREVIEW ONLY — foloseste --apply pentru executare cu confirmare.\n');
}
module.exports = { sectionFrom, forefeastCanon, sundayScore, forefeastDoxa, serviceDate, serviceType, serviceHeading, serviceDocuments };
if (require.main === module) main().catch(err => { console.error('EROARE FATALA:', err); process.exitCode = 1; });
