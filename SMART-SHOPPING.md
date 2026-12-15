# TECH LAB 3.8.20

Migracje w supabase/migrations należy stosować w kolejności nazw. Funkcja smart-shopping używa index.ts i shops.mjs. Wyłączona walidacja JWT bramy jest celowa. Tylko pg_net dostaje losowy bilet UUID ważny 155 s. Jednorazowe przejęcie zadania i zapis są możliwe przez RPC dostępne tylko dla service_role. Klucz dostarcza środowisko Edge. Klient korzysta z istniejącej sesji i RLS z aktywnym AAL2. Tylko owner ma tl_check. Limit 1 min na konto i 30 min na pełne sprawdzenie. Konto ma jeden slot pracy. Równoczesne wywołanie jest pomijane, także o 07:00.

Cron w GMT wywołuje tl_daily o 05 i 06 UTC. Warunek Europe/Warsaw wybiera 07:00. Co trzy minuty tl_dispatch wznawia wygasłe zadania, maksymalnie sześć prób. Po wyczerpaniu prób sprawdzić liczbę pozycji z attempted >= started, samo finished nie oznacza sukcesu. Monitor czyta wyłącznie zapisany stan. Nowe zmiany podczas pracy obowiązują od kolejnego sprawdzenia. Identyfikator i URL muszą pasować do wyświetlanej oferty. RLS nie zezwala klientom na zapis. Brak zapisu do stanu, magazynu i kopii. Logi cron tych zadań 14 dni, zdarzenia error 30 dni. Historia zawiera zmiany i pierwszy pomiar. Wynik przy błędzie przechowuje wcześniejszą cenę i success. Nie liczyć jej jako aktualnej. Waluta PLN, cena za jednostkę sprzedaży sklepu. VAT z edytora, domyślnie 23 procent. Terminy tylko z availabilityStarts. Pulpit szacuje otwarte zakupy wg ostatnich potwierdzeń i cen zapisanych, plan z katalogu lub bieżącej ceny pozycji własnej. Bony i koszty dostawy pozostają w oddzielnym rozliczeniu.

Botland i AVT używają Product/Offer, Mikrobot łączy fragmenty po identyfikatorze oferty. Uznawane są wyłącznie obsługiwane ścieżki HTTPS. Amazon i Allegro mają walidację, wyszukiwanie i wyłączone pobieranie bez autoryzowanego API. Bez automatycznej zmiany linków. Niektóre adresy AVT zwracają timeout. Nie ma gwarancji kompletności sklepowych metadanych. Po 36 h potwierdzenie jest przeterminowane. Klient odczytuje wyniki co 3 min i przy powrocie do aplikacji, przez 150 s po zleceniu co 6 s. Historia w oknie podlega limitowi odpowiedzi REST. Sekrety i dane kont nie należą do repozytorium.

## Kontrola
- node tests/shopping.mjs
- node tests/shopping-db.mjs po instalacji @electric-sql/pglite w środowisku testowym. Test używa izolowanej bazy i atrap Auth oraz pg_net.
- W SQL sprawdzić select shop,status,count(*) from tl_prices group by 1,2 oraz select started,finished,tries from tech_lab_private.tl_runs. Sprawdzić również cron.job_run_details.
- Test Chromium 390 px na kopii katalogu bez zdjęć z wynikami SQL, zmiana filtra i linku, historia, projekt, zakup, odbiór i applyRemote. Osobny test aktualizacji SW na localhost. Fizyczny iOS i dwie zalogowane sesje produkcyjne pozostają do weryfikacji.

## Wycofanie
Odwrócić commit wydania przez git revert i wypchnąć do main. Poprzedni punkt 6f6cd2ba3dcb0c25f49a43f8fbac84e4afde6f71. W SQL zatrzymać zadania bez usuwania historii i odebrać ręczne wywołania. Pozwolić zakończyć się bieżącej pracy. Nie przywracać starego payload.

```sql
select cron.alter_job(jobid,active:=false) from cron.job where jobname in ('tl-shopping-warsaw','tl-shopping-resume','tl-shopping-cleanup');
revoke execute on function public.tl_check(text) from authenticated;
```
