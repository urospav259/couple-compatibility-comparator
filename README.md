# Dating POC / Compatibility Lab

Portfolio web i Python API za objašnjivo poređenje preferencija sintetičkih odraslih
profila. Implementirani su ne-AI tokovi P00–P07: demo sesije, privatni profili,
verzionisani upitnik, obostrano poređenje, izvori sa istorijom, redigovan export i
brisanje podataka. FastAPI, React/MUI, PostgreSQL/Alembic, generisani ugovori,
izolovane test baze i CI konfiguracija čine osnovu projekta. Sledeći je P08:
AI predlozi sa fake providerom i eksplicitnom korisničkom potvrdom.

## Lokalno pokretanje

Potrebni su Docker Desktop, Node iz `.nvmrc`, pnpm 11.1.3 i
[uv 0.13.13](https://docs.astral.sh/uv/getting-started/installation/).
`uv` mora biti na PATH-u (lokalno je instaliran u `~/.local/bin`). Python 3.13.18
se upravlja preko uv-a i `api/.python-version`, bez zamene sistemskog Pythona.

Iz root-a projekta:

```bash
nvm use
export PATH="$HOME/.local/bin:$PATH"
pnpm install --frozen-lockfile
uv --directory api sync --locked
# Samo prvi put, ako api/.env još ne postoji:
cp api/.env.example api/.env
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev:api
```

U drugom terminalu, iz istog root-a:

```bash
nvm use
pnpm dev:web
```

Web: <http://127.0.0.1:5173>. API dokumentacija:
<http://127.0.0.1:8000/api/docs>. Portovi su strogi: zauzet port prijavljuje grešku,
ne bira neprimetno drugi. Zaustavi dev proces pre browser testova.

`infra/compose.yaml` kreira samo dating-poc servise. Razvojni PostgreSQL je na
`127.0.0.1:55432`, testni na `127.0.0.1:55433`, bez menjanja baza na 5432.
Primeri lozinki su javni lokalni development fixture-i, ne produkcione tajne.
Demo nalozi: `maya@example.com` i `noah@example.com`, oba sa javnom lokalnom
fixture lozinkom `DemoOnly!2026`. Maya ima početni profil, Noah je pri prvom seedu
prazan. Dugmad na login ekranu popunjavaju kredencijale. Seed ne resetuje izmene.
Ne koristiti stvarne lične podatke. Detaljno: [demo i ručni QA](./docs/DEMO_AND_QA.md).

P04 dodaje aditivnu migraciju `0003_questionnaires`: katalog `core-v1` sa 18 pitanja
i istoriju odgovora. Za postojeću lokalnu bazu dovoljan je `pnpm db:migrate`;
reset i novi seed nisu potrebni. Katalog se upisuje migracijom. Posle čuvanja
profila izaberi **Continue to questionnaire**, ili otvori `/questionnaire`.
Delimičan upitnik može da se sačuva; tekst još ne prolazi AI obradu ili scoring.

P05/P06 dodaju `0004_comparisons`: tri objavljena sintetička kandidata (Alex,
Sam, Taylor) i privatne sačuvane rezultate. Za postojeću bazu: `pnpm db:migrate`;
reset i novi seed nisu potrebni. Profil → upitnik → **Continue to comparison**,
ili **Compare** u navigaciji. Rezultat je sačuvan na `/compare/{id}` i označen
kao zastareo posle izmene ulaza. Nema pristupa tuđim privatnim nalozima niti AI-ja.

P07 dodaje `0005_sources_privacy`: verzionisane izvore i data_revision za bezbedan
export/purge. Dovoljan je `pnpm db:migrate`, bez resetovanja ili novog seeda.
**Sources** nudi simulirane komentare, odgovore na kratke ankete i sintetičke primere;
**My data** nudi JSONL export i potvrđeno brisanje. Izvori još ne utiču na score.
Podrazumevani export izostavlja slobodan tekst/identitet; uključivanje sintetičkog
teksta je eksplicitna opcija. Server ne čuva export fajlove. Brisanje profila zadržava
login nalog, pa prazan tok može ponovo da se prođe.

## Provere

```bash
pnpm check
pnpm build
pnpm db:test:up
TEST_DATABASE_URL=postgresql+psycopg://dating:dating-test-only@127.0.0.1:55433/dating_poc_test pnpm test:integration
pnpm --filter @dating-poc/web exec playwright install chromium
pnpm test:e2e
```

`pnpm check` obuhvata Python lint/format/mypy/unit, web lint/TypeScript/unit i
proveru da OpenAPI i generisani TS tipovi nisu zastareli. `pnpm build` pravi wheel,
source distribution i produkcioni web bundle. Integracioni test koristi jedinstvenu
privremenu šemu u izričitoj test bazi, proverava upgrade/model parity/ponovni
upgrade/downgrade/novi upgrade i čisti samo svoju šemu.

Browser runner odbija bazu koja se ne zove `dating_poc_test`, kreira posebnu
privremenu šemu, primenjuje migracije i seed u nju i pokreće sopstvene API/web procese.
Po završetku briše samo svoju test šemu; razvojne podatke ne menja. Podrazumevano koristi zaseban
testni kontejner na 55433; CI može da prosledi `TEST_DATABASE_URL`. Testira desktop,
mobilni viewport i oporavak posle nedostupnosti servisa. Nisu to native/device testovi.

Posle izmene javnih API šema:

```bash
pnpm contracts:generate
pnpm contracts:check
```

Generisani fajlovi su `api/contracts/openapi.json` i
`web/src/api/generated/schema.ts`, uz `api/contracts/dataset.schema.json` za JSONL
record-e; ne uređuju se ručno. Izvoz ne traži živu bazu.

## Arhitektura i nastavak

- [AGENTS.md](./AGENTS.md): pravila rada i obavezno čitanje.
- [Specifikacija](./docs/PRODUCT_SPEC.md): ponašanje, scope i AI koncept.
- [Tehničke odluke](./docs/TECH_DECISIONS.md): stack, runtime i granice.
- [Pregled Python arhitekture](./docs/PYTHON_REVIEW.md): nalaz, urađen refactor i konkretan AI handoff.
- [Plan izrade](./docs/IMPLEMENTATION_PLAN.md): status i dokazi po zadacima.
- Smernice: [API](./api/AGENTS.md), [web](./web/AGENTS.md),
  [analiza](./analysis/AGENTS.md).

UI → Query hook → domenska API klasa → zajednički HTTP transport → FastAPI.
API HTTP sloj → use-case → repository → PostgreSQL. Čiste funkcije obostranih pravila su u `compatibility/rules.py`. AI i analitičke zavisnosti nisu deo runtime-a ove osnove.

CI je pripremljen u `.github/workflows/checks.yml`; lokalne ekvivalentne provere
su izvršene. GitHub workflow još nije pokrenut. Nema deployment-a, Git init-a,
commita ili promene Trainingator/CMS koda.

Za novi kontekst: otvoriti ovaj root, pročitati AGENTS i tri docs dokumenta,
proveriti aktuelni plan i nastaviti sa P08. Korisnik je odobrio postepenu izradu
ne-AI dela i čest pregled mogućnosti za refactor; posle svake celine upisati
provere i konkretan sledeći korak. Ne tražiti ponovo dozvolu za već odobreni kod.
