# Lokalni demo i ručna provera — P02–P07

Samo izmišljene odrasle osobe. Nalozi ispod su javni lokalni fixture-i, ne stvarni
korisnici ili produkcioni kredencijali. Nema signup-a, mejlova niti AI poziva.

## Pokretanje

Iz `/home/uros/Projects/dating-poc`, uz Docker Desktop:

```bash
nvm use
export PATH="$HOME/.local/bin:$PATH"
pnpm install --frozen-lockfile
uv --directory api sync --locked
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

U drugom terminalu: `pnpm dev:web`. Otvori <http://127.0.0.1:5173> i izaberi
**Open the demo**. Ako prvi put postavljaš okruženje, najpre napravi `api/.env`
iz `api/.env.example` prema README-u. Ne prepisuj postojeći env fajl.

Nova aditivna migracija je `0002_identity_profiles`: accounts, auth_sessions,
login_throttles i profiles. Nema reseta/seeda pri startup-u. `db:seed` je eksplicitan
idempotentan korak: dodaje nedostajuće demo naloge, čuva postojeće profile, lozinke
ako su ranije promenjene i korisničke izmene. Odbijen je u production režimu.

## Demo pristup

| Nalog | Email | Lozinka | Prvi seed |
| --- | --- | --- | --- |
| Maya | maya@example.com | DemoOnly!2026 | Profil sa nekoliko popunjenih podataka |
| Noah | noah@example.com | DemoOnly!2026 | Prazan profil |

Dugmad na login ekranu popunjavaju ove fixture kredencijale; i dalje biraš Sign in.
Nema zajedničkog workspace-a između ova dva naloga. Izvor fixture-a je
`api/src/compatibility_lab/identity/demo_accounts.json`; seed i web koriste isti
fajl. Zato dugme i dokumentacija ne zavise od zasebne ručno održavane lozinke.
Javni interaktivni demo nije pušten; to ostaje P12 sa posebnom izolacijom/kvotama.

## Scenariji za ručno kliktanje

1. **Zaštićeni ulaz i login:** direktno otvori `/profile` bez sesije. Prikazuje se
   login. Probaj pogrešnu lozinku, zatim tačnu: greška je vidljiva, unos sačuvan.
2. **Prazan profil:** prijavi Noah prvi put. Vidi se sledeći korak, ne prazan ekran.
   Submit bez imena prikazuje grešku i fokusira ime. Unesi ime i kreiraj profil;
   ostali podaci su opcioni. Posle reload-a sačuvani podaci ostaju. Ako si Noah
   već popunio, seed ga neće isprazniti; E2E ovo proverava na svežim fixture nalozima.
3. **Lični podaci:** probaj uzrast 17 ili neceo broj — nema upisa. Proveri Gender,
   self-described opis, opcionu orijentaciju i Prefer not to say. Označeno withheld
   polje se ne čuva sa vrednošću. Posle uspešnog čuvanja polje bez vrednosti i
   oznaka privatnosti ostaju dosledni; ne izvodi se ništa automatski iz drugih polja.
4. **Očekivanja partnera:** odvojeno podesi gender/age/intention. Not answered yet,
   No preference i Choose specific options nisu ista stvar. Za specific izaberi
   bar jednu opciju. Za age range minimum ne može biti veći od maksimuma.
   Promena režima ne šalje skrivene stare izbore/bounds iz drugog režima.
5. **Draft i navigacija:** promeni ime bez čuvanja pa klikni Back to lab. Keep
   editing zadržava unos; Discard and leave napušta formu. Probaj i Sign out sa
   draftom — traži izričit izbor. Browser reload/tab close koristi native upozorenje.
6. **Dva taba:** oba otvore istu verziju profila. U drugom izmeni draft, u prvom
   sačuvaj drugačiju izmenu. Save iz drugog taba prijavljuje konflikt i čuva draft.
   Reload latest traži potvrdu; tek Reload profile zamenjuje draft novim podacima.
7. **Promena naloga:** sign out Maya, zatim sign in Noah. Ne prikazuje se Mayin
   profil ili draft. Ako drugi tab promeni nalog dok prvi uređuje, stari tab ne sme
   sačuvati stari unos u nov nalog; sesija se ponovo učitava bez automatskog replay-a.
8. **Mobilni prikaz:** ponovi kreiranje/izmenu u uskom viewport-u, otvaranje select
   menija, checkbox izbore i dijaloge. Forma nema horizontalni scroll. Pravi
   uređaj/tastatura/assistive technology i dalje zahtevaju ručno prihvatanje.

## API i automatika

Ugovor je na `/api/docs` i `/api/openapi.json`. Auth i transakcije su opisani u
[tehničkim odlukama](./TECH_DECISIONS.md). Za nove poslovne rute prvo generisati
ugovor sa `pnpm contracts:generate`; `pnpm check` odbija zastarele tipove.

```bash
pnpm check
pnpm db:test:up
TEST_DATABASE_URL=postgresql+psycopg://dating:dating-test-only@127.0.0.1:55433/dating_poc_test pnpm test:integration
pnpm test:e2e
pnpm build
```

API integracioni testovi imaju jedinstvenu privremenu šemu po testu; browser
runner kreira posebnu šemu po run-u i fixture naloge po scenariju. Migracije i
seed browser testa ne koriste razvojnu bazu niti održavaju zajednički writable
nalog između testova. Svoje šeme čiste po završetku. Nemoj paralelno držati dev
API/web na 8000/5173 i pokretati browser runner koji zahteva sopstvene procese.

## Šta još nije deo ove celine

P08 AI predlozi/korisnička potvrda sa fake providerom, P09 stvarni provider i
evaluacija, P10 Python analiza, P11 portfolio/QA završnica i P12 hosting. Nema
stvarnih AI poziva, klasifikacije osobe ili realnih korisnika. Sledeći je P08.


## P04 — upitnik, nastavak i istorija

Za postojeću bazu izvrši `pnpm db:migrate` (0003_questionnaires). Ne treba reset
ni novi seed. Zatim prijavljivanje → My profile → sačuvaj profil → Continue to
questionnaire. Posle toga postoji i Questionnaire link u privatnoj navigaciji.
Direktan `/questionnaire` na praznom nalogu nudi prvo kreiranje profila.

1. **Delimičan unos:** u Life plans odgovori na prvo pitanje i izaberi partner
   očekivanje. Ostala ostavi nepopunjena; Save progress mora uspeti. Reload i
   ponovno prijavljivanje vraćaju sačuvano. Nečuvane izmene traže discard potvrdu.
2. **Odvojena značenja:** probaj Not answered yet, Skip my answer i No preference.
   Važnost 0 ostaje nula nakon save/reload; uz nju dealbreaker nije dostupan.
   Sa konkretnim izbornim očekivanjem i važnošću 1–3 može da se uključi.
3. **Više oblasti:** popuni tekst u Communication, vrati se na Life plans i
   sačuvaj. Tekst mora ostati neizmenjen. Na tekstualnom pitanju nema automatskog
   dealbreaker-a, klasifikacije ili rezultata kompatibilnosti.
4. **Validacija:** uključi Write an answer bez teksta ili Choose acceptable answers
   bez izbora, pređi na drugu oblast i sačuvaj. Forma otvara oblast sa greškom i
   fokusira odgovarajuće polje. Preskakanje umesto odgovora dozvoljava nastavak.
5. **Istorija:** sačuvaj dva različita odgovora. Otvori Saved revisions → prethodnu
   reviziju: sadržaj je readonly i nema Save. Back to latest answers vraća aktuelni unos.
6. **Dva taba:** otvori isti upitnik, izmeni oba, sačuvaj prvi pa drugi. Drugi
   dobija konflikt bez gubitka drafta; Reload latest traži potvrdu i onda
   učitava sačuvano stanje.
7. **Opseg naloga:** odjavi se i prijavi kao drugi demo nalog. Nema prethodnih
   privatnih odgovora/istorije. Direktan tuđ profile ID na API-ju daje 404.
8. **Verzije:** development ima samo core-v1. Browser/API automatika dodaje drugu
   sintetičku verziju isključivo u test šemi i potvrđuje da nema automatskog prenosa
   odgovora i da v1 ostaje dostupan. Ne menjaj objavljeni katalog u razvojnoj bazi
   radi ručne provere; sledeća verzija traži novu migraciju.

Browser automatika obuhvata desktop i mobile viewport. Ručno proveriti stvarnu
mobilnu tastaturu, keyboard-only navigaciju i čitač ekrana; to nije pokriveno
samim responsive screenshot-om ili browser testovima.


## P05/P06 — poređenje i rezultat

Priprema: `pnpm db:migrate` za 0004_comparisons. Migracija objavljuje Alex, Sam i
Taylor fixture-e i tabelu privatnih rezultata. Ne traži reset baze ili novi seed.
Pokreni API/web u dva terminala kao u README-ju.

1. **Prazan nalog:** prijavi se kao demo bez profila i otvori Compare. Create my
   profile vodi na postojeću formu. Posle kreiranja možeš direktno da izabereš
   kandidata; prazan upitnik daje insufficient data, ne izmišljeni rezultat.
2. **Standardni tok:** sačuvaj profil, popuni nekoliko pitanja i partner kriterijuma,
   zatim Continue to comparison → Synthetic candidate → Alex → Compare saved profiles.
   Vide se oba smera, odvojeni boundaries, weighted alignment i data coverage.
3. **Prepreka:** u Plans about children izaberi partner očekivanje Does not want
   children, pozitivan importance i dealbreaker. Alex kaže Would like children.
   Rezultat prikazuje explicit obstacle bez obzira na druga slaganja. Oblast sa
   preprekom je otvorena; proširi ostale oblasti radi detalja.
4. **Asimetrija i unknown:** tvoj self izbor i tvoj accepted partner izbor mogu da
   se razlikuju. Proveri da dva smera daju nezavisne nalaze. Sam nema children
   odgovor, Taylor ima sparse podatke. To ostaje unknown i smanjuje coverage;
   ne računa se automatski kao slaganje ili neslaganje.
5. **Nula i tekst:** importance 0, No preference i slobodan tekst nisu pozitivni
   scoring kriterijumi. Rezultat objašnjava razlog. Nema AI klasifikacije teksta.
6. **Izvori:** Published synthetic answers prikazuje authored candidate podatke.
   U rezultatu View my saved answer otvara tačnu reviziju i oblast pitanja;
   readonly snapshot ne menja aktuelne odgovore. Edit my answers otvara current unos.
7. **Zastareo rezultat:** zapamti URL rezultata, izmeni i sačuvaj profil ili odgovor,
   vrati stari URL. Originalni nalazi i revizije ostaju isti, vidi se Inputs have
   changed. Compare current inputs → novi run koristi novu reviziju i novi URL.
8. **Ponovno učitavanje:** refresh sačuvanog result URL-a vraća isti rezultat iz API-ja.
   U slučaju mrežne greške ponovni Compare sa istim ulazima ponavlja isti request
   UUID. Automatika simulira izgubljen odgovor nakon uspešnog serverskog upisa.
9. **Izolacija:** odjavi se, sačekaj login ekran pa prijavi drugi nalog i otvori stari
   result URL. Mora biti unavailable; nema tuđih nalaza ili privatnih account-a u
   picker-u. Izmenjen ili nepostojeći ID ne otkriva sadržaj. Revocation kandidata,
   konkurentni request-i, CSRF i cascade purge dodatno su pokriveni API testovima.
10. **Mobilni/keyboard QA:** dropdown, oblasti, source link, save i povratak na
    poređenje bez horizontalnog scroll-a. Pravi uređaj/čitač ekrana i proizvodno
    prihvatanje pravila ostaju ručni QA zadatak.

Za novu verziju pitanja potrebna su objavljena comparison pravila; core-v2 iz
browser fixture-a namerno ne dobija automatski core-v1 scoring. Kandidati se ne
uređuju kroz UI; promena fixture sadržaja traži novu verzionisanu publikaciju.


## P07 — izvori, export i brisanje

Pokretanje i kredencijali ostaju kao iznad. Za postojeću lokalnu bazu dovoljan je
`pnpm db:migrate` za 0005_sources_privacy; reset i ponovni seed nisu potrebni.
Migracija dodaje izvore i data_revision, a zadržava postojeće profile/odgovore.

1. **Prazan početak:** otvori Sources bez profila → Create my profile. Kreiraj
   izmišljeni profil, zatim Sources → Add source. Upitnik nije preduslov za komentar.
2. **Primer/provenance:** Start with an example → A quote is not my belief → Save
   source. Otvara se Edit source. Izmeni tekst, sačuvaj i proveri source revisions:
   prva je example/examples-v1, sledeća manual_edit sa based_on_revision.
3. **Originalni sadržaj:** unesi razmake, više redova i slova č/ć/š/emoji; reload
   vraća isti tekst. Tekst koji citira tuđ stav ostaje tekst, nema AI zaključka.
4. **Survey:** Add source → Source kind: Survey response. Bez survey question
   Save pokazuje grešku/fokus; sa pitanjem se čuva odgovor. Kind je fiksan posle
   kreiranja. Kratka anketa je kontekst, odvojena od strukturisanog upitnika.
5. **Duplikat/limiti:** isti body i survey question uz drugačiji title/razmake ne
   stvara drugi izvor u istom profilu; 409 zadržava draft. UI opisuje limite
   50 izvora/25 revizija/5000 znakova body-ja. Drugi nalog ima zasebnu deduplikaciju.
6. **Draft/konflikt:** izmeni tekst i klikni drugi nav link ili Sign out. Mora
   postojati izbor da zadržiš unos. Otvori isti source u dva taba i sačuvaj različite
   izmene: drugi dobija 409 sa očuvanim draftom; Reload saved source traži potvrdu.
7. **Istorija:** Source revisions → stara revizija prikazuje readonly original i
   provenance. Nema Save. Back to current source vraća aktuelni editor.
8. **Redigovan export:** My data → Download JSONL bez checkbox-a. Prva linija ima
   format/redaction verziju, record_count i SHA-256 preostalih UTF-8 linija.
   Nema source title/body/prompt, text answers/notes, profila/orijentacije ili
   internih source/profile/run UUID-jeva. Choice 0/false/skip/unknown ostaju sačuvani.
9. **Text opt-in:** uključi Include fictional text and notes in this download.
   Preuzeti JSONL sada ima tačan source tekst i tekstualne odgovore/beleške, i
   includes_text=true u manifestu. Profilni identitet se ni tada ne izvozi.
   To nije PII detektor; koristiti samo izmišljene podatke. JSON šema je u
   `api/contracts/dataset.schema.json`. Granice su 2000 zapisa/2 MiB; nema partial fajla.
10. **Brisanje jednog izvora:** Delete source → potvrdi sve revizije. Izvor nestaje
    sa liste i stare revizije vraćaju unavailable. Drugi izvori/nezavisni rezultati
    poređenja ostaju, jer trenutno ne zavise od komentara.
11. **Brisanje upitnika:** napravi comparison sa praznim ili popunjenim upitnikom,
    pa My data → Delete core-v1 answers & results. Keep my data mora odustati;
    Permanently delete briše sve odgovore/revizije/rezultate tog izdanja. Izvori i
    profil ostaju. Stari result URL više nije dostupan.
12. **Stara potvrda:** otvori Delete all profile data dialog, zatim u drugom tabu
    sačuvaj novi source ili odgovor. Stari Permanently delete mora dobiti data_changed,
    bez brisanja novog unosa. Zatvori dialog → Reload data overview → nova potvrda.
13. **Purge profila:** Delete all profile data briše profil, sve odgovore/izvore/
    istorije/rezultate. Login ostaje; Create my profile ponovo vodi kroz prazan tok.
    Stari tab/UUID ne sme da upiše podatke novom profilu. Objavljeni kandidati ostaju.
14. **Već keširana istorija:** otvori staru source/answer reviziju, kroz SPA nav idi
    na My data, a u drugom tabu obriši izvor/upitnik. Browser Back na prethodnu
    reviziju mora ponovo proveriti API i prikazati unavailable, bez starog teksta.
15. **Drugi nalog/QA:** drugi demo nalog nema pristup tuđem source ID-ju, exportu,
    potvrdi brisanja ili result-u. Ponovi na mobilnom prikazu i pravom uređaju;
    proveriti tastaturu, fokus, čitač ekrana, download dijalog i povratak iz greške.

Server ne čuva export fajlove. Već preuzetu lokalnu kopiju korisnik briše zasebno;
serverski purge ne može da ukloni taj fajl sa uređaja. GitHub CI i device QA nisu
potvrđeni lokalnim Playwright viewport testovima.

Za kompletan Python suite, uključujući upozorenja kao greške:

```bash
TEST_DATABASE_URL=postgresql+psycopg://dating:dating-test-only@127.0.0.1:55433/dating_poc_test uv --directory api run --locked pytest -W error
```

Detaljan pregled arhitekture, ograničenja i sledeći AI korak:
[Python review](./PYTHON_REVIEW.md).
