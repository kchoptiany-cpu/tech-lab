# TECH LAB 3.8.22 • Shopping Cleanup

## Model pozycji

Jednostka sprzedaży to opakowanie. Pole required przechowuje zapotrzebowanie w jednostkach magazynu. pack to para [liczba, jednostka]. qty to liczba całych opakowań, zaokrąglana w górę. price, net oraz ceny z monitora odnoszą się do opakowania. total = qty × price. Koszt jednej jednostki to total / (qty × pack[0]). Rezerwacje i przyjęcia zachowują dotychczasowe klucze materiałów, w tym dawny identyfikator jednostki szt./zest. Nie należy zmieniać nazw bazowych komponentów używanych w BOM. offerLabel prezentuje wybrany model. Wcześniejsze rekordy bez required zachowują liczbę opakowań. Historia zakupów zostaje zamrożona po zakupie, przyjęcie wymaga odbioru.

Cena sprawdzona przez monitor może zostać wstawiona do edytora. Jej zapis wymaga zatwierdzenia. Przed oznaczeniem zakupu należy zapisać cenę faktycznie zapłaconą. Pole originalBudget jest kwotą pozycji sprzed porządkowania. Dostawa to suma wpisanych kosztów dla otwartych sklepów. Puste pole pozostaje nieznane. Pola przechodzą przez istniejącą synchronizację. Kwoty bonów są nadal liczone osobno od produktów Botland i Amazon.

## Backend i dane

Zmiany produkcyjne obejmują migracje shopping_cleanup_3822 oraz replace_esd_3822. Zestawienie zakupów oraz prywatne migracje z danymi użytkownika pozostają w Supabase poza publicznym repozytorium. Nie stosować ponownie do katalogu po edycjach. Pierwsza migracja zachowała kopię w tech_lab_private.catalog_3822_restore. Zaktualizowano też jeden adres w ręcznej edycji z kontrolą rewizji, tworząc kopię stanu. Brak zmian schematu publicznego. Edge Function smart-shopping wymaga obu plików z supabase/functions/smart-shopping, verify_jwt=false i dotychczasowych biletów z pg_net. Zmiany obejmują kolejne domeny na liście oraz rozpoznawanie ofert wieloczęściowych JSON-LD i metadanych. Dla pozycji 30 i oferty Techrebal 334 worker weryfikuje także dwa opakowania grotów. Przy zmianie tego kompletu należy zmienić jego skład również w workerze. Amazon i Allegro pozostają ręczne. W przypadku timeoutu nie wnioskuj o braku towaru. Procedura dodatkowej kontroli polega na sprawdzeniu identycznego URL i zapisaniu pomiaru z oznaczeniem źródła, bez kasowania błędu z historii.

## Testy

- node tests/shopping.mjs
- node tests/shopping-db.mjs z zależnością @electric-sql/pglite w izolowanym środowisku testowym
- python tests/shopping-ui.py /path/to/fixture.json z Playwright i zmienną CHROMIUM. Fixture zawiera items, projects, state bez zdjęć i prywatnych danych oraz prices. Test odcina sieć, sprawdza widoki 390 i 1280 px, zaokrąglanie, odbiór i cofnięcie, brak przyjęcia narzędzi, filtry, zlecenia monitoringu na atrapie, historię, bony, koszty, przekazanie stanu, konflikt i blokadę startu.
- W produkcji kontroluj daty attempted i success oraz zgodność adresów, liczbę wyników po started i statusy usług. Sam kod HTTP 200 funkcji nie oznacza potwierdzenia ceny.

## Wycofanie

Cofnij commit wydania przez git revert i wypchnij na main. Punkt poprzedni b78f5ccd75a96e0fa0d5966c9df6e39c898ba13b. Przed cofnięciem katalogu porównaj kopię z aktualną wersją i zakupami. Przywracaj wyłącznie niezmienione od wydania pozycje, z zachowaniem późniejszych odbiorów i zmian. Opcjonalnie przywróć oba pliki funkcji ze starego commitu i wdróż ponownie. Nie usuwaj historii i nie odtwarzaj całego stanu użytkownika.
