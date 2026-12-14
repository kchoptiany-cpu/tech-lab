# Pomiar czasu · 3.5.1

Pulpit sumuje sesje ręczne i aktywny czas z lekcji. Otwarcie tematu rozpoczyna pomiar. Zamknięcie lekcji, opuszczenie okna lub 120 sekund bez aktywności wstrzymuje pomiar. Po powrocie kliknij treść lekcji. Ręczna pauza trwa do wznowienia lub ponownego otwarcia. Licznik w lekcji pokazuje jej czas automatyczny, a u góry Academy widać sumę wszystkich sesji.

Czas trafia do istniejącego rejestru lab.sessions w jednym wierszu na lekcję i dzień (source=timer, ms, minutes, topic, date). Zapis następuje po 120 sekundach i przy pauzie, zmianie lekcji lub wyjściu z widoku. Synchronizacja korzysta z istniejącej kontroli rewizji. Nagłe zamknięcie procesu przed synchronizacją może utracić ostatni odcinek. Nie prowadź równoczesnej sesji na kilku urządzeniach.

Znak ≈ oznacza, że w sumie są również szacunki dla starych sesji zakończonych przed 14.12.2026 18:35 czasu polskiego. Przyjmujemy różnicę między otwarciem a zakończeniem lekcji lub testu do 30 minut, bez nakładających się przedziałów. Nie wpisujemy tych szacunków do bazy. Sesja ręczna z tego dnia zastępuje jego szacunki. Liczba testów dotyczy różnych tematów, a praktyka odzwierciedla zapisane statusy.

# TECH LAB 2027 · AI Academy 3.4.10

Wydanie z 14 grudnia 2026. Punktem wyjścia jest 3.4.9 z repozytorium i PROGRAM_MASTER 1.0 z 6 grudnia. Zachowano układ warsztatu i 12 lekcji z testami. Mentor obejmuje 141 tematów, w tym 129 bez gotowego testu. Zakres wydania oparto na odzyskanych ustaleniach projektu. Pełnego tekstu MASTER DEVELOPMENT PROMPT nie udało się odtworzyć.

## Lekcja na telefonie lub komputerze

1. Zaloguj się jako OWNER z drugim składnikiem. W Academy wyszukaj np. 1.1. Otwórz temat i wybierz **Przygotuj wiadomość**. Możesz zacząć bez własnego tekstu.
2. Przeczytaj wiadomość, usuń prywatne informacje przez **Wróć do edycji**. Użyj **Kopiuj do Gemini** i **Otwórz Gemini**. Wklej tekst w bezpłatnej rozmowie. Nie wybieraj płatnego planu. W razie limitu zostaw wiadomość w Academy i wróć po odnowieniu dostępu.
3. Wklej wynik do pola odpowiedzi i kliknij **Zapisz odpowiedź**. Sprawdź stan synchronizacji przed zmianą urządzenia. Surowy tekst przed przygotowaniem lub zapisaniem pozostaje tylko w polu formularza. Przycisk **Wznów** otwiera aktywny temat.
4. Odpisz własnymi słowami lub wybierz wskazówkę, ćwiczenie albo powtórkę. Każda wiadomość łączy ocenę poprzedniej odpowiedzi z jednym pytaniem. Zachowaj ten sam wątek Gemini dla szerszego kontekstu.
5. Wybierz **Podsumowanie i koniec**, przekaż i zapisz odpowiedź. Zweryfikuj wyniki, uzupełnij raport pod lekcją, datę, dowody i status. Po 3–5 lekcjach pobierz plik TXT z sekcji **Mapa kompetencji i raport**. Test 1.0 pozostaje diagnozą.
6. Sprawdź informacje mentora w dokumentacji producenta. Nie wklejaj haseł, danych klientów, zdjęć ani kluczy. Zapisany tekst wchodzi do kopii zapasowych konta.

## Architektura

GitHub Pages ładuje mentor.js przed workshop.3.4.10-mentor.js i cloud.3.4.10-mentor.js. Plik cloud przekazuje kontrolę widoczności panelu na podstawie roli owner i poziomu aal2. To ograniczenie interfejsu. Ochrona danych pozostaje po stronie istniejącej sesji i zasad RLS Supabase dla stanu użytkownika. Nie dodano tabel ani uprawnień. Nie wprowadzono osobnego serwerowego sprawdzania roli dla pola mentor.

Ścieżka w tech_lab_state to payload.lab.mentor[lessonId]. Obiekt zawiera turns (input, mode, reply, date), opcjonalnie pending (mode, input, prompt) i closed. Zapis przechodzi przez labWrite, onSave i standardową kontrolę rewizji. Praca na dwóch urządzeniach jednocześnie może wywołać konflikt. Wtedy pobierz kopię przed odświeżeniem. Historia zwiększa rozmiar całego zapisywanego stanu. Ukończenie rozmowy nie aktualizuje dowodów ani nie awansuje statusu. Mapa liczy progi narastająco według raportów użytkownika.

## Budżet i prywatność

Przeglądarka nie wysyła żądań do Gemini API. Link nie zawiera treści lekcji. Użytkownik sam przekazuje wybrany tekst. Wiadomość zawiera temat, zakres, instrukcje, maksymalnie 1200 znaków ucznia i ostatnie 1100 znaków odpowiedzi. Nie załącza magazynu, zdjęć, danych konta ani całej historii. Wklejany wynik ma limit 6000 znaków. W razie braku dostępu do schowka skopiuj widoczny tekst ręcznie.

[Warunki Google](https://ai.google.dev/gemini-api/terms) ograniczają udostępnianie klientów API w EOG do usług płatnych. Przy budżecie 0 zł automatyczna integracja pozostaje wyłączona. Limity zwykłego czatu ustala Google. TECH LAB ich nie odczytuje.

server/gemini.mjs jest wyłącznie prototypem do testów. Nie jest funkcją wdrożoną na Supabase. Nie zawiera sekretu ani transportu produkcyjnego. Symuluje kontrakt dla [Gemini 3.5 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite). Progi projektowe 12/min i 450/dobę nie są gwarancją limitu Google. Przed ewentualną aktywacją potrzebna jest ponowna ocena warunków i kosztu, Edge Function z walidacją JWT, aktywnej sesji, OWNER i aal2, sekret po stronie serwera i atomowa rezerwacja limitów oraz identyfikatora żądania w bazie. Nie umieszczaj klucza w repozytorium. Brak automatycznego przełączania modeli i powtórek po 429.

## Weryfikacja i wycofanie

Uruchom `node --test tests/academy.mjs` w Node 24. Testy używają uproszczonego DOM, fikcyjnego stanu i symulacji transportu. Sprawdzają dostępność 141 paneli, odmowę w UI, wznowienie, pustą odpowiedź, kodowanie HTML, podwójny zapis, status i reakcje prototypu. Nie sprawdzają logowania produkcyjnego, wyglądu w Safari, synchronizacji dwóch realnych urządzeń ani chatbota Google.

Po publikacji sprawdź wersję na ekranie logowania i ikonę TL. W razie problemu wykonaj kopię stanu, wycofaj commit wydania przez git revert i poczekaj na publikację Pages. Nie usuwaj danych z Supabase. Poprzednie skrypty pozostały w repozytorium. Nowe ikony tl.svg, tl-192.png i tl-512.png są wektorową adaptacją znaku TL z turkusowymi wyprowadzeniami.
