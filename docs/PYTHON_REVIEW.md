# Python pregled i spremnost za AI fazu

Pregled: 7. decembar 2026, posle P07. Ovo je pregled postojećeg koda i lokalnih
provera, ne nezavisna sertifikacija bezbednosti ili tvrdnja o produkcionoj spremnosti.

## Zaključak

Struktura odgovara ovom obimu portfolio aplikacije: modularni monolit sa jasnim
feature granicama, kratkim transakcijama i determinističkim pravilima. Nema razloga
za prepisivanje u drugi framework, mikroservise, univerzalni BaseService ili
obavezni async. Sinhroni FastAPI endpoint-i odgovaraju izabranom sync psycopg/SQLAlchemy
putu. Fokus naredne faze je nov AI tok, ne prepakivanje postojeće arhitekture.

| Oblast | Šta je provereno | Stanje |
| --- | --- | --- |
| Organizacija | identity, profiles, questionnaires, compatibility, sources, privacy, exports i health; main sastavlja resurse/rute | Jasne odgovornosti, bez service locator-a |
| HTTP granica | APIRouter, Pydantic DTO, extra=forbid na unosu, namerna strict validacija brojeva/boolean-a, normalizovane greške | Backend ugovor je autoritativan; TS se generiše |
| Pravila | Bez HTTP/SQL poziva u comparison pravilima; oba smera, unknown/skip/any/0, odvojeni dealbreaker i coverage | Pokriveno unit testovima, bez pretpostavki iz slobodnog teksta |
| Persistence | SQLAlchemy typed Mapped modeli, repository SQL, service use-case transakcije | Sesija po operaciji; nema deljene Session između thread-ova |
| Konkurentnost | Session/account provera → profile lock → izmena; expected revizije, unique constraints, idempotentni comparison request | PG/API testovi pokrivaju konkurentne upise i purge |
| Privatnost | Vlasništvo svake rute, CSRF writes/DELETE/export, epoch privatnih podataka, fizički purge i backend read provere | Snapshot ne daje trajno pravo pristupa obrisanom izvoru |
| Export | Verziona JSONL šema, runtime validacija, eksplicitna redakcija, checksum, ograničenja veličine | Bez trajnih server export fajlova; tekst samo na opt-in |
| Python stil | Python 3.13, src paket, uv lock, PEP 8/Ruff, strict mypy, aware UTC vremena, eksplicitan UTF-8 | Bez Any/type-ignore prečica u aplikacionom kodu |
| Migracije | Aditivna 0005, backfill sačuvanih profila, model parity, downgrade/ponovni upgrade u test šemama | Primenjene stare migracije nisu menjane |

Podela schemas/service/persistence je praktična granica, ne pravilo da svaka
funkcija mora imati klasu i interfejs. Pydantic modeli i mali read modeli ne traže
još jedan mapper sloj samo radi ceremonije. Čiste funkcije ostaju funkcije;
servisi imaju stvarne resurse/sessionmaker, a ORM ne izlazi kao javni HTTP odgovor.

## Konkretne ispravke u ovom pregledu

1. Domenski `DomainError` je izdvojen u exceptions.py. errors.py sada ostaje HTTP
   prevodilac/handler; čisti export kod ne uvozi FastAPI adapter da bi podigao grešku.
2. InputSnapshot zamenjuje nejasan tuple/indekse ulaza poređenja. Javno ponašanje
   i verzija pravila se nisu promenili.
3. Profile data_revision i zajednički redosled zaključavanja štite export i potvrdu
   brisanja od novih izmena u drugom tabu. Sve postojeće privatne write putanje su
   uključene; comparison retry sa istim request UUID-om ne pravi novi run.
4. Pydantic i response validation greške nad sačuvanim podacima vraćaju sanitizovan
   503, bez privatnog payload-a u odgovoru ili automatskom traceback-u te greške.
5. Export ima diskriminisanu JSONL record šemu i proveru redaction politike pri
   kodiranju, ne samo ručno sastavljen dict i naziv fajla. Nepoznati ID/PII ključevi
   nisu dozvoljeni u record modelima. To nije automatsko prepoznavanje PII u tekstu.
6. Privatne historical source/answer query putanje proveravaju pristup pri
   ponovnom ulasku/fokusu. Tokom te provere readonly UI ne prikazuje stari snapshot.
   Nepromenljiv sadržaj ne znači neograničen pristup nakon brisanja u drugom tabu.
7. Test aplikacije/lifespan-i se grade serijski, a nezavisni HTTP zahtevi ostaju
   paralelni. Preostali FastAPI/Pydantic problem lenje kompilacije included ruta
   rešava se javnim app.openapi() pri startup-u, pre paralelnih zahteva. Nema
   monkeypatch-a framework-a, filtera upozorenja ili eksperimentalnog runtime flag-a.
8. Unos/izmena izvora je izdvojen od JSONL exporta i lifecycle purge-a. Zajednički
   helper-i imaju stvarne potrošače; nije dodat generički CRUD/form engine.

## Spremno za P08

Postoje originalni izvori, immutable revizije, serversko poreklo, autorski primeri,
bounded unos/deduplikacija, eksplicitni odgovori, verzionisana pravila, privatni
rezultati, purge i redigovan export. AI zavisnosti i ključevi nisu potrebni za te tokove.

P08 i dalje mora da implementira sledeće, pre nego što se model poveže:

- ExtractionRun/Proposal i statusi, source ID + tačna revizija, evidence span,
  prompt/schema/provider verzije i eksplicitni accept/edit/reject. Bez automatskog
  menjanja profila, bez inferred sensitive traits ili prevazilaženja direktnog odgovora.
- Kratka autorizovana transakcija za snapshot, zatim model poziv van DB transakcije;
  pre potvrde ponovo proveriti source head/ownership i relevantne answer revizije.
- Source edit/delete mora poništiti pristup zavisnim proposal/run podacima. Dodati
  FK cascade i serversku proveru revizija, kao i fizički cleanup izvedenih podataka.
  Današnji comparison run-ovi ne zavise od komentara, pa comment edit ne menja score.
- Server-controlled answer provenance: ne dodavati write DTO polje kojim klijent
  sam može tvrditi da je odgovor prihvaćeni AI nalaz. Direktan unos i potvrda predloga
  su odvojeni use-case-ovi. Stari direct answer snapshot-i ostaju čitljivi.
- Svaki novi privatni write poštuje profile lock/data_revision ugovor, uz dodatne
  konkretne source/proposal revizije. Provider nije pozvan dok se taj lock drži.
- Fake provider u obaveznim testovima; timeout/refusal/schema/evidence/negation/
  sarcasm/stale-confirm/dedup slučajevi. Stvarni provider i budžet su P09/O03.

## Preostale stavke

| ID | Vlasnik | Uticaj i kriterijum zatvaranja |
| --- | --- | --- |
| R01 | P08 | Implementirati source → proposal → confirmation lifecycle gore, sa testom brisanja/izmene izvora i bez forged provenance-a |
| R02 | P12 | Pre javnog sandbox-a: kvote i retention za answer/comparison istoriju, session/throttle cleanup, trusted proxy politika, HTTPS, secrets i backup/restore smoke |
| R03 | P11 / QA | Stvarni uređaj, keyboard-only/screen reader, error recovery i product prihvatanje pitanja/pravila; browser viewport test nije zamena za uređaj |
| R04 | P11 | Portfolio završnica: primeri rezultata, arhitekturni prikaz, demo snimak, CI na GitHub-u i eventualni route chunk/performance pregled prema merenju |
| R05 | O05 / budući scope | Stvarni korisnici/saglasnost/deletion/backup politike pre realnih podataka; sada je isključivo sintetički demo |

Jedan nasleđeni Ruff per-file izuzetak za kozmetiku već primenjene 0003 migracije
je nameran i dokumentovan. Nije opravdanje za nove lint izuzetke ili menjanje
primenjene migracione istorije. Ovo nije dependency vulnerability audit ili pen-test.

## Referentni standardi i dokaz

Pregled je upoređen sa zvaničnim smernicama za
[FastAPI APIRouter/module podelu](https://fastapi.tiangolo.com/tutorial/bigger-applications/),
[SQLAlchemy session/transaction lifecycle](https://docs.sqlalchemy.org/en/21/orm/session_basics.html)
i [Pydantic validatore](https://pydantic.dev/docs/validation/latest/concepts/validators/).
To su smernice; konkretna kompatibilnost zaključanih verzija proverena je lokalnim
lint/type/test/build komandama, bez automatskog upgrade-a zavisnosti.

Aktuelni brojevi i rezultati su u [planu izrade](./IMPLEMENTATION_PLAN.md), a
reproduktivne ručne provere u [demo/QA dokumentu](./DEMO_AND_QA.md). Posebno je
izvršen ceo Python suite sa `-W error`; upozorenja nisu preskočena konfiguracijom.
