import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Mail, Phone } from "lucide-react";
import { AI_ADDON_NET_MONTHLY_NOK } from "@/lib/ai-addon";

export const metadata: Metadata = {
  title: "Bruksvilkår | Terms of Service | HMS Nova AS",
  description:
    "Les bruksvilkårene for HMS Nova. Informasjon om priser, betaling, oppsigelse, brukerens plikter, ansvarsbegrensning og dine rettigheter som kunde hos HMS Nova AS.",
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: "https://hmsnova.no/vilkar",
  },
};

export default function VilkarPage() {
  const lastUpdated = "24. desember 2026";

  return (
    <div className="bg-gradient-to-b from-background to-muted/20">
      <div className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="text-center mb-12">
          <Badge variant="default" className="mb-6">
            <FileText className="h-3 w-3 mr-2" />
            Bruksvilkår
          </Badge>
          <h1 className="text-5xl md:text-6xl font-bold mb-6">
            Bruksvilkår
          </h1>
          <p className="text-xl text-muted-foreground">
            Vilkår for bruk av HMS Nova og tjenester fra HMS Nova AS
          </p>
          <p className="text-sm text-muted-foreground mt-4">
            Sist oppdatert: {lastUpdated}
          </p>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>1. Avtaleparter og aksept</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Disse bruksvilkårene ("Vilkårene") gjelder mellom <strong>HMS Nova AS</strong> (org.nr. kommer), 
                ("Vi", "Oss", "Vår") og deg som bruker av HMS Nova ("Du", "Deg", "Din", "Kunden").
              </p>
              <p className="text-muted-foreground">
                Ved å registrere deg, opprette en konto eller bruke HMS Nova, aksepterer du disse Vilkårene 
                i sin helhet. Hvis du ikke aksepterer Vilkårene, må du ikke bruke tjenesten.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Tjenestebeskrivelse</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                HMS Nova er en skybasert programvare (SaaS) for HMS-styring, dokumenthåndtering, 
                risikovurdering, avvikshåndtering, opplæringssporing og andre HMS-relaterte funksjoner.
              </p>
              
              <div>
                <h4 className="font-semibold mb-2">2.1 Tjenesten inkluderer:</h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                  <li>Tilgang til HMS Nova-plattformen via nettleser</li>
                  <li>Lagring av data i sikre skysystemer</li>
                  <li>Automatiske oppdateringer og forbedringer</li>
                  <li>Kundesupport via e-post og telefon</li>
                  <li>Integrasjon med tredjepartstjenester (BHT, kursleverandører)</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">2.2 Tjenesten inkluderer IKKE:</h4>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                  <li>Juridisk eller HMS-faglig rådgivning (dette må søkes hos kvalifiserte konsulenter)</li>
                  <li>Garanti for at systemet oppfyller alle spesifikke bransjekrav</li>
                  <li>Garanti for ISO-sertifisering eller compliance med spesifikke standarder</li>
                  <li>Tilpasset utvikling eller spesialfunksjoner uten særskilt avtale</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-2">2.3 Løpende oppgradering</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova er en skybasert tjeneste som utvikles fortløpende for å følge norsk lov og forskrift
                  (arbeidsmiljøloven, internkontrollforskriften m.m.), tilsynspraksis og relevante ISO-standarder.
                  Menyer, skjermbilder, feltplassering, betegnelser og rapportlayout kan endres. Funksjoner kan
                  flyttes, slås sammen eller få nytt navn. Slike endringer er ikke mangel, og gir ikke grunnlag
                  for å hevde at tjenesten «ikke er lovlig», så lenge tilsvarende verktøy for systematisk HMS-arbeid
                  fortsatt finnes. Du som kunde er ansvarlig for virksomhetens eget lovpålagte HMS-arbeid.
                  Vesentlig fjerning av kjernefunksjon uten tilsvarende erstatning varsles, og gir da rett til
                  oppsigelse, jf. abonnementsavtalen § 5.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>3. Priser og betaling</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">3.1 Abonnementspriser</h4>
                <p className="text-sm text-muted-foreground mb-2">
                  HMS Nova tilbys med følgende prismodell:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                  <li><strong>12 mnd binding:</strong> 300 kr/mnd + mva (3 600 kr/år + mva)</li>
                  <li><strong>Valgfritt AI-tillegg:</strong> {AI_ADDON_NET_MONTHLY_NOK} kr/mnd + mva. Alltid av som standard. Aktiveres av administrator under Innstillinger. Slås av med en gang; ingen refusjon for inneværende måned.</li>
                </ul>
                <p className="text-sm text-muted-foreground mt-2">
                  Alle planer inkluderer ubegrenset antall brukere.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">3.2 Fakturering</h4>
                <p className="text-sm text-muted-foreground">
                  Faktura sendes ved aktivering av abonnement med 14 dagers betalingsfrist. 
                  For årsabonnement faktureres årlig forskuddsvis. For månedsabonnement faktureres månedlig.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">3.3 Forsinket betaling</h4>
                <p className="text-sm text-muted-foreground">
                  Ved forsinket betaling beregnes forsinkelsesrente i henhold til lov om renter ved forsinket betaling. 
                  Hvis faktura ikke betales innen fristen, kan tilgangen til HMS Nova stenges inntil betaling er mottatt.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">3.4 Prisendringer</h4>
                <p className="text-sm text-muted-foreground">
                  Vi forbeholder oss retten til å endre priser med 30 dagers skriftlig varsel. 
                  Eksisterende kunder vil ikke påvirkes av prisøkninger før ved neste fornyelse.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>4. Oppsigelse og avtaletid</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">4.1 Løpende avtale</h4>
                <p className="text-sm text-muted-foreground">
                  Årsabonnement løper i 12 måneder og fornyes automatisk med mindre det sies opp senest 
                  30 dager før utløp. Månedsabonnement løper måned for måned uten bindingstid.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">4.2 Oppsigelse fra kunde</h4>
                <p className="text-sm text-muted-foreground">
                  Du kan si opp abonnementet når som helst ved å sende e-post til{" "}
                  <a href="mailto:post@hmsnova.no" className="text-primary hover:underline">post@hmsnova.no</a>. 
                  Oppsigelsen trer i kraft ved utløpet av gjeldende faktureringsperiode. 
                  Ingen refusjon for allerede betalt periode.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">4.3 Oppsigelse fra HMS Nova AS</h4>
                <p className="text-sm text-muted-foreground">
                  Vi kan si opp avtalen med 30 dagers varsel hvis du bryter Vilkårene, ikke betaler fakturaer, 
                  eller hvis vi velger å avslutte tjenesten. Ved oppsigelse fra vår side vil du få refundert 
                  forholdsmessig del av betalt abonnement.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">4.4 Data ved oppsigelse</h4>
                <p className="text-sm text-muted-foreground">
                  Ved oppsigelse har du 30 dager på å eksportere dine data. Etter dette slettes alle data i 
                  henhold til vår personvernerklæring, med unntak av data vi er lovpålagt å beholde (f.eks. fakturaer).
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>5. Brukerens plikter og ansvar</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">Som bruker forplikter du deg til å:</p>

              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Oppgi korrekte opplysninger ved registrering</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Holde påloggingsinformasjon konfidensiell og ikke dele med uvedkommende</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Ikke misbruke tjenesten til ulovlig aktivitet, spam, virus eller skadelig kode</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Ikke forsøke å få uautorisert tilgang til andres data eller systemet</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Ikke laste opp innhold som bryter norsk lov, opphavsrett eller andre rettigheter</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Ta egne sikkerhetskopier av kritiske data</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-semibold min-w-[20px]">•</span>
                  <span>Bruke tjenesten i tråd med gjeldende lover og forskrifter</span>
                </li>
              </ul>

              <div className="mt-4 p-4 bg-destructive/5 border border-destructive/20 rounded-lg">
                <p className="text-sm font-semibold text-destructive">
                  Brudd på disse forpliktelsene kan føre til umiddelbar stenging av konto uten refusjon.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>6. Våre plikter og ansvar</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">6.1 Tilgjengelighet</h4>
                <p className="text-sm text-muted-foreground">
                  Vi skal tilstrebe at HMS Nova er tilgjengelig 99,5 % av tiden (beregnet per måned), 
                  unntatt planlagt vedlikehold som varsles minst 24 timer i forveien. Ved henvendelser til 
                  support gjelder følgende mål for responstid og løsningstid:
                </p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="py-2 pr-4 font-semibold">Kategori</th>
                        <th className="py-2 pr-4 font-semibold">Responstid</th>
                        <th className="py-2 font-semibold">Løsningstid</th>
                      </tr>
                    </thead>
                    <tbody className="text-muted-foreground">
                      <tr className="border-b border-border/60">
                        <td className="py-2 pr-4">Kritisk feil (system utilgjengelig)</td>
                        <td className="py-2 pr-4">&lt; 2 timer</td>
                        <td className="py-2">&lt; 8 timer</td>
                      </tr>
                      <tr className="border-b border-border/60">
                        <td className="py-2 pr-4">Høy alvorlighet (kjernefunksjoner rammet)</td>
                        <td className="py-2 pr-4">&lt; 4 timer</td>
                        <td className="py-2">&lt; 24 timer</td>
                      </tr>
                      <tr>
                        <td className="py-2 pr-4">Vanlig henvendelse</td>
                        <td className="py-2 pr-4">Neste virkedag</td>
                        <td className="py-2">3 virkedager</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="font-semibold mb-2">6.2 Sikkerhet</h4>
                <p className="text-sm text-muted-foreground">
                  Vi implementerer rimelige tekniske og organisatoriske sikkerhetstiltak for å beskytte dine data, 
                  men kan ikke garantere 100% sikkerhet mot alle trusler.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">6.3 Backup</h4>
                <p className="text-sm text-muted-foreground">
                  Vi tar daglige sikkerhetskopier av alle data, men anbefaler at du også tar egne kopier av 
                  kritiske dokumenter.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">6.4 Support</h4>
                <p className="text-sm text-muted-foreground">
                  Vi tilbyr kundesupport på norsk via e-post og telefon i normal arbeidstid (08:00-16:00, man-fre). 
                  Vi skal svare på henvendelser innen 2 virkedager.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>7. Ansvarsbegrensning</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">7.1 "Som den er"-basis</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova leveres "som den er" uten garantier av noen art, verken uttrykkelige eller underforståtte. 
                  Vi garanterer ikke at tjenesten er feilfri, avbruddsfri eller oppfyller alle dine spesifikke behov.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">7.2 Kontinuerlig utvikling og avvik</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova er under kontinuerlig utvikling for å møte kravene i ISO-standarder (ISO 9001, ISO 45001, 
                  ISO 14001, ISO 27001, ISO 31000 m.fl.), norsk lovgivning og beste praksis innen HMS. 
                  På grunn av dette:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground mt-2">
                  <li>Funksjoner, tekst og grensesnitt kan avvike fra beskrivelser på nettsiden, i markedsføringsmateriell eller tidligere versjoner</li>
                  <li>Menyer og funksjoner kan flyttes, slås sammen eller få nytt navn. Det er ikke mangel at noe ligger et annet sted enn tidligere</li>
                  <li>Ordlyd, terminologi og dokumentmaler kan oppdateres for å reflektere gjeldende standarder og lovkrav</li>
                  <li>ISO-støtte er veiledende og erstatter ikke profesjonell revisjonsbistand. Du er selv ansvarlig for virksomhetens lovpålagte HMS-arbeid</li>
                </ul>
                <p className="text-sm text-muted-foreground mt-2">
                  Markedsføringsmateriell og produktbeskrivelser er veiledende og kan avvike fra den faktiske 
                  tjenesten. Vi tilstreber å holde informasjonen oppdatert, men kan ikke garantere at alle 
                  beskrivelser til enhver tid er fullstendig korrekte.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">7.3 ISO-standarder og compliance</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova er utviklet med støtte for ISO-standarder som en veiledende funksjon. 
                  Bruk av HMS Nova gir ingen garanti for sertifisering eller compliance med spesifikke standarder. 
                  Ansvaret for å oppnå og opprettholde sertifiseringer ligger hos kunden. 
                  Vi anbefaler at du søker profesjonell rådgivning for sertifiseringsprosesser.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">7.4 Begrenset erstatning</h4>
                <p className="text-sm text-muted-foreground">
                  Vårt totale erstatningsansvar overfor deg er begrenset til det du har betalt for tjenesten 
                  i de siste 12 månedene. Vi er ikke ansvarlige for indirekte tap, tapt fortjeneste, tap av data, 
                  eller andre konsekvenstap.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">7.5 Tredjepartstjenester</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova kan integreres med tredjepartstjenester. Sertifiserte kurs leveres av KKS AS.
                  Bedriftshelsetjeneste leveres av Dr.Dropin, ikke av HMS Nova. Vi er ikke ansvarlige for tredjepartstjenesters funksjoner, tilgjengelighet eller kvalitet.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">7.6 Force majeure</h4>
                <p className="text-sm text-muted-foreground">
                  Vi er ikke ansvarlige for forsinkelser eller manglende oppfyllelse av våre forpliktelser 
                  som skyldes forhold utenfor vår kontroll (naturkatastrofer, krig, streik, 
                  myndighetspålegg, nettverkssvikt hos leverandører, osv.).
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>8. Immaterielle rettigheter</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">8.1 Våre rettigheter</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova, inkludert programvare, design, tekst, grafikk, logo og annet innhold, 
                  er beskyttet av opphavsrett og andre immaterielle rettigheter som eies av HMS Nova AS. 
                  Du får kun en begrenset, ikke-eksklusiv, ikke-overførbar lisens til å bruke tjenesten.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">8.2 Dine rettigheter</h4>
                <p className="text-sm text-muted-foreground">
                  Du beholder full eiendomsrett til alle data, dokumenter og innhold du laster opp til HMS Nova. 
                  Ved å bruke tjenesten gir du oss en begrenset lisens til å lagre, behandle og vise dette 
                  innholdet som nødvendig for å levere tjenesten.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">8.3 Anonymisert bransjestatistikk</h4>
                <p className="text-sm text-muted-foreground">
                  HMS Nova samler inn og aggregerer anonymiserte HMS-data pa tvers av alle kunder for a 
                  generere bransjestatistikk, benchmarks og trendanalyser. Disse dataene brukes til:
                </p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground mt-2">
                  <li>A gi deg sammenligning mot bransjesnittet (benchmark)</li>
                  <li>A forbedre tjenesten og identifisere bransjespesifikke risikoer</li>
                  <li>A publisere anonymiserte bransjerapporter (HMS Nova Safety Intelligence)</li>
                </ul>
                <p className="text-sm text-muted-foreground mt-2">
                  <strong>Anonymisering:</strong> All data aggregeres med k-anonymity (minimum 5 bedrifter per 
                  bransjegruppe). Ingen enkeltstaaende bedrift, person eller hendelse kan identifiseres i 
                  rapportene. Bedriftsnavn, organisasjonsnummer og personopplysninger er aldri inkludert.
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  <strong>Rettslig grunnlag:</strong> Sammenstilling og anonymisering bygger på
                  GDPR art. 6.1.f. Når dataene er reelt anonymisert, er de ikke lenger personopplysninger.
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  <strong>Reservasjon:</strong> Du kan nar som helst reservere din bedrift mot deltakelse i 
                  bransjestatistikken via Innstillinger &gt; Statistikk i HMS Nova-dashboardet.
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  <strong>Bransjemønstre:</strong> Bidrag til anonymiserte mønstre for AI-forslag er
                  frivillig og av som standard. Bare strukturerte felt brukes, aldri fritekst eller
                  saker fra enkeltvirksomheter. Du slår dette av og på under Innstillinger &gt; Statistikk.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">8.4 Tilbakemelding</h4>
                <p className="text-sm text-muted-foreground">
                  Hvis du gir oss tilbakemeldinger, forslag eller ideer til forbedring av HMS Nova, 
                  kan vi fritt bruke disse uten forpliktelser overfor deg.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">8.5 Kundens navn og logo</h4>
                <p className="text-sm text-muted-foreground">
                  Når bedriften godtar abonnementsavtalen, gir den HMS Nova en begrenset rett til å
                  vise bedriftens navn og logo for å fortelle at bedriften bruker Nova. Bruken skal
                  angi et kundeforhold. Den skal ikke fremstilles som partnerskap, samarbeid,
                  sponsorat eller godkjenning av bedriftens virksomhet, jf. markedsføringsloven
                  §§ 25 og 26.
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  Uten samtykke kan andres varemerke ikke brukes i reklame, jf. varemerkeloven § 4.
                  Unntaket i varemerkeloven § 5 gir ikke rett til å bruke kundens logo i egen
                  markedsføring. Dersom logoen er et åndsverk, omfatter samtykket også nødvendig
                  bruksrett etter åndsverkloven §§ 2 og 3. Logoen kan tilpasses i størrelse og
                  gjengis i gråtoner, uten at kjennetegnet endres, jf. åndsverkloven § 68.
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  Bruken er ikke et vilkår for tjenesten. Bedriften kan når som helst reservere seg
                  eller trekke samtykket tilbake ved skriftlig melding til{" "}
                  <a href="mailto:post@hmsnova.no" className="text-primary hover:underline">post@hmsnova.no</a>.
                  Navn og logo fjernes da fra offentlig markedsføring innen 14 dager. Ved avtalens
                  opphør fjernes de innen 30 dager, med mindre bedriften skriftlig har godtatt
                  fortsatt bruk. Fullstendige vilkår står i abonnementsavtalen § 13.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>9. Endringer i Vilkårene</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-muted-foreground">
                Vi kan endre disse Vilkårene fra tid til annen. Ved vesentlige endringer vil vi varsle 
                deg via e-post eller melding i systemet minst 30 dager før endringene trer i kraft.
              </p>
              <p className="text-muted-foreground">
                Ved å fortsette å bruke HMS Nova etter at endringene trer i kraft, aksepterer du de nye Vilkårene. 
                Hvis du ikke aksepterer endringene, må du si opp abonnementet.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>10. Tvister og lovvalg</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <h4 className="font-semibold mb-2">10.1 Lovvalg</h4>
                <p className="text-sm text-muted-foreground">
                  Disse Vilkårene skal tolkes og reguleres i henhold til norsk lov.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">10.2 Tvisteløsning</h4>
                <p className="text-sm text-muted-foreground">
                  Tvister skal søkes løst i minnelighet. Hvis dette ikke lykkes, kan tvisten bringes inn 
                  for norske domstoler med Kongsberg som verneting.
                </p>
              </div>

              <div>
                <h4 className="font-semibold mb-2">10.3 Forbrukervern</h4>
                <p className="text-sm text-muted-foreground">
                  Hvis du er forbruker (kjøper tjenesten til privat bruk), kan du klage til Forbrukerrådet 
                  eller Forbrukertilsynet hvis du mener vi ikke overholder Vilkårene.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="pt-6">
              <h3 className="font-bold text-lg mb-4">Kontakt oss</h3>
              <p className="text-muted-foreground mb-4">
                Hvis du har spørsmål om Bruksvilkårene, ta kontakt:
              </p>
              <div className="space-y-2 text-sm">
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  <a href="mailto:post@hmsnova.no" className="text-primary font-semibold hover:underline">post@hmsnova.no</a>
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-primary" />
                  <a href="tel:+4741874010" className="text-primary font-semibold hover:underline">+47 41 87 40 10</a>
                </p>
                <p className="text-muted-foreground mt-4">
                  <strong>HMS Nova AS</strong><br/>
                  Org.nr. legges inn<br/>
                  Peckels Gate 12b, 3616 Kongsberg
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

