# Plan izrade i handoff

Datum: 7. decembar 2026. **P00–P07 završeni; sva četiri ne-AI prolaza su gotova.**
P00–P07 su DONE; P08–P12 su TODO. Sledeći je P08: predlozi i potvrda uz fake provider. Korisnik je odobrio četiri prolaza: P02+P03, P04,
P05+P06, P07, uz pregled refactor mogućnosti posle svake veće celine. Statusi: TODO, IN_PROGRESS,
PARTIAL, DONE, BLOCKED. DONE traži dokaz za konkretne acceptance kriterijume;
testovi sa fake AI ne potvrđuju kvalitet stvarnog modela. Ne pretpostavljati da
plan odobrava deployment, stvarne podatke ili automatsko pokretanje sledeće faze.

## Redosled i prihvatanje

| ID | Celina | Zavisi od | Prihvatni rezultat |
| --- | --- | --- | --- |
| P00 — DONE | Repo i odluke | — | Izabran folder/ime; preneti docs/AGENTS; potvrđeni scope, runtime i stack; konkretan lokalni quickstart |
| P01 — DONE | Osnova API/web/DB | P00 | Instalacija iz lock fajlova, FastAPI health, migracija praznog Postgresa, React shell i CI lint/types/test/build; nema lažnih endpointa |
| P02 — DONE | Demo identitet i vlasništvo | P01 | Lokalni seed nalozi, login/logout/expiry, izolovan workspace, CSRF i odbijanje pristupa tuđim ID-jevima |
| P03 — DONE | Profil i preference | P02 | Forme rade na praznom nalogu, opciona lična polja, obostrane eksplicitne granice i preskočeno/nepoznato; stale update 409 |
| P04 — DONE | Verziona pitanja i odgovori | P03 | Oko 18 pitanja; self/partner/importance/dealbreaker; čuvanje/nastavak; aktivna i istorijska šema ne menjaju tiho stare odgovore |
| P05 — DONE | Pravila poređenja | P04 | Čiste funkcije, nalazi i coverage u oba smera, dealbreaker/unknown/insufficient_data; API sa input/rule revizijama |
| P06 — DONE | Kompletan web rezultat | P05 | Izbor dozvoljenog para, pokretanje, oblasti/izvori/nepoznato, povratak do odgovora i osvežen rezultat posle izmene |
| P07 — DONE | Sakupljanje i export | P04, P06 | Simulirani komentari/ankete sa provenance/revision, bounded unos i deduplikacija; redigovan verzionisan JSONL export i brisanje izvedenih podataka |
| P08 | AI koncept i fake provider | P07 | Strukturisan predlog iz komentara, evidence validation, abstain, statusi, timeout/error i potvrda/ispravka/odbijanje; nijedan predlog ne menja profil automatski |
| P09 | Stvarni AI adapter i evaluacija | P08 | Izabran provider/model, sintetički golden skup, zamrznut test split, poređenje sa baseline-om, merenje grešaka/cene/latencije i dokumentovane granice |
| P10 | Python analiza podataka | P07, P09 | Reproduktivni izveštaj kvaliteta izvora/ekstrakcije; manifest, seed/verzije i failure primeri; bez tvrdnje o predviđanju uspeha veze |
| P11 | Portfolio završnica | P06–P10 | Accessibility/responsive/error pregled, E2E i dokumentovan demo, arhitekturni prikaz, snimci, CI i čista instalacija |
| P12 | Hosting sintetičkog demoa | P11 | HTTPS/same-origin, tajne, migracije, backup/restore smoke, read-only javna tura; opcioni izolovan sandbox tek sa kvotama i cleanup-om |

### Milestone-i

**M1 / P00–P06:** prvi upotrebljiv proizvod bez zavisnosti od LLM-a. Dve sintetičke
osobe popune podatke i dobiju objašnjivo poređenje. Ovo prvo ručno prihvatiti.

**M2 / P07–P09:** komentari i AI pomoć uz potvrdu i merljiv kvalitet. P08 može da
se pokaže sa jasno označenim fake providerom, ali se ne predstavlja kao realan AI.

**M3 / P10–P12:** analitički portfolio i javni sintetički demo. Stvarne osobe i
društvene mreže su van ovog plana; zasebna specifikacija pre proširenja.

## Detalji koji čuvaju kvalitet

- P00: potvrditi početnih 18 pitanja, pravila za nedostajuće preference, privacy
  režim, API jezik (predlog English), paletu i auth pristup. Pravila v1 iz SPEC-a
  su početni predlog, ne već validirana metodologija.
- P01: README sadrži samo izvršene komande. Dodati `uv sync --locked`, Ruff,
  mypy, pytest i web lint/types/test/build tek kada konfiguracija postoji.
  Migracije proveriti od nule i nad prethodnom šemom. Ne koristiti developer DB.
- P02: seed je sintetički i eksplicitan, ne automatski pri produkcionom startup-u.
  Ne objaviti writable zajednički nalog. Testirati dva vlasnika i opozvanu sesiju.
- P04–P05: odvojiti prihvatljivost i stavove; težina nula nije missing. Testirati
  suprotne stavove o deci, različite ali prihvatljive hobije i jednostrano očekivanje.
- P07: export/delete proveriti za tuđe ID-jeve, stare izvore, velike ulaze, duple
  zahteve i povezane rezultate. Podaci se ne ubacuju u Git osim sintetičkih fixture-a.
- P08: concurrency — promena izvora tokom ekstrakcije; potvrda zastarelog predloga;
  dvostruki klik; direktan odgovor nasuprot AI predlogu; izmena potvrđenog odgovora.
- P09: bez eksternih poziva u obaveznom CI. Poseban opt-in smoke sa sintetikom i
  limitom troška; redigovani dokaz. Sačuvati stvarni model/prompt/schema manifest.
- P10: isti profil i parafraze ne smeju biti u train/dev/test preko različitih
  redova. Split po personi/source family; bez istog identiteta u više splitova.
  Ocena AI ekstrakcije je odvojena od determinističkog poređenja i ishoda veze.

## Minimalni regresioni scenariji

1. Prazan nalog → profil → upitnik → poređenje; nijedan ekran nije slepa ulica.
2. Preskočen odgovor, svi kriterijumi težine 0, nedostajući obostrani uslovi.
3. Match u jednom smeru, mismatch u drugom; stabilan redosled i reprodukcija.
4. Dealbreaker uz mnogo poklapanja ostaje vidljiv; nema lažne ukupne ocene.
5. Izmena odgovora, stale save i stari comparison snapshot imaju očekivan prikaz.
6. Komentar → predlog → potvrda/izmena/odbijanje → novo poređenje.
7. Negacija, sarkazam, tuđ citat, nedovoljan tekst i prompt injection.
8. Model nedostupan/429/timeout/neispravna šema/citat: bez izgubljenih odgovora,
   izmišljenog uspeha ili automatskog upisa.
9. Tuđ profil/predlog/export/comparison ID, cookie expiry i CSRF zahtev su odbijeni.
10. Brisanje izvora/workspace-a uklanja pristup izvedenim podacima i izvozu.
11. Keyboard-only i uski ekran: završiv upitnik i čitljiv rezultat sa izvorima.
12. Fresh install + migration + seed + test/build iz dokumentovanih komandi.

## Evidencija i nastavak

Po zadatku dodati: datum, status, isporučeno, konkretne komande i ishode, šta nije
provereno i sledeći korak. Refactor proceniti posle M1 i M2: preširoki use-case,
duplirana pravila, DB upiti u routeru, frontend DTO drift i notebook-only logika.
Ne prepisivati ispravan kod radi uniformnosti.

Otvorene odluke:

| ID | Pitanje | Vlasnik zadatka | Kriterijum zatvaranja |
| --- | --- | --- | --- |
| O01 — CLOSED | Root `/home/uros/Projects/dating-poc`; radni naziv Dating POC / Compatibility Lab | P00 | Dokumentacija i smernice prenete i putanje proverene |
| O02 | Potvrda pravila/pitanja i demonstracionog režima | P00/P04/P05 | Spec i fixture primeri odražavaju dogovor |
| O03 | Stvarni provider, model i budžet | P09 | Verzije, uslovi obrade sintetičkih podataka i evaluacija zabeleženi |
| O04 | Read-only tura ili javni interaktivni sandbox | P12 | Izabrani režim i završene zaštite tog režima |
| O06 — CLOSED | Fizički purge izvedenih comparison run-ova pri brisanju izvora | P07 | Source i derived podaci uklonjeni zajedno, uključujući export cleanup; postojeća read provera dodatno odbija obrisanu answer reviziju |
| O05 | Stvarni korisnici i osetljivi podaci | Buduća faza | Poseban scope, privatnost/saglasnost/retention i verifikacija pre puštanja |

Dokazi pripreme: pročitan dostavljeni razgovor, pregledane postojeće repo smernice
i navedena zvanična tehnička dokumentacija. Nisu pokretani aplikacioni testovi:
aplikacija u ovom paketu još ne postoji.


### P00 — priprema root-a, 7. decembar 2026.

Status: PARTIAL. Korisnik je odredio `/home/uros/Projects/dating-poc`. U prethodno
prazan folder preneti su SPEC/TECH/PLAN i prilagođeni root/api/web/analysis
AGENTS fajlovi. React smernice preuzimaju transport, Query, forme i accessibility
konvencije Configurable CMS-a bez njegovih poslovnih modula.

Ostaje: proveriti okruženje i kompatibilne stabilne runtime/dependency verzije,
zabeležiti odluke i napraviti proverljiv quickstart kroz P01. Nema aplikacionog
koda, zavisnosti, pokrenutih servisa, migracija niti izvršenih app testova.
Nije inicijalizovan Git, napravljen commit ili promenjen Trainingator/CMS kod.


### P00/P01 — osnova proverena, 7. decembar 2026.

Status: DONE za scope osnove. Stack/runtime su odabrani i zaključani; API health,
PostgreSQL/Alembic, React/MUI početna, API transport/Query, generisani ugovori,
CI konfiguracija i proverljiv README su isporučeni. Poslovne odluke O02 ostaju
u svojim P04/P05 zadacima i ne blokiraju scaffold. P00 raniji PARTIAL zapis je
istorija pripreme, ne trenutni status.

Dokazi: `pnpm check` (6 Python unit, 1 web unit, Ruff/format, strict mypy,
TypeScript, ESLint i contract drift), `pnpm build` (sdist/wheel/web),
`pnpm test:integration` (1 PostgreSQL migration/schema/readiness scenario) i
`pnpm test:e2e` (4 Playwright scenarija, desktop i mobile viewport). Migraciona
provera radi u privremenoj šemi; browser koristi isključivo dating_poc_test.
Početna stranica je vizuelno pregledana na desktop i uskom prikazu. GitHub CI i
stvarni uređaji nisu testirani. Nema AI poziva, auth-a ili profile feature-a.

Refactor: centralni theme tokeni, razdvojen transport/domain Query, backend
use-case/repository, verzionisan ugovor i kešabilne build celine. Nije uvedena
hipotetička opšta form/card apstrakcija. Detalji i razlozi u TECH_DECISIONS.

Sledeće: P02 sa seed nalozima i dva izolovana workspace-a, login/logout/expiry,
CSRF i IDOR testovima; tek zatim P03 profili. Otvoreno: O02/O03/O04/O05,
prava user-flow prihvatanja i sve AI faze. Nema razloga ponovo pitati za dozvolu
za implementaciju ne-AI dela; javni deploy i stvarni podaci nisu odobreni.


### P01 dopuna — feature controlleri

Health rute i DTO izdvojeni su iz main.py u feature router/schemas. Pravilo je
upisano u API AGENTS i TECH_DECISIONS; nema novih endpointa, zavisnosti ni migracija.
Ukupan plan ostaje 13 zadataka P00–P12: 2 DONE, 11 preostalih. Sledeći ne-AI tok
ima 6 zadataka P02–P07; P02–P06 su prvi kompletan milestone, P07 dodaje izvore/export.
AI je P08/P09, analiza P10, završnica P11 i opciono puštanje demoa P12.

Dokaz P01 router dopune: 6/6 Python unit i 1/1 PostgreSQL integracioni scenario,
Ruff/format, strict mypy i OpenAPI/TS drift provera prolaze. Nije ponavljana cela
web regresija jer nema promene HTTP ugovora ili klijentskog koda.


### Prolaz 1 — P02 + P03, 7. decembar 2026.

Status: DONE. Četiri od ukupno 13 taskova su završena (P00–P03); ostalo je 9.
Isporučeno: server-side opaque cookie sesije, login/logout/bootstrap/expiry,
Argon2, CSRF + origin provere, DB-backed login limit i dva odvojena demo naloga.
Profili podržavaju prazan početak, kreiranje/čitanje/izmenu, privatna optional
polja, eksplicitne partner preference i atomsku reviziju bez last-write-wins.
Web ima zaštićenu navigaciju, validaciju/fokus grešaka, dirty guard, reload potvrdu,
signout potvrdu i bezbednu promenu naloga/tabova, bez skladištenja tokena u browser storage.

Promene ugovora: session GET/login/logout i profile me/id/create/update.
X-CSRF-Token i X-Account-ID su opisani u OpenAPI-ju; 422 odražava stvarni ErrorEnvelope.
Nova aditivna migracija: 0002_identity_profiles. Koraci: db:migrate → db:seed;
seed je eksplicitan, idempotentan i ne prepisuje postojeće podatke. Development
migracija/seed primenjeni su samo na novu dating-poc bazu, ne na Trainingator/CMS.

Dokazi poslednjeg prolaza: `pnpm check` — **21/21 Python unit**, **8/8 web unit**,
Ruff/format, strict mypy, TypeScript, ESLint i oba contract drift check-a.
`pnpm test:integration` — **9/9 PostgreSQL/API** scenarija: login/CSRF/origin,
rate-limit, cookie rotation/revocation/expiry/inactive account, prazan profil,
IDOR/context promene, konkurentno create/update, seed preservation i migracije.
`pnpm test:e2e` — **14/14** na desktop/mobile viewport-u, uključujući stvarne demo
naloge i dva taba. `pnpm build` — sdist/wheel/web prolaze bez bundle upozorenja;
wheel sadrži demo JSON resource. Kompatibilnost peer dependency-ja proverena.

Sve test šeme su izolovane i očišćene; testovi ne koriste developer podatke.
Migrations test proverava i upgrade sa sačuvanim 0001 workspace podatkom,
model parity, downgrade do base i novi upgrade. GitHub workflow i stvarni
uređaji nisu izvršeni ovim lokalnim dokazima. Nema AI poziva ili javnog deployment-a.

Refactor: odvojene profile sekcije i RHF/MUI kontrole sa stvarnim input ref-ovima,
zajednička transport error normalizacija, session cache cleanup sa testom kasnog
odgovora posle odjave. DB unique konflikt se prevodi u domenski exception u
repository-ju; politika rate limita i transakcije ostaju u servisu. Nema novog
generičkog framework-a ili dupliranog scoring-a na klijentu.

Aktivan sledeći prolaz: **P04**. P05/P06 zatim uvode eksplicitan pristup sintetičkim
kandidatima, umesto otvaranja privatnih profila drugih naloga. P07 dodaje izvore,
brisanje/export. O02 pravila/pitanja, O03 provider, O04 hosting i O05 stvarni podaci
ostaju u svojim zadacima. P12 treba da obuhvati session/throttle cleanup, proxy
politiku i kvote pre javnog sandbox-a. Ručno prihvatanje ove celine:
[demo kredencijali i QA koraci](./DEMO_AND_QA.md).


### Prolaz 2 — P04, 7. decembar 2026.

Status: DONE. Pet od 13 taskova je završeno (P00–P04), ostalo je osam.
Drugi od četiri dogovorena ne-AI prolaza je gotov; sledeći je **P05+P06**, zatim P07.

Isporučeno: core-v1 sa 18 pitanja u pet oblasti (16 choice + dva slobodna teksta),
odvojeni self/partner odgovori, unanswered/skipped/any, važnost 0–3 i eksplicitni
izborni dealbreaker-i. Delimično čuvanje i nastavak, sekcije sa jednim draftom,
validacija/fokus greške u skrivenoj sekciji, pregled prethodnih readonly revizija,
verzije sa nezavisnim odgovorima. Slobodan tekst je kontekst bez AI/scoring-a.
Nema tihog prenosa između verzija niti prepisivanja nečuvanog drafta pri refetch-u.

API ugovor: current, paginirani versions, definition po verziji, GET/PUT odgovora
po profilu/verziji, istorijski GET po reviziji i paginirana lista revizija.
Autorizacija profila/account expectation i CSRF koriste postojeću granicu sesije;
CAS expected_revision štiti konkurentno prvo i naredno čuvanje. Objavljeni katalog
je nepromenljiv, istorijske odgovore nije moguće UPDATE-ovati. Privatna istorija
ostaje obrisiva FK cascade-om u budućem P07 toku, bez brisanja kataloga.

Nova aditivna migracija: **0003_questionnaires**, primenjena na dating-poc razvojnu
bazu; Trainingator/CMS nisu menjani. Za drugu postojeću lokalnu bazu: `pnpm db:migrate`.
Ne treba reset ili ponovni seed. Katalog je sadržaj migracije, demo seed ne briše
postojeće profile ili odgovore. Druga verzija postoji samo u izolovanim test šemama.

Dokazi završnog prolaza:

- `pnpm check`: **41 Python unit**, **13 web unit**, Ruff/format, strict mypy,
  ESLint/TypeScript, OpenAPI i generisani TS contract drift prolaze.
- `pnpm test:integration`: **15 PostgreSQL/API scenarija**. Obuhvaćeni su katalog
  i fixture parity, sanitizovana validacija, IDOR/CSRF, konkurentni create/update,
  istorija/paginacija, nepromenljivost, profile purge, druga current verzija bez
  migracije starih odgovora i upgrade/model parity/downgrade/ponovni upgrade.
- `pnpm test:e2e`: **24 browser testa** (12 tokova × desktop/mobile), uključujući
  postojeću auth/profile regresiju i pet novih questionnaire scenarija po prikazu.
- `pnpm build`: Python sdist/wheel i web build prolaze bez bundle upozorenja.
- Desktop/mobile screenshot-i ručno pregledani; pravi uređaj, čitač ekrana i
  ručno product prihvatanje i dalje nisu zamenjeni browser testovima.

Refactor: AuthenticatedPage, WorkspaceHeader, useUnsavedChanges i zajednički
UnsavedNavigationDialog/ChoiceGroup dele stvarno ponašanje profila/upitnika.
setPrivateQueryData centralizuje zaštitu od vraćanja keša drugog naloga kasnim
mutation odgovorom; pokriven je testom. Nema generičkog form engine-a, novih
zavisnosti, automatskog scoring-a ili poziva AI provajdera.

Preostalo: P05+P06 uvode obostrana pravila/coverage i dozvoljene sintetičke kandidate
sa rezultatom; P07 izvore/export/brisanje; P08–P12 AI, analiza i završne/demo faze.
O02 i dalje traži proizvodno prihvatanje pitanja i pravila, ne samo prolaz koda.
O03/O04/O05 ostaju u svojim fazama. [Ručni QA](./DEMO_AND_QA.md#p04--upitnik-nastavak-i-istorija).
GitHub CI, native/device QA i javni deployment nisu izvršeni ovim lokalnim proverama.


### Prolaz 3 — P05 + P06, 7. decembar 2026.

Status: DONE. Sedam od 13 zadataka je završeno (P00–P06); ostalo je šest.
Tri od četiri dogovorena ne-AI prolaza su gotova. Sledeći je **P07**; P08/P09
uvode AI, P10 analizu, P11 završnicu i P12 opciono puštanje demoa.

M1 kod tok je sada upotrebljiv: prazan nalog → profil → verzionisani upitnik →
izbor objavljenog sintetičkog kandidata → oba smera poređenja → nalazi/izvori →
izmena odgovora → novi rezultat. Ručno product/QA prihvatanje pravila ostaje O02,
a ovaj status nije potvrda naučne validnosti ili produkcione spremnosti.

Isporučeno:

- core-rules-v1 nad tačnim core-v1 checksum-om; čista pravila za obostrane profilne
  granice i choice očekivanja, razdvojene eligibility/alignment/coverage metrike,
  unknown/insufficient_data, težina nula i text context bez AI tumačenja.
- Tri odvojena authored kandidata: Alex, Sam, Taylor. Nisu privatni nalozi;
  autentifikovani demo korisnik dobija samo izričito objavljen katalog i izvore.
- Privatni immutable comparison run sa input/rule revizijama, source metapodacima,
  idempotentnim request UUID-om, 409 za zastarele ulaze i staleness oznakom nakon
  promene podataka. Stari nalaz se ne prepisuje.
- Pregled u oba smera i po oblastima; vidljive prepreke nezavisno od zbira,
  link na tačnu readonly answer reviziju/pitanje, pregled kandidata i ponovno
  poređenje sa aktuelnim sačuvanim ulazima. Nema zbirnog procenta uspeha veze.
- Ponovna provera vlasništva, enabled kandidata i postojanja referencirane answer
  revizije na svakom read-u; snapshot ne zadržava pristup obrisanom/opozvanom izvoru.

Nova aditivna migracija **0004_comparisons** je primenjena na dating-poc razvojnu
bazu i alembic check ne vidi razliku prema ORM modelima. Postojeći profili i
odgovori su sačuvani; nije rađen reset/novi seed. Trainingator/CMS nisu menjani.
Za drugi lokalni checkout: `pnpm db:migrate`. Kandidati su sadržaj migracije.

Završni dokazi:

- `pnpm check`: **49 Python unit + 18 web unit**, Ruff/format, strict mypy,
  ESLint/TypeScript i OpenAPI/generisani TS drift prolaze.
- Ceo `uv run pytest` uz TEST_DATABASE_URL: **71/71** = 49 unit + **22 API/PG**.
  Novi scenariji pokrivaju odvojen katalog i fixture parity/paginaciju, izvorne
  revizije, stale/immutable rezultate, idempotentnost i konkurentni replay,
  CSRF/IDOR, nepodržano izdanje, revoke i cascade purge, kao i brisanje izvorne
  istorijske answer revizije uz očuvan noviji head.
- `pnpm test:e2e`: **32/32**, svi postojeći tokovi i četiri nova comparison toka
  × desktop/mobile: prazan start/evidence, promena ulaza/rerun, drugi nalog,
  izgubljen odgovor posle serverskog upisa bez duplog rezultata.
- `pnpm build`: web bundle bez size upozorenja i Python wheel/sdist prolaze;
  API distribucija obnovljena i nakon poslednje read lifecycle provere.
- Desktop/mobile screenshot-i ručno pregledani; uklonjeno prelamanje navigacije.
  Pravi uređaji, keyboard-only/screen-reader QA i GitHub CI nisu time potvrđeni.

Refactor: izdvojen zajednički published-definition verifier; jedinstven FindingStatus
vokabular; fokusirane ComparePage, RunComparison, CandidatePreview i DirectionPanel
komponente. Query/transport i rule engine ostaju odvojeni. Kasni mutation odgovori
posle promene naloga ili napuštanja stranice ne pune privatni keš niti navigiraju,
što pokrivaju unit testovi. Duplikat pytest module imena uklonjen. Browser fixture-i
izoluju login budžet po scenariju u sopstvenoj šemi; runtime limiti nisu menjani.

Preostalo: **P07/O06** fizički lifecycle brisanja svih izvora i izvedenih run-ova,
redigovan export i simulated comments/surveys; zatim P08–P12. Nema realnog AI
provajdera, stvarnih korisnika ili deployment-a. O02 pravila/pitanja treba ručno
prihvatiti prema [QA koracima](./DEMO_AND_QA.md#p05p06--poređenje-i-rezultat).


### Prolaz 4 — P07 i pregled Python koda, 7. decembar 2026.

Status: DONE. **8 od 13 zadataka** je završeno; ostalo je pet (P08–P12).
Sva četiri dogovorena ne-AI prolaza su gotova. AI implementacija nije započeta.

Isporučeno: sources CRUD sa komentarom/kratkim survey odgovorom, tri authored
primera, server-side provenance, immutable istorija, deduplikacija/kvote i zaštita
drafta/konflikta. JSONL export ima formalnu diskriminisanu record šemu i manifest
sa checksum-om, podrazumevanu redakciju i eksplicitan synthetic text opt-in.
My data daje pregled, pojedinačno source brisanje, purge jednog upitnika/rezultata
ili celog profila. Login i objavljeni kandidati ostaju za ponovno testiranje.

0005_sources_privacy je primenjena samo na dating-poc razvojnu bazu. Backfill
zadržava prethodne profile/payload/revizije; nema resetovanja ili ponovnog seeda.
Alembic check potvrđuje model parity. Trainingator/CMS nisu menjani.

O06 je CLOSED: questionnaire/profile purge fizički uklanja odgovarajuće izvedene
run-ove i istoriju; server export fajlovi se ne skladište. Export izuzima run-ove
sa opozvanim kandidatom/obrisanim izvorom. Već preuzeti lokalni fajl nije server
artefakt i ne može se opozvati. P08 ima sopstveni obavezni source/proposal lifecycle
(R01 u Python review-u), jer današnji comparison ne koristi raw komentare.

Python review je obuhvatio feature granice, DTO/ORM/pravila, auth, transakcije,
konkurentnost, migracije, redakciju/greške i testove. Izdvojeni su domain exceptions,
imenovani InputSnapshot i zajednička provera data revision-a. Data revision + profile
lock povezuju sve privatne write tokove; stara potvrda ne odobrava novije podatke.
Validacija sačuvanih podataka je sanitizovana. Rute/validatori se pripremaju pri
startup-u javnim app.openapi() da nema lenje kompilacije u prvim paralelnim zahtevima;
upozorenja nisu utišavana. Nema novih runtime dependency-ja ili generičkog framework-a.

Dodatno je ispravljena zajednička FE pretpostavka da immutable history može imati
beskonačnu svežinu: history query ponovo proverava backend i readonly ekran čeka
proveru. Browser Back ne vraća obrisan source/answer iz drugog taba.

Završni dokazi:

- `pnpm check`: **61 Python unit + 25 web unit**, Ruff/format, strict mypy nad
  aplikacionim kodom, ESLint/TypeScript, OpenAPI/TS i JSONL schema drift prolaze.
- Ceo `uv run pytest -W error` uz izolovani TEST_DATABASE_URL: **98/98** = 61 unit
  + **37 PostgreSQL/API** scenarija, bez upozorenja. Obuhvaćeni su stvarni limiti,
  konkurentna deduplikacija/purge, stale confirmation/export, rollback, IDOR/CSRF,
  fizički cascade, redakcija/UTF-8/checksum, revoked access, sanitizacija privatne
  greške i upgrade prethodnog profila bez promene payload-a.
- `pnpm test:e2e`: **48/48** na desktop/mobile viewport-u, uključujući svih ranijih
  32 testa, nove izvore/survey/istoriju/export/delete i povratak na već keširanu
  source/questionnaire reviziju posle brisanja u drugom tabu.
- `pnpm build`: API wheel/sdist i web bundle prolaze bez bundle size upozorenja.
  Desktop/mobile screenshot-i pregledani. GitHub CI/device/screen-reader QA nisu
  time proglašeni završenim.

Detaljan [Python pregled](./PYTHON_REVIEW.md) ima konkretan P08 handoff i R01–R05
stavke. [QA dokument](./DEMO_AND_QA.md#p07--izvori-export-i-brisanje) opisuje ručne
provere. Sledeći je P08 fake-provider extraction/proposal/confirmation; P09 stvarni
provider/evaluacija, P10 analiza, P11 portfolio/QA završnica i P12 hosting.
O02 product prihvatanje pravila, O03 provider/budžet, O04 hosting i O05 realni podaci
ostaju otvoreni u odgovarajućim fazama. Nema paid AI poziva, deploy-a ili commit-a.

### P11-DOC01 — English portfolio README, 8. decembar 2026.

Status: DONE za usko traženu dokumentacionu celinu. P11 ostaje TODO kao ukupna
završna faza sa zavisnostima P06–P10; ovaj README ne zatvara njene acceptance
kriterijume. Korisnik je eksplicitno tražio engleski portfolio README i jasnu
oznaku da projekat nije završen.

README sada objašnjava ideju, isporučene P00–P07 tokove, directional comparison
semantiku, arhitekturu, stack, lokalni demo i provere. Odvojeno navodi planirani AI,
analizu, QA i hosting. Postojeći rezultati testova označeni su kao prethodno
zabeleženi lokalni dokazi od 7. decembra, bez tvrdnje o novom izvršavanju ili
hostovanom CI uspehu. Nema promene aplikacionog koda, ugovora ili migracija.

Provere: `git diff --check` prolazi; jednokratna Python provera potvrđuje svih
10 relativnih README linkova, postojanje 12 dokumentovanih root skripti,
uparene code fence-ove i eksplicitne work-in-progress/AI-not-implemented oznake.
Komande su upoređene sa package.json, runtime pinovima, compose-om i test runner-om.
App lint/type/test/build i clean-install nisu ponavljani za ovu izmenu teksta.

Preostalo: R04 (vlasnik P11) ostaje otvoren za ostale portfolio materijale i
hostovani CI; zatvaranje traži primere rezultata, snimak i zabeležen CI prolaz.
R03 (P11/QA) zadržava ručni device/accessibility/product QA. Sledeća implementaciona
celina ostaje P08; ovaj zahtev ne pokreće AI ili deployment fazu.
