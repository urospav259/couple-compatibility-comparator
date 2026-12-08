# Tehničke odluke

Status: P00/P01 implementirani 7. decembra 2026. Izabrani stack je instaliran,
zaključan i lokalno proveren. AI/analysis i poslovne odluke narednih faza ostaju
predlozi do njihove implementacije. Ne prepisivati verzije iz referentnih projekata.

## Stack i razlozi

| Oblast | Predlog | Razlog |
| --- | --- | --- |
| API/obrada | Python + FastAPI + Pydantic | Tipizovani ulazi, HTTP ugovor i OpenAPI; isti jezik za obradu i evaluaciju |
| Python alati | uv, pyproject.toml, uv.lock, Ruff, mypy, pytest | Jedno okruženje, formatter/linter, tipovi i reproduktivne provere |
| Persistence | PostgreSQL, SQLAlchemy, Alembic, psycopg | Transakcije, ograničenja, revizije i kontrolisane migracije |
| Web | React, TypeScript strict, Vite, pnpm | Poznat, sveden SPA; nema potrebe za SSR-om u privatnom editoru |
| UI/podaci | MUI, React Router, TanStack Query, React Hook Form, Zod | Postojeće iskustvo i dosledni form/error/loading obrasci |
| Ugovor | FastAPI OpenAPI → generisani TS tipovi | Bez ručnog održavanja konkurentnih DTO definicija |
| Provere | pytest/HTTPX, PostgreSQL integration, Vitest/Testing Library, Playwright | Pravila, stvarne DB granice i kompletni browser tokovi |
| Analiza kasnije | pandas, scikit-learn po potrebi, notebook samo kao prikaz | Reproduktivni eksperimenti; bez ML zavisnosti u API runtime-u |

Prva arhitektura je modularni monolit. Početni DB put je sinhroni SQLAlchemy
Session sa sinhronim FastAPI endpointima za te operacije. Ne stavljati blokirajući
DB/model poziv u async handler. Async uvoditi za konkretan I/O slučaj, uz dosledan
driver i request/task-scoped sesije. Sesija se ne deli između paralelnih poslova.
Prvo eksplicitni bounded model poziv sa timeout-om; trajni worker tek kada je
potrebna obrada koja preživljava restart. FastAPI BackgroundTasks nije trajni queue.

## Ciljna organizacija

```text
AGENTS.md
docs/{PRODUCT_SPEC,TECH_DECISIONS,IMPLEMENTATION_PLAN}.md
api/
  AGENTS.md
  pyproject.toml, uv.lock, .python-version
  src/compatibility_lab/
    main.py, config.py
    identity/, profiles/, questionnaires/, sources/
    compatibility/, extraction/, exports/
  migrations/
  tests/{unit,integration}/
web/
  AGENTS.md
  package.json  # jedinstveni pnpm-lock.yaml je na root-u
  src/{app,features,shared}/
  e2e/
analysis/
  AGENTS.md
  notebooks/, experiments/, reports/  # kreirati tek kada postoje stvarni sadržaji
infra/
  compose.yaml
```

Ne stvarati prazne module radi ove slike. `api` je jedan installable src-layout
Python paket; analysis je zasebna odgovornost, u početku CLI/skripte koje koriste
bezbedan export. Analitičke zavisnosti su opciona dependency group, ne drugi
servis niti direktan pristup produkcionoj bazi. Izdvojiti zajednički paket tek kada
stvarni ponovljeni potrošači to opravdaju, bez sys.path trikova.

Feature poseduje route/schema, use-case, persistence i čiste funkcije pravila.
Router ne sadrži računanje ili SQL. Use-case poseduje autorizaciju i transakciju;
repository poseduje SQLAlchemy upite. Nisu potrebni interfejs i bazna klasa za svaki
objekat. Domenska pravila mogu biti obične tipizovane funkcije/dataclass modeli.
LLM adapter nije scoring engine i ne pristupa proizvoljno bazi ili alatima.

## Ključni modeli i ugovori

- Demo workspace, principal/session i Profile sa vlasništvom i revision.
- Preference odvojena od identiteta; QuestionnaireVersion/Question sa stabilnim
  ključem, tipom, dozvoljenim odgovorima i pravilom poređenja.
- Answer: self value, partner expectation, importance, dealbreaker, source i revision.
- Source: vrsta (questionnaire/survey/simulated_comment), original i revizija.
- ExtractionRun/Proposal: status, evidence, model/prompt/schema version i odluka.
- ComparisonRun: ulazne revizije, rule version, obostrana eligibility, usmereni
  nalazi, coverage i status; ne čuvati nepotrebno dupliran intimni tekst.
- DatasetManifest: dozvoljeni fixture/export ID-jevi, schema version i checksum.

Predlog `/api/v1`: session/login/logout/me, profiles, questionnaire/answers,
sources, extraction-runs, proposals/{id}/decision, comparisons i exports.
Tačne request/response šeme i zaštitu svakog endpointa definisati po zadatku,
uključujući list/detail, paginaciju i opseg podataka; ovo nije finalan OpenAPI.
Poznate greške imaju machine code, bezbednu poruku, field path i request ID.
Pydantic granice zabranjuju nepoznate write ključeve; tipovi/strict režim se
podešavaju svesno, uz testove za 0, false, null, prazno i nepostojeće polje.

Revizije štite stale write/confirm; unique constraint/idempotency sprečava duple
potvrde ili importe. Comparison se radi nad eksplicitnim snapshot-om revizija;
promena profila ne menja tiho već prikazan istorijski rezultat. Brisanje ili opoziv
pristupa ipak uklanja pristup izvedenim podacima, bez obzira na snapshot.

## Identitet i demo

Predlog: lokalni seed nalozi/sintetički workspace-i prvo, sa server-side opaque
session cookie-jem (HttpOnly, Secure u deployment-u, SameSite i CSRF zaštita).
Argon2 preko održavane biblioteke, rate limit login-a i server-side expiry/revoke;
bez sopstvene kriptografije i bearer tokena u localStorage-u.
Same-origin web/API deployment i Vite dev proxy pojednostavljuju granice.

Javni portfolio prikaz počinje read-only sintetičkom turom. Interaktivni javni
sandbox je zaseban acceptance zadatak: izolacija posetilaca, kvote, TTL/cleanup i
limit eksternih troškova. Nema zajedničkog javnog writable demo naloga. Pravi signup,
email recovery i stvarni podaci nisu deo prvog demo release-a.

## Portfolio izgled

Radni vizuelni pravac: neutralna svetla pozadina, taman tekst, indigo akcije i
umeren topao akcenat. Centralni sadržaj ~960px, jedan glavni CTA, uredna tipografija
i dosledni razmaci. Navigacija: Overview, My profile, Questionnaire, Comments,
Compare. Result ima oblasti i evidence panel, ne lažni ljubavni „merač”.

Prvo jedna dobro izvedena svetla tema; tamna je proširenje, ne duplirani CSS.
Tokeni za boje/spacing/radius, vidljiv keyboard focus, label-e, kontrast, screen
reader semantika, responsive prikaz i statusi nezavisni od same boje.

## AI adapter i merenje

Validate strukturisani izlaz, dozvoljene teme, dužine i evidence span prema
originalu. Validan citat ne dokazuje tačno tumačenje: proveravaju ga korisnik i
evaluacija. Čuvati usage, trajanje i redigovane failure code-ove, bez sirovog
privatnog teksta u logovima. Timeout, ograničen retry sa backoff-om za prolazne
greške, poštovanje provider limita i ključ na serveru. Dokumentovati obradu 429,
odbijanja, neispravnog JSON-a i budžeta. Nema beskonačnih pokušaja niti tihog
prelaska sa lokalnog modela na cloud. Fake provider je obavezan za CI.

## Zvanični izvori provereni tokom pripreme

- [FastAPI concurrency](https://fastapi.tiangolo.com/async/): izbor sync/async mora
  odgovarati stvarnom I/O kodu.
- [Pydantic strict mode](https://docs.pydantic.dev/latest/concepts/strict_mode/):
  kontrola konverzije ulaza, ne dokaz domenske ispravnosti.
- [SQLAlchemy Session](https://docs.sqlalchemy.org/en/20/orm/session_basics.html):
  granice sesije/transakcije i zabrana deljenja sesije paralelnim izvršavanjima.
- [uv lock/sync](https://docs.astral.sh/uv/concepts/projects/sync/): zaključavanje
  zavisnosti i kontrolisana sinhronizacija okruženja.
- [Ruff](https://docs.astral.sh/ruff/): Python lint i format.
- [FastAPI tests](https://fastapi.tiangolo.com/advanced/async-tests/): HTTPX i
  testiranje async putanja ako ih aplikacija uvede.
- [scikit-learn pitfalls](https://scikit-learn.org/stable/common_pitfalls.html):
  razdvajanje treninga/evaluacije i izbegavanje curenja podataka.

Odluke o proizvodu, auth-u i UI-ju iznad su naš predlog, ne zahtevi ovih izvora.


## Prenos u novi projekat — 7. decembar 2026.

Root je `/home/uros/Projects/dating-poc`, radni naziv Dating POC / Compatibility Lab.
API i Python smernice su u `api/AGENTS.md`, React klijent u `web/AGENTS.md`,
analiza u `analysis/AGENTS.md`. Runtime i lock fajlovi su izabrani u P01; tačni podaci su u odeljku ispod.
Novi prilog sadrži ponovljeni konceptualni razgovor, ne zaseban Python AGENTS
predložak; Python pravila su prilagođena ovom projektu i postojećim smernicama.


## P01 — implementirana osnova

- Node 24.19.0 (`.nvmrc`), pnpm 11.1.3; jedinstveni root pnpm workspace/lock.
- Python 3.13.18, uv 0.13.13; poseban `api/uv.lock` i projektna `.venv`.
- FastAPI 0.165.2, Pydantic 2.14.4, SQLAlchemy 2.1.10, Alembic 1.20.1,
  psycopg 3.3.9. TestClient koristi stabilni HTTPX2 2.18.1 jer izabrani Starlette
  deprecira stari httpx adapter; nema potiskivanja upozorenja ni prerelease paketa.
- React 19.3.1, MUI 9.6.0, Vite 8.4.1; TypeScript 5.9.3 umesto trenutnog
  TS 7, zato što openapi-typescript i typescript-eslint još ne podržavaju TS 7.
  `pnpm peers check` je kontrola kompatibilnosti pri budućim promenama.
- PostgreSQL major 17, konkretni image digest pinovan u compose-u i CI-ju.
  Razvojni/test servis su na 55432/55433. Testni volumen je tmpfs.
- `0001_workspaces`: stvarna početna tabela granice demo prostora; nema auth-a,
  korisnika ili neizloženih mock poslovnih endpointa u ovoj etapi.
- Liveness ne zavisi od DB-a; readiness proverava pristup migriranoj workspace
  tabeli. Error odgovor ima code/message/request_id/fields, bez SQL-a i tajni.
- OpenAPI se izvozi u `api/contracts` bez baze; TS tipovi se generišu i oba
  artefakta proveravaju protiv izvornog ugovora. Generator se pokreće iz `api/`.
- Javne boolean/number/null semantike i write error scenariji dolaze sa prvim
  mutation endpointima; health provere nisu dokaz poslovnog prihvatanja.

### Refactor pregled P01

Boje su centralizovane u MUI temi; nije uveden generički card/form framework za
tri informativne kartice. HTTP transport, domenski health API i Query stanje su
razdvojeni. Python readiness use-case odvojen je od SQLAlchemy provere, uz
request-scoped resurse i garantovano zatvaranje engine-a. Build izdvaja React i
UI biblioteke u kešabilne celine (najveća približno 210 kB, gzip 66 kB); upozorenje
za jedan bundle preko 500 kB je rešeno bez podizanja praga. Ukupan preneti kod se
ne smanjuje samo tim razdvajanjem. Route lazy loading ima smisla kada postoje
stvarni odvojeni ekrani, ne kao dodatna apstrakcija na ovoj jednoj stranici.

Sledeći pregled: P02 auth/CSRF i scope query ključeva; zatim P03/P04 deljenje
konkretnog ponašanja formi i server-error normalizacije. Ne izdvajati unapred
opšti identity framework niti duplicirati pravila poređenja na klijentu.


## Feature router konvencija — P01 dopuna

Health HTTP rute i DTO su izdvojeni u `health/router.py` i `health/schemas.py`.
`main.py` sada samo sklapa app i resurse i poziva `include_router`. Sledeći feature-i
(identity, profiles, questionnaires, compatibility, sources) dobijaju sopstveni
APIRouter, šeme, use-case/service i persistence kada budu implementirani. Čista
pravila poređenja idu u domenske funkcije, ne u router ili ORM modele.

Router funkcije su standardni FastAPI controller sloj; ne uvodimo posebnu
biblioteku za class-based controllere. Postojeći app-scoped health servis je
izričito prosleđen router factory-ju; request-scoped principal/sesije u P02 koriste
Depends. Framework podržava i DI i middleware, validaciju i OpenAPI, dok SQLAlchemy,
Alembic i aplikaciona pravila eksplicitno uređuju persistence i transakcije.
Zvanični izvori: [APIRouter](https://fastapi.tiangolo.com/tutorial/bigger-applications/),
[Depends](https://fastapi.tiangolo.com/tutorial/dependencies/).


## P02/P03 — sesije, vlasništvo i profil

API ima feature-odvojene identity i profiles router/schema/service/persistence
module. `main.py` sklapa sessionmaker i app-scoped servise; svaki use-case otvara
svoju kratku transakciju i repository nikada samostalno ne commit-uje. Sesija se
ne deli između paralelnih zahteva. ORM modeli registruju se preko metadata.py za
Alembic; autogeneracija je pregledana, a stara migracija nije menjana.

### Auth tok i granice

1. `GET /api/v1/session` vraća user ili null, CSRF token i expiry, uz host-only
   HttpOnly cookie `dating_session` na `/api/v1`. Anonymous sesija traje 15 min,
   prijavljena 8 h, apsolutno, bez tihog produžavanja. Važeća sesija se na GET ne rotira.
2. `POST /api/v1/session/login` traži isti cookie + `X-CSRF-Token`; origin mora biti
   dozvoljen ako postoji, a cross-site Fetch Metadata je odbijen. Email/password
   validacija je ograničena, lozinke su Argon2 preko pwdlib. Ne postoji JWT ili
   token u localStorage-u. Login rotira i cookie nonce i CSRF; stari nonce se opoziva.
3. DB čuva samo SHA-256 otisak kriptografski nasumičnog cookie nonce-a. CSRF je
   zaseban session-bound token, nije samostalni auth credential. Nema logovanja
   cookie-ja, CSRF, lozinki ili punog privatnog JSON-a. Odgovori su `no-store`.
4. `POST /api/v1/session/logout` proverava CSRF i opoziva sesiju na serveru pa
   izdaje novu anonymous sesiju. Svaki privatni zahtev ponovo proverava expiry i
   active account; UI nije autorizaciona granica.
5. DB-backed login limiti: 5 pokušaja po normalizovanom email ključu i 30 po IP
   ključu u 15 min. Brojači se commit-uju i kada login ne uspe; hasher radi van
   duge transakcije. Nepoznat nalog koristi dummy hash i istu grešku. IP potiče iz
   direktnog request client-a, ne iz neproverenog forwarded headera. Za deploy je
   potrebna eksplicitna proxy politika i održavanje starih sesija/throttle redova u P12.
6. Local env dozvoljava samo eksplicitne localhost origins; production postavke
   zahtevaju Secure cookie i eksplicitne HTTPS origins. Ne dodavati wildcard CORS
   kao rešenje za auth. SameSite=Lax je dodatna mera uz CSRF/origin provere.

Backend autorizuje profil po trenutnom account + workspace paru. Privatni API
traži i `X-Account-ID` kao očekivani klijentski kontekst: ako se cookie u drugom
tabu promenio, vraća session_changed umesto da primeni stari unos novom nalogu.
Header ne dodeljuje ovlašćenja; samo poredi očekivanje sa serverskim principalom.
Pogrešan ili tuđ profile ID vraća istu 404 poruku. Session read lock i write
transakcija čine proveru i izmenu atomskim u odnosu na opoziv/odjavu.

OpenAPI opisuje oba headera, login password je writeOnly, a 422 je stvarni
sanitizovani ErrorEnvelope, ne FastAPI podrazumevani HTTPValidationError. Klijent
normalizuje machine code/field path/request ID; preostali raw network odgovor se
ne prikazuje. 401/session_changed/csrf_invalid osvežavaju session query, bez tihog
ponavljanja mutation zahteva.

### Profil i konkurentnost

- `GET /profiles/me`: null za prazan profil; `POST /profiles`: kreiranje;
  `GET /profiles/{id}` i `PUT /profiles/{id}`: samo vlasnikov profil.
- Jedan profil po vlasniku u ovoj fazi. Konkurentno kreiranje štiti DB unique
  constraint. Ne postoji javni katalog ili pristup profilu drugog naloga.
- PUT je potpuna zamena editabilnih podataka, uz obavezan expected_revision;
  izostavljena opciona polja dobijaju deklarisane prazne/default vrednosti.
  Atomic WHERE revision sprečava last-write-wins; konflikt je 409, bez izmene.
- Identifikatori, vlasništvo i revizija su relacione kolone; tipizovan sadržaj
  malog profila je JSONB validiran Pydantic modelom. Nema proizvoljnog schema engine-a.
- `withheld_fields` razlikuje eksplicitno odbijanje deljenja od neodgovorenog null.
  Polje ne može istovremeno imati withheld oznaku i vrednost. Partner preference
  imaju unknown/any/selected ili age range; orijentacija nije automatski filter.
- Odrasli raspon je 18–120, integer; nema tihog pretvaranja true ili tekstualnog
  broja u godine. Age range je celovit i uređen. Nepotrebni skriveni izbori nisu
  dozvoljeni u pogrešnom režimu. Pitanja/pravila matching-a tek dolaze u P04/P05.

### Web lifecycle i refactor pregled

Route gate i Query drže sesiju; privatni ključevi uključuju account ID. CSRF
transport čita iz aktuelnog session query-ja, bez zasebne kopije server state-a.
Promena identiteta iz mutation ili refetch-a otkazuje/uklanja tuđ privatni keš;
zakasneli mutation odgovor ne sme da ga ponovo popuni. Forma se remount-uje pri
promeni account-a. Ovo pokrivaju i API context provera i kasni-response unit test.

RHF je jedini vlasnik form vrednosti. Baseline revizija je draft metadata; dirty
forma ne prati tiho background refetch. Save resetuje baseline tek na uspeh;
409 zadržava draft, a reload/discard/signout traže jasan izbor. Pending submit
zaključava kontrole; error ref je povezan sa stvarnim MUI inputima.

Izdvojeni su AboutFields/PartnerFields, fokusirane ProfileTextField/ProfileSelect
kontrole i checkbox ChoiceGroup sa stvarnim potrošačima. Transport normalizacija
i session cache cleanup su zajedničko ponašanje. Nije uveden generički CRUD/form
framework niti service/repository lanac na frontendu. DB unique exception mapira
repository u domenski ProfileAlreadyExists; politika rate limita ostaje u use-case
servisu, dok repository implementira zaključavanje/atomsko rezervisanje pokušaja.

Četiri prolaza dogovorena sa korisnikom: P02+P03, P04, P05+P06, P07. Nakon svakog
revidirati odgovornosti, stvarne duplikate, query/session granice i acceptance
provere. Sledeća prirodna apstrakcija form ponašanja zavisi od stvarnog P04 editora,
ne od hipotetičkog budućeg engine-a.

Dizajn je proveren prema zvaničnim smernicama za
[FastAPI password hashing](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/),
[OWASP CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
i [session lifecycle](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
To nije tvrdnja da je odrađen nezavisan security audit ili produkciono prihvatanje.


## P04 — nepromenljiv katalog i istorija odgovora

Feature questionnaires ima svoj router/schemas/service/persistence, čista pravila
validacije i ORM modele. Svi pozivi zahtevaju postojeći session/account kontekst;
čitanje ili izmena odgovora proverava vlasništvo profila unutar use-case transakcije,
a PUT i CSRF. Poznavanje verzije ili UUID-a ne otvara tuđe odgovore.

`questionnaire_versions` čuva objavljenu JSONB definiciju i SHA-256 checksum nad
kanonskim izvornim JSON snapshot-om. Pri čitanju se proverava checksum i model.
Hash se računa nad sačuvanim JSON-om, bez dodavanja novih default polja iz buduće
Pydantic šeme. Migracija 0003 sadrži zamrznutu definiciju; ne uvozi promenljivi
runtime resource. Test poredi core_v1.json sa objavljenim migracionim katalogom.
Objavljena pitanja se menjaju novom verzijom i migracijom, nikada UPDATE-om.
DB trigger odbija UPDATE i DELETE kataloga.

`answer_sets` povezuje vlasnikov profil i verziju, sa unique parom
profile/version i head revizijom. `answer_revisions` čuva svaki
snapshot i odvojene brojače napretka. Head sadržaj se ne duplira. Trigger odbija
UPDATE istorije; DELETE nije blokiran kako bi buduće brisanje profila preko FK
cascade uklonilo i privatne revizije. Katalog ostaje. UI za brisanje je P07.

Prvi GET vraća prazno stanje revision=0 bez upisa. PUT je puna zamena snapshot-a
sa expected_revision: izostavljena pitanja su unanswered, nije PATCH. PG insert
on conflict / uslovni UPDATE štiti prvo i svako naredno čuvanje; head i nova
istorijska revizija upisuju se u istoj transakciji. Konkurentni zahtev vraća 409,
bez prepisivanja drafta. Istorija i katalog koriste bounded keyset paginaciju
(default 10, najviše 50); istorijska lista učitava metadata bez JSON odgovora.
Istorijski GET koristi precizan version/revision, uz istu proveru vlasnika.

Web kanonizuje ulaz na URL sa eksplicitnom verzijom pre otvaranja editora; promena
current verzije u pozadini ne prebacuje dirty draft. Svih 18 RHF vrednosti ostaje
sačuvano pri menjanju sekcija. Prva greška otvara odgovarajuću sekciju i fokusira
stvarni input. Prethodne revizije su readonly; dirty navigacija, reload i signout
traže izbor. Nema kopiranja odgovora između verzija ili private localStorage-a.
Query ključevi uključuju account/profile/version/revision.

Refactor pregled: deljeni AuthenticatedPage, WorkspaceHeader, useUnsavedChanges,
UnsavedNavigationDialog i ChoiceGroup sada imaju stvarne profil/upitnik potrošače.
setPrivateQueryData centralizuje proveru aktuelnog naloga pre kasnog mutation
upisa u keš. Nije uveden generički form/schema engine. AnswerCard ostaje lokalni
renderer dve podržane vrste pitanja; dodatno razdvajanje ima smisla ako se dodaju
nove vrste ili nezavisna složenost, ne samo zbog broja linija.

Migracija 0003 je primenjena pre otkrivenih kozmetičkih Ruff I001/E501 upozorenja.
Nije menjana naknadno: samo ta datoteka ima dokumentovan per-file ignore tih
pravila. Ostali lint i format check ostaju uključeni.


## P05/P06 — comparison boundary i reproduktivnost

`compatibility/` poseduje schemas/router/service/persistence/models, čista pravila
u rules.py i eksplicitni ruleset version/checksum manifest. Izdvojeni
questionnaires/catalog.validated_definition sada ima dva stvarna potrošača;
checksum i validacija objavljenih pitanja nisu kopirani u drugi servis.

Migracija 0004 zamrzava tri sintetička fixture-a, odvojeno od account/profiles.
`demo_candidates` nema vlasnika niti privatni account ID: to je izričito objavljen
demo katalog sa profilom/odgovorima i fiksnom revizijom. Runtime ne nudi njegovu
izmenu. Trigger sprečava UPDATE sadržaja/ID-a/revizije; novi sadržaj traži novi ID.
Enabled se može opozvati administrativno u bazi; list/detail/create i čitanje već
sačuvanog rezultata ponovo proveravaju enabled. Ne koristi se whitelist email-a
ili UUID drugog naloga kao prečica za pristup privatnim podacima.

`comparison_runs` pripada vlasnikovom profilu. Čuva request metadata i tipizovani
rezultat sa rules/questionnaire checksum-om, profile/answer/candidate revizijama,
razlozima, accepted/observed choice vrednostima i tačnim ponderisanim zbirovima.
Ne kopira kompletan profil, orijentaciju, slobodan tekst ili beleške u rezultat.
DB trigger odbija UPDATE rezultata; profile FK cascade briše izvedene run-ove.
P07 dodaje korisnički tok za brisanje/export, a P12 mora obuhvatiti kvote/retention
pre javnog interaktivnog sandbox-a. Ne postoji neograničena javna comparison ruta.

Service autorizuje sesiju/account u transakciji (CSRF za POST). Repository čita
vlasnikov profil i head odgovor JOIN-om u jednom SQL snapshot-u: nema kombinovanja
profile/answer revizija iz odvojenih trenutaka. Request obavezno nosi očekivane
profile/answer/candidate revizije; drugačiji snapshot daje 409. Rezultat nastaje nad
pročitanim konzistentnim parom. Paralelna izmena nakon čitanja ne menja original;
GET ponovo poredi current revizije i vraća stale, uz proveru vlasništva i kandidata.

Request UUID + unique(profile_id, request_id) obezbeđuju idempotentnost i za
konkurentni POST. Ponavljanje istog tela vraća isti rezultat; ista UUID sa drugim
telom daje request_reused 409. Browser čuva pokušaj samo u memoriji dok su ulazi
isti, pa posle izgubljenog odgovora može vratiti original bez duplog run-a. Promena
ulaza dobija novu UUID. Nema automatskog mutation retry-ja.

GET `/comparisons/candidates` ima bounded keyset paginaciju (default10/max20),
GET `/comparisons/candidates/{id}` vraća objavljene izvore i definiciju;
POST `/comparisons` i GET `/comparisons/{uuid}` vraćaju privatni rezultat.
Svaki privatni read ponovo proverava pristup, a ne samo postojanje snapshot-a.
Stari run ostaje nepromenljiv nakon izmene ulaza, ali opoziv kandidata, brisanje
vlasnikovog profila ili brisanje referencirane answer revizije onemogućava pristup
i istorijskom run-u. Svaki read proverava da izvorna answer revizija još postoji.
P07 mora fizički ukloniti i izvedene run-ove pri source purge/export cleanup-u;
read provera je dodatna zaštita, a ne zamena za taj lifecycle.

Frontend deli samo transport/session/form primitives. ComparisonApi validira
runtime odgovor i koristi generisane TS tipove. Query ključevi su account-scoped;
mutation cache upis i navigacija su zaštićeni od promene naloga i unmount-a.
ComparePage/RunComparison/CandidatePreview/DirectionPanel/ResultPage imaju jasne
odgovornosti; frontend ne računa scoring. URL čuva javni synthetic candidate ID,
result ID ili question ključ, nikada tekst odgovora. P04 source link otvara oblast
odgovarajućeg pitanja i istorijsku reviziju; nema generičkog form engine-a.

Refactor provera je uklonila i duplikat imena pytest modula (unit fajl sada
`test_questionnaire_rules.py`), pa ceo `uv run pytest` radi zajedno. Browser testovi
imaju run-specific disposable schema i per-test reset samo LoginThrottle redova
u toj šemi, zato što svi scenariji dele istu loopback IP. Produkcioni 5/account i
30/IP limiti nisu menjani; dedicated API throttle testovi ostaju uključeni.


## P07 — izvori, redigovan export i fizički purge

Sources, privacy i exports imaju svoje router/service/persistence module. Sources
čuva originalni title/body/survey_question, immutable revizije i serversko poreklo
manual/example/manual_edit sa referencom na verzionisan primer/prethodnu reviziju.
Survey je kratak tekstualni odgovor na eksplicitno pitanje; strukturisani upitnik
ostaje zaseban P04 feature. Kind izvora se ne menja. Nema AI interpretacije ili
uticaja na scoring pre P08 potvrde. API ne prima proizvoljan provenance objekat.

Fingerprint je SHA-256 nad kind + NFC/whitespace-normalizovanim tekstom/pitanjem;
title ne utiče na deduplikaciju. Sačuvani original se ne normalizuje. Unique po
profile/fingerprint štiti i konkurentne upise; duplicate je 409, a forma ostaje.
Nema automatskog POST retry-ja. Isti tekst drugog profila nije duplikat tog korisnika.
Lokalni limiti: 50 izvora po profilu, 25 revizija po izvoru, title120/body5000/prompt300.
Istorija/lista imaju bounded paginaciju; UPDATE source_revisions odbija DB trigger.

0005_sources_privacy dodaje profile.data_revision sa backfill=1 za postojeće
profile (profile payload/revision ostaju isti), zatim uklanja privremeni SQL default.
Source/answer/comparison/profile write operacije zaključavaju vlasnikov Profile i
menjaju data_revision u istoj transakciji. Redosled: session/account → profile →
child podaci. Comparison idempotentni replay ne stvara novi upis. To je ugovor i za
buduće P08 use-case-ove; nema poziva modelu/mreži dok se lock drži.

Data overview pod profile lock-om vraća konzistentne brojače i token. Export i
potvrda purge-a nose tačan profile ID + expected_data_revision. Ako je drugi tab
nešto sačuvao, vraća se data_changed 409, bez prećutne zamene potvrde novim tokenom.
Individualni source DELETE koristi expected source revision i isti profile lock.
Source head se posle čekanja na lock ponovo čita da ne ostane stara ORM vrednost.

Questionnaire purge fizički briše sve njegove comparison run-ove (i one sa input
revision=0), answer set i istoriju. Profile purge FK cascade-om briše sources,
source revisions, answer sets/revisions i comparison run-ove. Login/account i
objavljeni katalog ostaju. Izmena/brisanje komentara ne briše nezavisne comparison
run-ove: oni trenutno nemaju comment source dependency. P08 mora dodati zavisnosti
za svoje proposals/izvedene odgovore; videti R01 u PYTHON_REVIEW.

Export je POST sa CSRF/account kontekstom. Snapshot se potpuno validira/generiše
pre HTTP odgovora; nema dugog stream-a sa otvorenom DB transakcijom, DB export
tabele, javnog file URL-a ili server fajla koji bi ostao posle purge-a. Limit je
2.000 zapisa i 2 MiB UTF-8, uz kontrolisani 413 bez delimičnog fajla.

JSONL prva linija je manifest (format_version, export_id, UTC generated_at,
synthetic_only, redaction_policy, includes_text, data_revision, record_count i SHA-256
preostalih tačnih UTF-8 linija sa newline delimiterima). Ostale linije su typed
questionnaire/source/answers/comparison record-i. Diskriminisani Pydantic modeli
su ugovor, `api/contracts/dataset.schema.json` je generisan artefakt i deo drift check-a.
Export identifikatori su lokalni source-N/comparison-N; interni DB/owner ID-jevi ne izlaze.

Default projekcija izostavlja profile identitet/orijentaciju/preference granice,
raw source title/body/prompt, tekstualna pitanja i sve notes/self_text/partner_text
kolone. Zadržava eksplicitne choice odgovore (uključujući 0/false/unknown/skip),
provenance/revizije, objavljene questionnaire definicije i comparison ponderisane
zbirove. Ne izvozi profile-boundary findings/eligibility. Zato default nije potpuni
replay privatnih profilnih granica; to je nameran redaction tradeoff. Include_text
opt-in dodaje samo sintetički source text/notes/free-text answers, nikada profile
identitet. To nije automatski PII detektor ili anonimizacija stvarnih osoba.

Dataset serializer dodatno odbija text polja u redigovanom režimu i nepoznate
record atribute. Export preskače run-ove sa opozvanim kandidatom ili obrisanom
izvornom answer revizijom. Lokalno već preuzet fajl ne može da se opozove; UI to
objašnjava. Sve uključene source/answer istorije su unutar istog autorizovanog snapshot-a.

Web transport podržava DELETE i blob download, uz čitanje malog JSON error envelope-a
iz blob error odgovora, isti CSRF/account/session mehanizam i bez raw error prikaza.
Purge čisti privatni history/result keš. Historical source/answer query više nemaju
Infinity staleTime: nepromenljiv sadržaj i pravo pristupa nisu ista stvar. Pri
ponovnom ulasku/fokusu readonly UI čeka serversku proveru, pa brisanje iz drugog
taba ne vraća obrisan tekst kroz Back navigaciju. Dirty current editor i dalje
čuva draft pri običnom refetch-u/409.

Pregled Python granica, konkretne ispravke i sledeći AI ugovor:
[PYTHON_REVIEW.md](./PYTHON_REVIEW.md). Nove zavisnosti nisu dodavane. main pri
startup-u koristi javni app.openapi() da pripremi included rute/validatore pre
konkurentnih zahteva i da rano prijavi nevalidan ugovor; nema DB poziva u tom koraku.
