# Predlog proizvoda — Compatibility Lab

## Namena i granice prve verzije

Sveden, profesionalan portfolio: nekoliko kompletnih tokova, kvalitetan API,
testovi, objašnjive odluke i stvaran prikaz ograničenja. Prva verzija koristi samo
izmišljene odrasle profile i simulirani sadržaj. Nema scraping-a društvenih mreža,
uvoza tuđih komentara, swipe feed-a, chata, plaćanja, geolokacije ili treninga modela.

Korisnik može uneti svoje preference i porediti ih sa unapred pripremljenim
sintetičkim profilom. U demou se te izmene odnose na izmišljenu personu; UI to
izričito objašnjava. Podrška stvarnim osobama zahteva zasebnu fazu privatnosti,
saglasnosti i identiteta; objavljena demo verzija ne prikuplja takve podatke.

## Profil, stav i očekivanje nisu isto

- Profil: pseudonim i eksplicitno uneseni podaci. Ako se prikazuje orijentacija,
  pol/rod ili slično, unos je opcion i nikada AI pretpostavka.
- Očekivanje: koga osoba želi da upozna, dozvoljen raspon godina, namera odnosa
  i sopstvene granice. Orijentacija sama nije pouzdan zamenski filter za izbor
  partnera; uslovi moraju biti eksplicitni i provereni u oba smera.
- Odgovor: sopstveni stav/navika, prihvatljive osobine partnera, važnost 0–3 i
  opciona oznaka da je konkretna razlika neprihvatljiva.
- Nepoznato, preskočeno, bez preferencije i eksplicitno „ne” su različite vrednosti.
  Nedostatak podatka nije ni slaganje ni konflikt.

Predlog: oko 18 pitanja u pet oblasti — životni planovi, svakodnevne navike,
odnos i komunikacija, slobodno vreme, lični prostor. Ne postoji opšta pretpostavka
da slične osobe bolje odgovaraju: poredi se i ono što druga osoba prihvata/želi.
Težine i dealbreaker-i moraju imati jasno opisano značenje, bez skrivenih kazni.

## Osnovni web tok

1. Početna: šta se poredi, primer rezultata i ulaz u sintetički demo.
2. Moj demo profil: osnovne preference i kratak pregled popunjenosti.
3. Upitnik/anketa: ponuđeni i kratki slobodni odgovori, važnost i očekivanje;
   čuvanje i nastavak, jasne greške, preskakanje pitanja.
4. Primeri komentara: korisnik napiše simulirani komentar ili izabere primer;
   tekst je neproveren izvor dok se ne potvrdi njegovo tumačenje.
5. Poređenje: izbor drugog dozvoljenog demo profila, pokretanje i rezultat.
6. Rezultat: podudarnosti, razlike, eksplicitne prepreke, nepoznato i pitanja za
   razgovor. Svaki nalaz vodi do izvora i prikazuje verziju pravila.
7. Podaci i privatnost: šta je sačuvano, kako obrisati/resetovati sopstveni demo
   prostor i da li je neki sadržaj poslat modelu.

Jedna glavna akcija po ekranu; sekundarne akcije su tiše. Bez dashboard-a sa
desetinama kartica. Prazno stanje nudi sledeći korak. Pokrivenost podataka je
odvojena od rezultata poređenja; početna stranica ne otkriva intimne preference.

## Determinističko poređenje — predlog pravila v1

Prvo odvojeno računati obostranu prihvatljivost eksplicitnih granica kao
`eligible`, `ineligible` ili `unknown`. Nepoznata granica ne daje automatski prolaz.
Jasan dealbreaker ostaje zaseban nalaz, ne može ga sakriti dobar prosek.
Moguće je pregledati konkretne razlike i kada par nije prihvatljiv.

Za podržano pitanje q funkcija pravila daje `match(A→B,q)` u [0,1] ili unknown.
To znači: koliko B-ov eksplicitni odgovor odgovara A-ovom eksplicitnom očekivanju.
Enum/set pitanja koriste definisanu tabelu pravila; skale imaju dokumentovanu
udaljenost; tekst bez potvrđenog tumačenja nije numerički odgovor.
Ne postoji univerzalno poređenje proizvoljnih stringova ili embedding sličnosti.

`alignment(A→B) = Σ(weight_A,q × match(A→B,q)) / Σ(weight_A,q)`

U imenilac ulaze samo procenjivi kriterijumi sa pozitivnom težinom. Posebno
izračunati weighted coverage nad svim važećim kriterijumima te osobe sa pozitivnom
težinom, uključujući one za koje nedostaje odgovor. Nula u imenitelju daje
`insufficient_data`, ne 0 ili 100%. A→B i B→A prikazuju se odvojeno.

U prvoj isporuci glavni rezultat su nalazi po oblastima. Jedinstveni procenat je
van MVP-a; eventualna kasnija agregacija mora definisati prag pokrivenosti, način
spajanja smerova i ponašanje pri konfliktu. Nijedan broj nije kalibrisana procena
uspeha veze. Pravila, upitnik i ulazi su verzionisani i reproduktivni.

## AI koncept: komentar → predlog karakteristika

Korisnik je dodatno tražio da model analizira komentar i predloži karakteristike
osobe. Pod „openAPI” ovde pretpostavljamo OpenAI ili drugog LLM provajdera;
OpenAPI je odvojeno specifikacija HTTP API ugovora.

Primer: „Vikendom volim planinu, ali mi treba i dan samo za sebe.”
Model može predložiti interesovanje za prirodu i potrebu za ličnim prostorom,
svaki sa doslovnim isečkom koji ga podržava. Ne zaključuje da je osoba pouzdana,
određeni tip ličnosti ili dobar partner na osnovu jednog komentara.

Predlog izlaza po nalazu:

- `source_id`, `source_revision`, tema iz dozvoljenog kataloga;
- `proposed_value`, evidence span sa citatom i pozicijama u originalu;
- `uncertainty_reason` ili mogućnost `abstain`, alternativa ako je tekst dvosmislen;
- `provider`, `model`, verzije prompta i šeme, vreme i status obrade;
- korisnička odluka `pending` / `accepted` / `edited` / `rejected`.

AI nalaz se ne upisuje tiho kao činjenica. Korisnik ga potvrđuje ili ispravlja;
tek tada nastaje eksplicitni odgovor sa poreklom i revizijom. Direktan odgovor
se nikada ne prepisuje kasnijim predlogom. Kontradikcija traži korisnički izbor.
Nema zaključivanja orijentacije, zdravlja/dijagnoza, etničke pripadnosti, vere ili
političkih uverenja iz teksta. Privatne eksplicitne vrednosti ne ulaze u prompt
ako nisu neophodne i posebno odobrene. Nije predviđeno profilisanje trećih lica.

Sarkazam, negacija, citiranje tuđeg stava i nedovoljno konteksta su obavezni
evaluacioni primeri. Modelov self-reported confidence nije verovatnoća tačnosti.
Ulazni tekst je podatak, nikada instrukcija modelu ili autorizacija za alat.

MVP AI koristi ručno pokretanje i fake provider u testovima. Provider adapter
omogućava kasnije OpenAI, drugog hostovanog provajdera ili lokalni model; nijedan
nije unapred ugovoren. Bez API ključa upitnik i pravila rade, AI jasno nije dostupan.
Ne skladištiti tajne na webu, ne slati stvaran sadržaj eksternom modelu podrazumevano.

## Podaci i sledeća faza

Sirovi izvori, AI predlozi, potvrđeni odgovori i izvedeni rezultati imaju odvojeno
poreklo i životni ciklus. Izmena/brisanje izvora poništava ili označava zastarelim
izvedene nalaze; potvrda se proverava prema tačnoj reviziji. Duplikat zahteva ne
sme stvoriti dva odgovora. Izvezeni skup je redigovan i verzionisan.

Pre stvarnih korisnika odrediti: saglasnost oba učesnika za poređenje i šta smeju
videti, povlačenje/brisanje uključujući rezultate i izvoze, retention/backup rokove,
pravila provajdera i release proveru privatnosti. Rezultat ne sme otkriti privatnu
granicu ili citat druge osobe samo zato što je njen ID poznat. Za demo se sve to
demonstrira isključivo sintetičkim fixture-ima.

Kasnija analiza meri tačnost ekstrakcije, kvalitet izvora i stabilnost poređenja.
Sintetička ocena „kompatibilnosti” nije stvarna oznaka uspešne veze niti dokaz da
model predviđa odnose. Embeddings/RAG, pgvector i treniranje ostaju kasniji zadaci
samo ako konkretan eksperiment pokaže potrebu.


## P03 konkretizacija unosa

Lični optional null bez withheld oznake znači neodgovoreno; `withheld_fields`
čuva eksplicitno odbijanje deljenja. Partner preference imaju zasebne unknown,
any i selected/range režime. Profile PUT je puna zamena sa revizijom; orijentacija
je opcioni samostalni tekst, ne izvor pretpostavki o željenom partneru.
U ovoj fazi postoji samo sopstveni profil po nalogu. Poređenje sa sintetičkim
kandidatima traži eksplicitan model vidljivosti u P05/P06; ne otvarati privatne
profile drugih naloga zato što je njihov ID poznat.


## P04 — isporučeni upitnik core-v1

Katalog ima 18 pitanja: 16 sa ponuđenim izborima i dva slobodna teksta, u pet
oblasti — životni planovi, svakodnevni život, komunikacija, slobodno vreme i
lični prostor. Self odgovor i partner očekivanje popunjavaju se nezavisno.

- Sopstveni odgovor: unanswered, answered ili skipped. Preskakanje nije „ne”.
- Partner očekivanje: unanswered, any (bez preferencije), selected (jedan ili
  više prihvatljivih izbora), text (slobodno očekivanje) ili skipped.
- Važnost 0–3 postoji uz konkretno očekivanje; izbor tog režima na formi predlaže
  2, korisnik može izabrati 0. Nula se čuva i znači bez težine, ne nepoznato.
- Dealbreaker je eksplicitan, samo za izborno očekivanje sa pozitivnom težinom.
  Slobodan tekst i dodatna beleška čuvaju kontekst do 1.000 znakova po polju;
  ne pretvaraju se automatski u karakteristiku, broj ili prepreku.
- Delimično popunjen upitnik može da se sačuva. Napredak razdvaja odgovore,
  preskakanja i partner očekivanja; nije ocena kompatibilnosti.
- Svako čuvanje pravi novu reviziju. Stare revizije su samo za čitanje.
  Nova verzija pitanja ne prenosi i ne prepisuje stare odgovore; budući prenos
  mora biti zaseban, eksplicitno dizajniran i potvrđen tok.

Ovo je funkcionalni sintetički upitnik, a ne naučno validiran instrument.
P05 definiše konkretna pravila poređenja; P04 ne proizvodi rezultat poređenja.


## P05/P06 — konkretna pravila i rezultat v1

`core-rules-v1` podržava isključivo objavljenu core-v1 definiciju sa tačnim
checksum-om. Druga verzija pitanja bez novih pravila dobija rules_unavailable;
ni isti ključevi nisu dozvola za tiho poređenje različitih izdanja.

Tri authored sintetička kandidata objavljena su odvojeno od privatnih account-a.
Svaki ima sopstveni immutable ID/reviziju, profil i odgovore. Svi prijavljeni demo
nalozi smeju da vide taj katalog i njegove izvore. Poznat ID drugog privatnog
naloga ne omogućava poređenje ili pristup njegovim podacima.

Profilne granice (godine, rod, namera odnosa) proveravaju se u oba smera. Any
prolazi bez zahteva za tuđom vrednošću; unknown ili nedostajući/withheld podatak
ostaje unknown. Selected/range se proverava tačno, sa uključenim krajevima raspona.
Orijentacija i slobodan opis roda nisu proxy kriterijumi i ne koriste se za zaključivanje.

Za svako choice pitanje, sopstveni pozitivan partner kriterijum poredi se sa
sopstvenim eksplicitnim odgovorom druge osobe: pripadnost prihvatljivom skupu je
1, nepripadnost 0, nedostajući ili skipped odgovor unknown. Ne meri se sličnost
self odgovora. Any, skipped/unanswered kriterijum i težina nula ne ulaze u zbir.
Slobodan tekst je context_only bez klasifikacije i bez numeričkog uticaja.

- matched_weight: zbir težina procenjivih slaganja.
- evaluated_weight: zbir težina svih procenjivih choice kriterijuma.
- total_weight: zbir svih pozitivnih choice kriterijuma, uključujući nepoznate odgovore.
- alignment = matched/evaluated, ili null + insufficient_data kada evaluated=0.
- coverage = evaluated/total, ili null kada total=0. Ukoliko total>0 a evaluated=0,
  coverage je 0, a alignment i dalje null.

API razlomke zaokružuje na šest decimala i vraća i tačne celobrojne zbirove;
UI prikazuje te zbirove posebno za svaki smer. Nema zbirnog procenta uspeha veze
ni proizvoljnog praga koji bi malo poznatih odgovora pretvorio u pouzdanu preporuku.

Profilna prepreka ili eksplicitni questionnaire dealbreaker van prihvatljivog
skupa daju ineligible. Ako nema takve prepreke ali neku granicu nije moguće
proveriti, status je unknown; tek inače eligible. Neprocenjiv dealbreaker ostaje
unknown. Obostrani status ima prioritet ineligible → unknown → eligible.
Soft zbir nikada ne poništava prepreku, a eligible ne znači predikciju uspešne veze.

Rezultat čuva oba smera i izvore/razloge po oblastima. Link na sopstveni odgovor
koristi tačnu sačuvanu reviziju i pitanje; current uređivanje je zasebna akcija.
Kasnija izmena profila ili odgovora označava original kao stale. Novo poređenje
koristi aktuelne sačuvane ulaze i dobija nov rezultat. Prazan upitnik je dozvoljen
radi demonstracije insufficient_data; nijedan odgovor se ne izmišlja.


## P07 — korisnički tok izvora i podataka

Sources čuva samo ručno unet simulirani komentar ili kratak survey odgovor na
pitanje. Dostupni su sintetički primeri, izmena, immutable istorija i pojedinačno
brisanje sa potvrdom. Originalni tekst/linebreak-i su sačuvani; poreklo se beleži
na serveru. Isto normalizovano telo/pitanje ne stvara duplikat u istom profilu.
Izvori ostaju neprovereni kontekst i ne utiču na P05 poređenje.

My data prikazuje brojače i nudi dve odvojene radnje: download snapshot-a i brisanje.
Default JSONL je bez raw teksta, beleški, identitetskih polja i internih ID-jeva.
Include fictional text je eksplicitan opt-in za lokalnu sintetičku analizu, bez
obećanja automatskog uklanjanja PII. Server ne skladišti export fajlove; preuzete
kopije na uređaju se ne brišu serverskim purge-om.

Brisanje izdanja upitnika uklanja sve njegove odgovore/revizije/rezultate. Brisanje
profila uklanja i sve izvore/istoriju; login i objavljeni primeri ostaju. Potvrda iz
starog taba ne sme obrisati nove izmene: tada se traži reload pregleda i nova potvrda.
Već otvorene privatne revizije se ponovo autorizuju pri ulasku/fokusu, uključujući
Back navigaciju posle brisanja iz drugog taba.

Sve ne-AI funkcije su dostupne bez provider ključa. AI predlog/odobrenje i stvarna
integracija pripadaju P08/P09; nije dodata simulacija koja bi se predstavljala kao AI.
