/**
 * Digital kvalitet-, HMS- og personalbok for frimurerloger.
 * Kapitlene følger internkontrollforskriftens åtte krav og Ordenens
 * organisering. Teksten er HMS Novas egen og kopierer ikke håndboken.
 */

export interface LodgeHandbookSection {
  title: string;
  legalRef: string;
  content: string;
  moduleLink?: string | null;
}

const book = (html: string) => `<div data-handbok="frimurerloge">${html}</div>`;

export const FRIMURERLOGE_HANDBOOK: Record<string, LodgeHandbookSection> = {
  "ks-prosesser": {
    title: "Innføring av det systematiske arbeidet",
    legalRef: "AML § 3-1, IK-HMS § 5",
    moduleLink: "/dashboard/annual-hms-plan",
    content: book(`<h3>Fire steg</h3>
<p>Ordførende Mester, eller annen ansvarlig leder, tar initiativ til helse-, miljø- og sikkerhetsarbeidet i {{bedriftsnavn}}. Arbeidet tilpasses lokal risiko, aktiviteter og størrelse. ISO-sertifisering er ikke et krav.</p>
<ol>
  <li><strong>Igangsette</strong> — informere, sette mål og fordele ansvar</li>
  <li><strong>Kartlegge</strong> — farer, eksisterende rutiner og hvilke lover som gjelder</li>
  <li><strong>Planlegge</strong> — tiltak med ansvarlig og frist</li>
  <li><strong>Følge opp</strong> — gjennomføre, rette feil og gjennomgå systemet minst årlig</li>
</ol>
<p>Kartlegging og plan skjer sammen med nærmeste medarbeidere, for eksempel Deputert Mester, delegerte mestere og 1.-menn.</p>`),
  },
  "ks-policy": {
    title: "Formål og mål",
    legalRef: "IK-HMS § 5 nr. 4, AML § 3-1",
    moduleLink: "/dashboard/goals",
    content: book(`<h3>Formål</h3>
<p>{{bedriftsnavn}} skal oppfylle helse-, miljø- og sikkerhetslovgivningen og ta vare på dem som deltar i logens arbeid og dem som arbeider i huset.</p>
<h3>Skriftlige mål</h3>
<p>Ordførende Mester fastsetter målene sammen med dem som er berørt. Målene skal være konkrete. Et eksempel er at skader og ulykker ikke skal forekomme. Årets mål skrives i målstyringen og gjennomgås minst én gang i året.</p>`),
  },
  "ks-kunder": {
    title: "Brødre, gjester og ansatte i huset",
    legalRef: "AML § 4-1, IK-HMS § 5",
    moduleLink: null,
    content: book(`<h3>Hvem systemet gjelder</h3>
<p>Systemet gjelder logens egne aktiviteter og arbeidet som utføres i lokalene: møter, kjøkken, servering, renhold, vaktmester og innleid vedlikehold.</p>
<p>Feil og mangler som kan skade noen, meldes som avvik. Det gjelder enten den som oppdager forholdet er ansatt, innleid eller har et tillitsverv.</p>`),
  },
  "ks-leverandor": {
    title: "Innleie og oppdragstakere",
    legalRef: "AML § 2-2",
    moduleLink: "/dashboard/leverandorer",
    content: book(`<h3>Krav ved innleie</h3>
<p>Når {{bedriftsnavn}} leier inn firma til vedlikehold, kjøkken, renhold eller annen tjeneste, kreves det at firmaet har et HMS-system i bruk. Innleide og selvstendige oppdragstakere skal ha et fullt forsvarlig arbeidsmiljø, jf. AML § 2-2.</p>
<h3>Bekreftelse</h3>
<p>Logen kan dokumentere at den selv arbeider systematisk, og at oppdragstakeren gjør det samme. Bekreftelsen lagres under dokumenter. Ordenen kan be om å se systemet.</p>`),
  },
  s1: {
    title: "Mål for helse, miljø og sikkerhet",
    legalRef: "IK-HMS § 5 nr. 4",
    moduleLink: "/dashboard/goals",
    content: book(`<h3>Krav 4 — skriftlige mål</h3>
<p>Målene for {{bedriftsnavn}} skal foreligge skriftlig. Ordførende Mester fastsetter dem sammen med embedsverket og eventuelle ansatte. Det kan settes ett overordnet mål og mer konkrete mål for kjøkken, drift eller renhold.</p>
<p>Målene tas med i den årlige gjennomgangen. Nye mål for året skrives i målstyringen, ikke bare i denne teksten.</p>`),
  },
  s2: {
    title: "Ansvar, oppgaver og myndighet",
    legalRef: "IK-HMS § 5 nr. 5, AML § 3-1 og § 3-5",
    moduleLink: "/dashboard/organisasjonskart",
    content: book(`<h3>Krav 5 — hvem som har ansvaret</h3>
<p><strong>{{dagligLeder}}</strong> er Ordførende Mester eller annen ansvarlig leder. Vedkommende har det overordnede ansvaret for systematisk HMS-arbeid og skal ha opplæring i det, jf. AML § 3-5. Ansvaret kan ikke overlates bort. Gjennomføring kan delegeres.</p>
<ul>
  <li><strong>HMS-ansvarlig</strong> ({{hmsAnsvarlig}}) følger opp systemet</li>
  <li><strong>Fungerende CM</strong> leder evakuering og annen akutthåndtering under møte</li>
  <li><strong>Husinspektør og driftsansvarlig</strong> følger huset der flere loger holder til</li>
  <li><strong>Restauratør, kokk, servering, renhold og vaktmester</strong> utfører arbeidet sitt etter instruks</li>
</ul>
<p>Navn og stedfortreder står i organisasjonskartet. Der logen har arbeidstakere, vurderes verneombud etter AML § 6-1. Verneombud kan unnlates bare når vilkårene for en annen ordning er oppfylt.</p>`),
  },
  s2b: {
    title: "Medvirkning",
    legalRef: "IK-HMS § 5 nr. 3, AML § 2-3 og § 7-1",
    moduleLink: "/dashboard/meetings",
    content: book(`<h3>Krav 3 — bruke kunnskapen i logen</h3>
<p>Ordførende Mester kartlegger og følger opp sammen med Deputert Mester, delegerte mestere og 1.-menn. Ansatte har plikt til å medvirke, jf. AML § 2-3. Logen skal gi dem informasjon og en reell mulighet til å si fra.</p>
<ul>
  <li>Engere kollegiemøte holdes to ganger i året, med HMS-ansvarlig til stede</li>
  <li>Østenkollegiet holdes etter logens egen møteplan</li>
  <li>Det skrives referat fra møtene der HMS behandles</li>
  <li>Tiltak fra møtene legges i handlingsplanen</li>
</ul>
<p>Arbeidsmiljøutvalg kreves når vilkårene i AML § 7-1 er oppfylt. De fleste loger kommer ikke dit. Da brukes kollegiemøtet og den løpende dialogen med de ansatte.</p>`),
  },
  s2c: {
    title: "Lover og forskrifter",
    legalRef: "IK-HMS § 5 nr. 1",
    moduleLink: "/dashboard/juridisk-register",
    content: book(`<h3>Krav 1 — oversikten skal finnes</h3>
<p>{{bedriftsnavn}} skal ha en oppdatert oversikt over helse-, miljø- og sikkerhetskravene som gjelder logen, og hvilke som er særlig viktige. Oversikten skal ligge hos Ordførende Mester eller den som har fått HMS-oppfølgingen.</p>
<ul>
  <li>Arbeidsmiljøloven</li>
  <li>Internkontrollforskriften</li>
  <li>Forskrift om organisering, ledelse og medvirkning</li>
  <li>Arbeidsplassforskriften og forskrift om utførelse av arbeid</li>
  <li>Brann- og eksplosjonsvernloven og forskrift om brannforebygging</li>
  <li>El-tilsynsloven</li>
</ul>
<p>Der det lages eller serveres mat, kommer også næringsmiddelreglene. Der det serveres alkohol, kommer alkoholloven. Oversikten gjennomgås årlig. Bedriftshelsetjeneste vurderes etter forskrift om organisering, ledelse og medvirkning § 13-1, ut fra næring og risiko. Den er ikke automatisk.</p>`),
  },
  s3: {
    title: "Risikovurdering og tiltak",
    legalRef: "IK-HMS § 5 nr. 6, AML § 3-1",
    moduleLink: "/dashboard/risks",
    content: book(`<h3>Krav 6 — kartlegge og redusere risiko</h3>
<p>Ordførende Mester sørger for at farer i {{bedriftsnavn}} blir vurdert. Vurderingen tilpasses logen. Liten aktivitet kan vurderes enklere enn et hus med kjøkken, ansatte og mange til stede. Ny vurdering gjøres ved ombygging, ny organisering eller endret arbeid, og ellers minst årlig.</p>
<p>Spørsmålene som skal besvares, er: Hva kan gå galt? Hvor sannsynlig er det? Hvilken skade kan det gi? Er tiltakene nok? Hva gjør vi hvis det likevel skjer?</p>
<p>Handlingsplanen skal si hva som skal gjøres, hvem som gjør det, og når. Ordførende Mester er ansvarlig for at fristene holdes. HMS-ansvarlig og de som berøres, deltar. Farlige kjemikalier skal ha sikkerhetsdatablad, jf. AML § 4-5.</p>`),
  },
  s4: {
    title: "Avvik, skader og retting",
    legalRef: "IK-HMS § 5 nr. 7, AML § 2-3 og § 5-2",
    moduleLink: "/dashboard/incidents",
    content: book(`<h3>Krav 7 — oppdage, rette og hindre gjentakelse</h3>
<p>{{bedriftsnavn}} skal ha en skriftlig måte å melde feil og mangler på, hvem som mottar dem, og hvordan de følges opp. Hensikten er å hindre at det samme skjer igjen.</p>
<ol>
  <li>Forholdet meldes når det oppdages</li>
  <li>Umiddelbar fare stanses</li>
  <li>Ordførende Mester og HMS-ansvarlig vurderer saken</li>
  <li>Tiltak får ansvarlig og frist</li>
  <li>Saken lukkes når tiltaket er gjort</li>
</ol>
<p>Alvorlig personskade og dødsfall varsles straks til Arbeidstilsynet og politiet, jf. AML § 5-2. Skriftlig bekreftelse sendes senest dagen etter. Alvorlig ulykke og brann med elektrisk årsak meldes også til det lokale el-tilsynet.</p>`),
  },
  s5: {
    title: "Kunnskap og opplæring",
    legalRef: "IK-HMS § 5 nr. 2, AML § 3-2 og § 3-5",
    moduleLink: "/dashboard/training",
    content: book(`<h3>Krav 2 — de som har et ansvar, skal kunne oppgaven</h3>
<p>Ordførende Mester skal ha gjennomført opplæring i HMS-arbeid, jf. AML § 3-5. Dokumentasjonen oppbevares i logen.</p>
<p>Østenkollegiet, 1.-menn og andre med HMS-oppgaver skal kjenne internkontrollen og få vite om endringer. Ansatte og andre som utfører arbeid, skal ha den opplæringen oppgaven krever, jf. AML § 3-2. Det gjelder også fare ved alenearbeid, kjemikalier, kjøkken og ergonomi.</p>
<p>Opplæringsplanen sier hva som gjennomgås, når, og hvem som er ansvarlig. Den vurderes hvert år. Gjennomført opplæring signeres eller registreres. Innleide firma skal ha eget HMS-system.</p>`),
  },
  s6: {
    title: "Arbeid i loge og ordenshus",
    legalRef: "AML § 4-1 og § 4-4, IK-HMS § 5",
    moduleLink: "/dashboard/rutiner",
    content: book(`<h3>Arbeidet som faktisk gjøres</h3>
<p>Rutinene tilpasses {{bedriftsnavn}}. Det som er vanlig, er møter i logesalen, kjøkken og servering, renhold, vaktmesterarbeid og innleid vedlikehold.</p>
<ul>
  <li>Orden og renhold har en navngitt ansvarlig</li>
  <li>Arbeidsutstyr vedlikeholdes. Serviceavtale brukes der den finnes</li>
  <li>Vedlikehold som ikke er vanlig kontorarbeid, planlegges før start. Elektrisk arbeid utføres av registrert installatør</li>
  <li>Alenearbeid for vaktmester og renhold vurderes særskilt</li>
</ul>
<p>Der mat lages eller serveres, følges næringsmiddelreglene i IK-mat. Det gjelder ikke loger uten kjøkkenvirksomhet.</p>`),
  },
  s7: {
    title: "Brann, elektrisk anlegg og hjertestarter",
    legalRef: "Forskrift om brannforebygging, el-tilsynsloven, AML § 4-2",
    moduleLink: "/dashboard/fire-drills",
    content: book(`<h3>Beredskap i egne lokaler</h3>
<p>Fungerende CM er operativ leder hvis det brenner eller skjer noe uforutsett under møte. Brannansvarlig sørger for at slokkeutstyr og varslere kontrolleres årlig.</p>
<ul>
  <li>Rømningsveier skal være frie og merket. Lager skal ikke sperre nødutgang</li>
  <li>El-kontroll av egne lokaler avtales årlig med installatør, sammen med husinspektør eller drift der huset er felles</li>
  <li>Hjertestarter kontrolleres og brukerne øves to ganger i året</li>
  <li>Førstehjelpsutstyr skal være på plass</li>
</ul>`),
  },
  s8: {
    title: "Vernerunde",
    legalRef: "IK-HMS § 5 nr. 6 og nr. 7",
    moduleLink: "/dashboard/inspections",
    content: book(`<h3>Minst én vernerunde i året</h3>
<p>{{bedriftsnavn}} gjennomfører vernerunde minst én gang i året, og oftere når det trengs. Ordførende Mester og HMS-ansvarlig deltar. Husinspektør, driftsansvarlig og CM deltar der de er berørt.</p>
<p>Runden dekker lokalenes egnethet, renhold, vedlikehold, ergonomi, lys, luft, støy, lagring, kjemikalier, avfall, rømning og førstehjelp. Hvert funn får tiltak, frist og ansvarlig.</p>`),
  },
  s9: {
    title: "Årlig gjennomgang av internkontrollen",
    legalRef: "IK-HMS § 5 nr. 8",
    moduleLink: "/dashboard/management-reviews",
    content: book(`<h3>Krav 8 — se at systemet virker</h3>
<p>{{bedriftsnavn}} gjennomgår helse-, miljø- og sikkerhetsarbeidet minst én gang i året. Ordførende Mester og HMS-ansvarlig deltar, sammen med CM, husinspektør og driftsansvarlig der de finnes.</p>
<p>Gjennomgangen vurderer mål, avvik, risiko, opplæring, vernerunde og om rutinene fortsatt passer. Det som må endres, legges i handlingsplanen.</p>`),
  },
  s10: {
    title: "Dokumentene skal være tilgjengelige",
    legalRef: "IK-HMS § 5 nr. 1 og nr. 2",
    moduleLink: "/dashboard/documents",
    content: book(`<h3>Hvor det skriftlige ligger</h3>
<p>Det som internkontrollforskriften krever skriftlig — mål, organisering, risikovurdering, avviksrutine og årlig gjennomgang — skal kunne vises frem. Lovoversikten ligger hos Ordførende Mester eller HMS-ansvarlig.</p>
<p>Gjeldende håndbok, rutiner og risikovurdering ligger i systemet. Lokal tilpasning gjøres i logen. Felles krav fra et ordenshus kan være låst, mens lokale forhold kan endres.</p>`),
  },
  s11: {
    title: "Fysisk og psykososialt arbeidsmiljø",
    legalRef: "AML § 4-1, § 4-3 og § 4-4",
    moduleLink: "/dashboard/wellbeing",
    content: book(`<h3>Arbeidsplassen</h3>
<p>Vernerunden vurderer om bord, stol og annet utstyr passer den som arbeider der, og om lys, luft, temperatur, orden og støy er tilfredsstillende.</p>
<h3>Psykososialt arbeidsmiljø</h3>
<p>{{bedriftsnavn}} skal vurdere forhold som kan påvirke psykisk helse, jf. AML § 4-3. Det skal finnes en kjent måte å melde trakassering på. Regler for rus skal være kjent for dem de gjelder. Funn følges opp med tiltak, ansvarlig og frist.</p>`),
  },
  s11b: {
    title: "Varsling av kritikkverdige forhold",
    legalRef: "AML kapittel 2 A",
    moduleLink: "/dashboard/whistleblowing",
    content: book(`<h3>Varsling</h3>
<p>Arbeidstaker i {{bedriftsnavn}} kan varsle om kritikkverdige forhold, jf. arbeidsmiljøloven kapittel 2 A. Det kan være brudd på lov, fare for liv og helse eller et uforsvarlig arbeidsmiljø.</p>
<p>Varsel kan gis til Ordførende Mester, HMS-ansvarlig eller verneombud der det er valgt. Gjengjeldelse er forbudt. Varsler behandles konfidensielt. Identiteten deles bare når det er nødvendig for å behandle saken forsvarlig.</p>`),
  },
  s12: {
    title: "Kjemikalier og avfall",
    legalRef: "AML § 4-5, forurensningsloven",
    moduleLink: "/dashboard/chemicals",
    content: book(`<h3>Stoffkartotek</h3>
<p>Farlige stoffer i renhold og på kjøkken skal stå i stoffkartoteket med sikkerhetsdatablad på norsk, jf. AML § 4-5. De oppbevares forsvarlig og i originalemballasje. De som bruker stoffene, skal ha opplæring. Databladene skal også finnes der stoffene brukes.</p>
<h3>Avfall</h3>
<p>Avfall sorteres etter den lokale ordningen. Farlig avfall leveres til godkjent mottak. Søl og utslipp meldes som avvik.</p>`),
  },
  s13: {
    title: "HMS-årshjul",
    legalRef: "IK-HMS § 5 nr. 6, nr. 7 og nr. 8",
    moduleLink: "/dashboard/annual-hms-plan",
    content: book(`<h3>Faste oppgaver</h3>
<table>
  <tr><th>Oppgave</th><th>Når</th><th>Ansvarlig</th></tr>
  <tr><td>Risikovurdering</td><td>Årlig</td><td>Ordførende Mester</td></tr>
  <tr><td>Vernerunde</td><td>Minst én gang i året</td><td>Ordførende Mester</td></tr>
  <tr><td>Engere kollegiemøte</td><td>To ganger i året</td><td>Ordførende Mester</td></tr>
  <tr><td>Gjennomgang av internkontrollen</td><td>Årlig</td><td>Ordførende Mester og HMS-ansvarlig</td></tr>
  <tr><td>Lover og forskrifter</td><td>Årlig</td><td>Ordførende Mester og HMS-ansvarlig</td></tr>
  <tr><td>Avvik</td><td>Når de oppstår</td><td>Ordførende Mester og HMS-ansvarlig</td></tr>
  <tr><td>El-kontroll</td><td>Årlig</td><td>Ordførende Mester, sammen med installatør</td></tr>
  <tr><td>Brannslokkeutstyr og varslere</td><td>Årlig</td><td>Brannansvarlig</td></tr>
  <tr><td>Hjertestarter</td><td>To ganger i året</td><td>Ordførende Mester</td></tr>
  <tr><td>Opplæring i HMS-rutinene</td><td>Minst årlig, og ved endring</td><td>HMS-ansvarlig</td></tr>
</table>
<p>Husinspektør og driftsansvarlig deltar der flere loger deler hus. Aktivitetene hukes av i årshjulet.</p>`),
  },
  s14: {
    title: "Oppfølging av systemet",
    legalRef: "IK-HMS § 5 nr. 8",
    moduleLink: "/dashboard/management-reviews",
    content: book(`<h3>Sjekk ved den årlige gjennomgangen</h3>
<ul>
  <li>Er målene skriftlige og fortsatt riktige?</li>
  <li>Stemmer organisasjonskartet?</li>
  <li>Er risikovurderingen oppdatert etter lokale forhold?</li>
  <li>Er avvik fulgt opp?</li>
  <li>Er opplæringen til Ordførende Mester og de berørte dokumentert?</li>
  <li>Er vernerunde, brannutstyr og el-kontroll gjort?</li>
</ul>
<p>Ordenen kan i tillegg følge opp HMS-arbeidet ved visitasjon. Det er Ordenens egen oppfølging og kommer i tillegg til den årlige gjennomgangen loven krever.</p>`),
  },
  s15: {
    title: "Rutiner logen skal ha",
    legalRef: "IK-HMS § 5",
    moduleLink: "/dashboard/rutiner",
    content: book(`<h3>Minimum</h3>
<p>{{bedriftsnavn}} skal ha disse rutinene, og slå av det som ikke finnes lokalt:</p>
<ul>
  <li>Mål for helse, miljø og sikkerhet</li>
  <li>Fordeling av ansvar</li>
  <li>Risikovurdering og handlingsplan</li>
  <li>Vernerunde</li>
  <li>Avvik</li>
  <li>Opplæring</li>
  <li>Brann, rømning og hjertestarter</li>
  <li>El-anlegg</li>
  <li>Stoffkartotek, der det brukes farlige stoffer</li>
  <li>Varsling og trakassering, der det er arbeidstakere</li>
  <li>Innleie</li>
</ul>
<p>Rutinene gjennomgås minst årlig. De berørte skal kjenne dem.</p>`),
  },
  "hr-arbeidsforhold": {
    title: "Ansatte, frivillige og arbeidsavtale",
    legalRef: "AML § 14-5 og § 14-6",
    moduleLink: "/dashboard/onboarding",
    content: book(`<h3>Hvem som er arbeidstaker</h3>
<p>Tillitsverv i logen gjør ikke i seg selv en broder til arbeidstaker. Vaktmester, restauratør, kokk, renholder og servitør som er ansatt, er arbeidstakere. De skal ha skriftlig arbeidsavtale senest sju dager etter at arbeidet starter, jf. AML § 14-5. Avtalen skal inneholde opplysningene i AML § 14-6.</p>
<p>Frivillig innsats som ikke er et ansettelsesforhold, føres ikke som ansettelse. Personen skal likevel få den instruksjonen oppgaven krever, og arbeidet skal være forsvarlig.</p>
<p>Nye ansatte får gjennomgang av risiko, brann, varsling og rutinene som gjelder stillingen før de arbeider alene.</p>`),
  },
  "hr-arbeidstid": {
    title: "Arbeidstid for ansatte",
    legalRef: "AML kapittel 10",
    moduleLink: "/dashboard/time-registration",
    content: book(`<h3>Arbeidstidsloven gjelder de ansatte</h3>
<p>Arbeidstiden til ansatte i {{bedriftsnavn}} følger arbeidsavtalen og arbeidsmiljøloven kapittel 10. Alminnelig arbeidstid er som hovedregel høyst 9 timer i døgnet og 40 timer i uken, jf. AML § 10-4. Pause og daglig fri følger AML § 10-8 og § 10-9.</p>
<p>Overtid skal være pålagt når det er et særlig og tidsavgrenset behov, jf. AML § 10-6. Kjøkken og servering på kveld vurderes mot reglene om arbeidstid. Møter for brødre som ikke er ansatte, er ikke arbeidstid.</p>`),
  },
  "hr-ferie": {
    title: "Ferie for ansatte",
    legalRef: "Ferieloven § 5 og § 6",
    moduleLink: "/dashboard/fravaer",
    content: book(`<h3>Ferie</h3>
<p>Ansatte i {{bedriftsnavn}} har rett til ferie og feriepenger etter ferieloven. Hovedferie avtales etter drøfting, jf. ferieloven § 6. Frivillige uten ansettelse har ikke ferierett etter ferieloven.</p>`),
  },
  "hr-sykefravaer": {
    title: "Sykefravær for ansatte",
    legalRef: "AML § 4-6, folketrygdloven § 8-7",
    moduleLink: "/dashboard/fravaer",
    content: book(`<h3>Sykefravær</h3>
<p>Ansatt som er syk, varsler leder så tidlig som mulig. Egenmelding brukes innenfor folketrygdloven § 8-7. Arbeidsgiver skal følge opp og tilrettelegge så langt det er mulig, jf. AML § 4-6. Oppfølgingsplan skal som hovedregel være klar når fraværet har vart i fire uker.</p>
<p>Helseopplysninger behandles med begrenset tilgang, jf. GDPR artikkel 9.</p>`),
  },
  "hr-permisjon": {
    title: "Permisjon for ansatte",
    legalRef: "AML kapittel 12",
    moduleLink: "/dashboard/fravaer",
    content: book(`<h3>Permisjon</h3>
<p>Ansatte har de permisjonsrettene som følger av arbeidsmiljøloven kapittel 12, blant annet ved svangerskap, fødsel, omsorg for barn og pleie av nærstående, når vilkårene er oppfylt. Søknaden behandles av leder.</p>`),
  },
  "hr-kompetanse": {
    title: "Opplæring i stillingen",
    legalRef: "AML § 3-2 og § 3-5",
    moduleLink: "/dashboard/training",
    content: book(`<h3>Det stillingen krever</h3>
<p>Ordførende Mester skal ha HMS-opplæring, jf. AML § 3-5. Ansatte skal ha opplæring for sitt arbeid, jf. AML § 3-2. Kokk og servering som lager mat, skal ha opplæring i mattrygghet. Den som bruker farlige kjemikalier, skal kjenne stoffkartoteket. Den som skal bruke hjertestarter, skal ha øvd.</p>`),
  },
  "hr-personvern": {
    title: "Personopplysninger",
    legalRef: "GDPR artikkel 5, 6 og 9",
    moduleLink: null,
    content: book(`<h3>Ansatte og tillitsvalgte</h3>
<p>{{bedriftsnavn}} er behandlingsansvarlig for personopplysninger om ansatte. Opplysningene brukes til arbeidsforhold og lovpålagt HMS-arbeid, jf. GDPR artikkel 6. Helse og varsling behandles med streng tilgang, jf. artikkel 9.</p>
<p>Oversikt over pårørende, som brukes ved ulykke, begrenses til det som trengs. Medlemsopplysninger i Ordenen er et eget formål og skal ikke blandes inn i personalmappen uten et selvstendig grunnlag.</p>`),
  },
  "hr-opphor": {
    title: "Når ansettelsen avsluttes",
    legalRef: "AML § 15-3, § 15-4, § 15-7 og § 15-15",
    moduleLink: "/dashboard/onboarding",
    content: book(`<h3>Opphør</h3>
<p>Oppsigelse av en ansatt skal være skriftlig og saklig, jf. AML § 15-4 og § 15-7. Frister følger AML § 15-3 og arbeidsavtalen. Den som slutter, har krav på sluttattest, jf. AML § 15-15.</p>
<p>Nøkler, koder og tilgang stenges når arbeidet opphører. Personopplysninger som ikke lenger trengs, slettes, jf. GDPR artikkel 17. Det som må oppbevares etter regnskap eller HMS-regler, beholdes til fristen er ute.</p>`),
  },
};

export function isFrimurerlogeIndustry(industry: string | null | undefined): boolean {
  const key = industry?.trim().toLowerCase() ?? "";
  return key === "frimurerloge" || key === "frimurer" || key === "dnfo";
}

export function lodgeHandbookSection(
  sectionKey: string,
  industry: string | null | undefined,
): LodgeHandbookSection | null {
  if (!isFrimurerlogeIndustry(industry)) return null;
  return FRIMURERLOGE_HANDBOOK[sectionKey] ?? null;
}

const AUTOMATIC_DRAFT_MARKERS = [
  "<h4>Mål i logen</h4>",
  "<h4>Organisering i loge og ordenshus</h4>",
  "<h4>Medvirkning i logen</h4>",
  "<h4>Lover som er særlig aktuelle for loge og ordenshus</h4>",
  "<h4>Opplæring i logen</h4>",
  "<h4>Brann, el og hjertestarter</h4>",
  "<h4>Vernerunde</h4>",
  "<h4>Årlig gjennomgang</h4>",
  "<h4>Psykososialt arbeidsmiljø</h4>",
  "skal drive sin virksomhet slik at hensynet til ansattes helse",
  "har det overordnede ansvaret for HMS i",
  "legger til rette for at ansatte aktivt medvirker",
  "er av særlig viktighet for",
  "gjennomfører systematiske risikovurderinger",
  "Avvik er ethvert brudd på krav",
  "har tilstrekkelig kompetanse til å utføre arbeidet sikkert",
  "SJA gjennomføres før arbeid med vesentlig risiko",
  "har etablert brannvernorganisering",
  "Vernerunder gjennomføres systematisk",
  "gjennomføres for å evaluere og forbedre internkontrollen",
  "All HMS-dokumentasjon i",
  "Kartlegging av fysisk arbeidsmiljø gjennomføres som del av risikovurderinger",
  "har rett til å varsle om kritikkverdige forhold",
  "skal drive virksomheten med minst mulig belastning",
  "Følgende aktiviteter planlegges gjennom året",
  "gjennomfører intern revisjon for å verifisere",
  "har etablert følgende styrende rutiner",
  "fastsetter prosessene som trengs i styringssystemet",
  "skal levere produkter og tjenester som oppfyller avtalte krav",
  "hvordan kunder kan melde feil",
  "Varer og tjenester som påvirker kvaliteten",
  "Alle som arbeider i",
  "Arbeidstiden i",
  "har rett til ferie etter ferieloven",
  "Ved sykdom skal den ansatte varsle leder",
  "følger arbeidsmiljølovens kapittel 12 om permisjon",
  "får nødvendig opplæring til å utføre arbeidet trygt",
  "er behandlingsansvarlig for personopplysninger om ansatte",
  "Oppsigelse skal skje skriftlig",
  "Bedriftens overordnede HMS-policy",
  "Daglig leder, HMS-ansvarlig, verneombud",
];

/** Automatisk standardtekst kan byttes. Tekst logen selv har skrevet, beholdes. */
export function isReplaceableLodgeDraft(content: string): boolean {
  if (content.includes('data-handbok="frimurerloge"')) return false;
  return AUTOMATIC_DRAFT_MARKERS.some((marker) => content.includes(marker));
}
