/* TECH LAB 3.6.5 — curated prototype plans and Academy references. */
const TL_PROJECT_PLANS={
  "plan-0": {
    "title": "Podstawowe obwody",
    "level": 1,
    "area": "Elektronika",
    "goal": "Zbuduj prosty obwód LED i porównaj napięcie, prąd i rezystancję z obliczeniami.",
    "parts": [
      [
        57,
        1
      ],
      [
        23,
        1
      ]
    ],
    "tools": [
      "Płytka stykowa i przewody",
      "Multimetr",
      "Zasilacz z ograniczeniem prądu",
      "Zestaw E24 i LED: ilości zestawów, nie pojedynczych elementów"
    ],
    "missing": [],
    "blocks": [
      "Zasilacz 5 V",
      "Rezystor + LED",
      "Powrót GND"
    ],
    "wiring": "Przy wyłączonym zasilaniu połącz +5 V → rezystor 330 Ω → anoda LED; katoda → GND. Sprawdź wartości w zestawie E24.",
    "steps": [
      "Oblicz prąd dla LED",
      "Zmontuj obwód bez napięcia",
      "Ustaw ograniczenie 20 mA",
      "Zmierz napięcia i prąd"
    ],
    "test": "Porównaj wynik z prawem Ohma; amperomierz wyłącznie szeregowo.",
    "review": false,
    "depends": [],
    "hours": 1,
    "lessons": [
      "1.1",
      "1.2",
      "1.3",
      "1.4",
      "1.5",
      "2.1",
      "2.3"
    ],
    "links": [],
    "starter": "Bez programu. Ćwiczenie: I=(5 V − Vf LED)/330 Ω. Zmierz Vf i prąd.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-1": {
    "title": "regulator LED",
    "level": 1,
    "area": "Elektronika / PWM",
    "goal": "Regulacja jasności pojedynczej LED za pomocą PWM i potencjometru.",
    "parts": [
      [
        49,
        1
      ],
      [
        57,
        1
      ],
      [
        23,
        1
      ],
      [
        21,
        1
      ]
    ],
    "tools": [
      "Płytka stykowa",
      "Przewody",
      "USB danych",
      "Multimetr"
    ],
    "missing": [],
    "blocks": [
      "Potencjometr",
      "ESP32 / PWM",
      "Rezystor + LED"
    ],
    "wiring": "Potencjometr między 3,3 V i GND, suwak do zweryfikowanego ADC; wyjście PWM przez 330 Ω do LED, katoda do GND. Nie podawaj 5 V na GPIO.",
    "steps": [
      "Zweryfikuj pinout C3",
      "Zmierz napięcie suwaka",
      "Uruchom PWM",
      "Sprawdź zakres jasności"
    ],
    "test": "Płynne sterowanie od zgaszonej do pełnej jasności bez przekroczenia prądu GPIO.",
    "review": false,
    "depends": [],
    "hours": 2,
    "lessons": [
      "1.2",
      "1.3",
      "2.1",
      "2.3",
      "2.12",
      "3.2",
      "3.7",
      "3.8",
      "3.9"
    ],
    "links": [
      [
        "Arduino ESP32 — PWM / LEDC",
        "https://docs.espressif.com/projects/arduino-esp32/en/latest/api/ledc.html"
      ]
    ],
    "starter": "// Arduino-ESP32: przed kompilacją wpisz sprawdzone piny.\n// Potencjometr 3,3 V; LED przez rezystor.\n#define PIN_ADC (-1)\n#define PIN_LED (-1)\n#if PIN_ADC < 0 || PIN_LED < 0\n#error \"Ustal GPIO ADC i PWM zgodnie z pinoutem płytki\"\n#endif\nvoid setup() {\n  analogReadResolution(12);\n  pinMode(PIN_LED, OUTPUT);\n}\nvoid loop() {\n  int value = analogRead(PIN_ADC);\n  analogWrite(PIN_LED, map(value, 0, 4095, 0, 255));\n  delay(20);\n}",
    "starterKind": "Szkic Arduino — wymaga konfiguracji GPIO i kompilacji"
  },
  "plan-2": {
    "title": "hamulec ręczny",
    "level": 3,
    "area": "Druk 3D / symulator",
    "goal": "Analogowy hamulec ręczny USB HID do symulatora, z mechanicznym powrotem i kalibracją.",
    "parts": [
      [
        52,
        1
      ],
      [
        13,
        100
      ],
      [
        6,
        4
      ]
    ],
    "tools": [
      "Drukarka 3D",
      "Suwmiarka",
      "USB danych"
    ],
    "missing": [
      "Czujnik położenia (Hall + magnes lub potencjometr liniowy)",
      "Sprężyna, oś i elementy mechaniczne po doborze modelu"
    ],
    "blocks": [
      "Dźwignia + czujnik",
      "ESP32-S3 USB HID",
      "Komputer / gra"
    ],
    "wiring": "Zweryfikuj mechanikę, zakres czujnika i natywne USB płytki S3; zasilanie czujnika i poziom ADC zgodne z 3,3 V.",
    "steps": [
      "Wybierz model i czujnik",
      "Zaprojektuj mechanikę",
      "Odczytaj położenie",
      "Skonfiguruj HID",
      "Skalibruj i przetestuj"
    ],
    "test": "Pełny zakres osi, powtarzalny powrót i brak zakleszczeń.",
    "review": true,
    "depends": [],
    "hours": 8,
    "lessons": [
      "3.1",
      "3.2",
      "3.7",
      "3.8",
      "3.15",
      "4.18",
      "8.4",
      "8.5",
      "8.7",
      "8.10"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-3": {
    "title": "tester przewodów audio",
    "level": 2,
    "area": "Audio / diagnostyka",
    "goal": "Sprawdzanie ciągłości i zwarć żył odłączonego kabla XLR/TRS.",
    "parts": [
      [
        49,
        1
      ],
      [
        50,
        1
      ],
      [
        23,
        1
      ],
      [
        57,
        1
      ]
    ],
    "tools": [
      "Multimetr",
      "Płytka stykowa"
    ],
    "missing": [
      "Gniazda XLR męskie i żeńskie",
      "Gniazda TRS 6,35 mm",
      "Ochrona wejść i rezystory po zaprojektowaniu"
    ],
    "blocks": [
      "Wyjścia testowe",
      "Odłączony kabel",
      "Wejścia pomiarowe"
    ],
    "wiring": "Wyjścia przez rezystory ograniczające, wejścia z podciąganiem; testuj pojedynczą żyłę, pozostałe obserwuj. Wyłącznie kable odłączone od urządzeń, bez phantom.",
    "steps": [
      "Zmapuj piny XLR/TRS",
      "Zaprojektuj ochronę",
      "Zbuduj matrycę testową",
      "Sprawdź wzorcowe kable"
    ],
    "test": "Rozpoznaje poprawny kabel, przerwę, zwarcie i zamianę żył.",
    "review": true,
    "depends": [],
    "hours": 4,
    "lessons": [
      "1.3",
      "1.10",
      "2.1",
      "2.10",
      "3.7",
      "9.2",
      "9.3",
      "9.7"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-4": {
    "title": "przełącznik audio",
    "level": 2,
    "area": "Audio analogowe",
    "goal": "Pasywny selektor dwóch źródeł liniowych do jednego wejścia, bez miksowania.",
    "parts": [
      [
        13,
        50
      ]
    ],
    "tools": [
      "Multimetr",
      "Lutownica"
    ],
    "missing": [
      "Przełącznik wielotorowy break-before-make",
      "Gniazda audio dobrane do toru symetrycznego"
    ],
    "blocks": [
      "Wejście A / B",
      "Selektor mechaniczny",
      "Wyjście liniowe"
    ],
    "wiring": "Przełącz obie żyły sygnału symetrycznego; ekran i obudowę zaprojektuj oddzielnie. Nie łącz wyjść źródeł, nie używaj phantom ani linii głośnikowych.",
    "steps": [
      "Ustal typ złączy",
      "Rozrysuj przełącznik",
      "Sprawdź izolację A/B",
      "Przetestuj na sygnale liniowym"
    ],
    "test": "Brak zwarcia między źródłami, poprawne oba kanały i brak istotnych zakłóceń.",
    "review": true,
    "depends": [],
    "hours": 4,
    "lessons": [
      "1.3",
      "2.10",
      "7.3",
      "7.5",
      "9.2",
      "9.3",
      "9.7"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-5": {
    "title": "sterownik wentylatora",
    "level": 2,
    "area": "ESP32 / sterowanie",
    "goal": "Automatyczne włączanie wentylatora 5 V przy przekroczeniu temperatury, z histerezą.",
    "parts": [
      [
        49,
        1
      ],
      [
        51,
        1
      ],
      [
        2,
        1
      ],
      [
        71,
        1
      ],
      [
        72,
        1
      ],
      [
        16,
        1
      ],
      [
        23,
        1
      ]
    ],
    "tools": [
      "Zasilacz 5 V",
      "Multimetr",
      "Płytka stykowa"
    ],
    "missing": [
      "Ochrona przepięciowa i elementy bramki dobrane do wentylatora (mogą pochodzić z zestawów)"
    ],
    "blocks": [
      "AHT20",
      "ESP32 / histereza",
      "MOSFET + wentylator"
    ],
    "wiring": "GPIO przez rezystor bramkowy do AO3400A, pull-down bramki, źródło GND, dren do minusa wentylatora, plus do 5 V; wspólna masa. Zweryfikuj prąd i ochronę obciążenia.",
    "steps": [
      "Sprawdź odczyt temperatury",
      "Zweryfikuj MOSFET i wentylator",
      "Zmontuj stopień mocy",
      "Ustaw progi 30/27 °C",
      "Sprawdź prąd i temperaturę"
    ],
    "test": "Wentylator startuje od 30 °C, wyłącza się poniżej 27 °C; stan po awarii czujnika bezpieczny.",
    "review": true,
    "depends": [],
    "hours": 4,
    "lessons": [
      "1.4",
      "2.7",
      "2.9",
      "2.10",
      "2.12",
      "3.7",
      "3.9",
      "3.11",
      "4.16",
      "8.8"
    ],
    "links": [
      [
        "Arduino ESP32 — dokumentacja",
        "https://docs.espressif.com/projects/arduino-esp32/en/latest/"
      ]
    ],
    "starter": "// Pseudokod — nie wgrywać jako gotowy program.\n// Ustal bezpieczne zachowanie przy awarii czujnika.\nodczytaj_temperaturę()\njeżeli odczyt_nieprawidłowy: ustaw_uzgodniony_stan_awaryjny()\nw_przeciwnym_razie jeżeli T >= 30: wentylator_ON()\nw_przeciwnym_razie jeżeli T <= 27: wentylator_OFF()\nodczekaj_1_s()",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-6": {
    "title": "ENV-01",
    "level": 2,
    "area": "ESP32 / IoT",
    "goal": "Stacja pokojowa: temperatura, wilgotność, ciśnienie i lokalny OLED; zdalny odczyt jako następny etap.",
    "parts": [
      [
        52,
        1
      ],
      [
        51,
        1
      ],
      [
        50,
        1
      ],
      [
        16,
        1
      ]
    ],
    "tools": [
      "USB danych",
      "Płytka stykowa i Dupont",
      "Multimetr"
    ],
    "missing": [],
    "blocks": [
      "AHT20 + BMP280",
      "ESP32-S3 / I²C",
      "OLED SSD1306"
    ],
    "wiring": "VCC modułów tylko po weryfikacji 3,3 V, wspólne GND, SDA i SCL wspólne dla czujnika i OLED. Dobierz GPIO według pinoutu zakupionej płytki; sprawdź adresy i podciąganie. Adres OLED 0x3C jest założeniem szkicu — potwierdź skanerem; BMP280 0x76/0x77.",
    "steps": [
      "Zweryfikuj pinout i zasilanie",
      "Uruchom skaner I²C",
      "Odczytaj AHT20/BMP280",
      "Dodaj OLED",
      "Sprawdź stabilność przez godzinę",
      "Zaplanuj obudowę i zdalny odczyt"
    ],
    "test": "Trzy wartości aktualizują się bez błędów; porównanie temperatury z niezależnym termometrem.",
    "review": false,
    "depends": [],
    "hours": 5,
    "lessons": [
      "1.2",
      "1.3",
      "1.4",
      "3.1",
      "3.2",
      "3.3",
      "3.7",
      "3.11",
      "3.12",
      "3.15",
      "4.16"
    ],
    "links": [
      [
        "Adafruit AHTX0",
        "https://github.com/adafruit/Adafruit_AHTX0"
      ],
      [
        "Adafruit BMP280",
        "https://github.com/adafruit/Adafruit_BMP280_Library"
      ],
      [
        "Adafruit SSD1306",
        "https://github.com/adafruit/Adafruit_SSD1306"
      ]
    ],
    "starter": "// Arduino-ESP32 + Adafruit AHTX0, BMP280, SSD1306, GFX.\n// Wpisz piny i adresy potwierdzone skanerem I2C.\n#include <Wire.h>\n#include <Adafruit_AHTX0.h>\n#include <Adafruit_BMP280.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n#define PIN_SDA (-1)\n#define PIN_SCL (-1)\n#if PIN_SDA < 0 || PIN_SCL < 0\n#error \"Ustal piny SDA/SCL\"\n#endif\nAdafruit_AHTX0 aht;\nAdafruit_BMP280 bmp;\nAdafruit_SSD1306 display(128,64,&Wire,-1);\nvoid setup(){\n Serial.begin(115200);\n Wire.begin(PIN_SDA,PIN_SCL);\n if(!aht.begin() || !(bmp.begin(0x76)||bmp.begin(0x77)) || !display.begin(SSD1306_SWITCHCAPVCC,0x3C)){\n  Serial.println(\"Sprawdź I2C, adresy i zasilanie\"); while(true) delay(1000);\n }\n display.setTextSize(1); display.setTextColor(SSD1306_WHITE);\n}\nvoid loop(){\n sensors_event_t h,t; aht.getEvent(&h,&t);\n display.clearDisplay(); display.setCursor(0,0);\n display.print(\"T: \"); display.print(t.temperature); display.println(\" C\");\n display.print(\"RH: \"); display.print(h.relative_humidity); display.println(\" %\");\n display.print(\"P: \"); display.print(bmp.readPressure()/100.0); display.println(\" hPa\");\n display.display(); delay(2000);\n}",
    "starterKind": "Szkic Arduino — wymaga konfiguracji GPIO i kompilacji"
  },
  "plan-7": {
    "title": "ENV-02 (później)",
    "level": 3,
    "area": "IoT",
    "goal": "Druga stacja wewnętrzna z osobną lokalizacją, wspólnym odbiornikiem danych i identyfikatorem.",
    "parts": [
      [
        52,
        1
      ],
      [
        51,
        1
      ],
      [
        50,
        1
      ],
      [
        16,
        1
      ]
    ],
    "tools": [
      "USB danych",
      "Multimetr",
      "Sieć Wi-Fi"
    ],
    "missing": [],
    "blocks": [
      "Czujnik pokojowy",
      "ESP32 / Wi-Fi",
      "Wspólny serwer"
    ],
    "wiring": "Powtórz zweryfikowane I²C z ENV-01; oddziel ID urządzeń i konfigurację Wi-Fi od kodu źródłowego.",
    "steps": [
      "Ukończ ENV-01",
      "Przygotuj drugą płytkę",
      "Dodaj unikalny identyfikator",
      "Prześlij dane lokalnie",
      "Porównaj obie stacje"
    ],
    "test": "Odczyty z obu lokalizacji są rozróżniane, ponowne połączenie działa.",
    "review": false,
    "depends": [
      "plan-6"
    ],
    "hours": 4,
    "lessons": [
      "3.11",
      "3.12",
      "3.14",
      "3.16",
      "3.17",
      "3.18",
      "6.7",
      "6.8",
      "6.9"
    ],
    "links": [],
    "starter": "Pseudokod: odczyt czujników → dodaj device_id i znacznik czasu → wyślij do lokalnego odbiornika → zapisz błąd lub potwierdzenie → odczekaj; bez haseł w kodzie.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-8": {
    "title": "ENV-03 (później, bezprzewodowy, na baterie, obudowa zewnętrzna)",
    "level": 4,
    "area": "IoT / zasilanie",
    "goal": "Zewnętrzny czujnik bateryjny z okresowym pomiarem, deep sleep i ochroną przed deszczem.",
    "parts": [
      [
        49,
        1
      ],
      [
        13,
        100
      ]
    ],
    "tools": [
      "Multimetr",
      "Drukarka 3D",
      "Serwer / odbiornik"
    ],
    "missing": [
      "Dodatkowy czujnik temperatury/wilgotności do warunków zewnętrznych",
      "Zasilanie bateryjne z ochroną i stabilizatorem o małym poborze",
      "Przepusty i membrana wentylacyjna"
    ],
    "blocks": [
      "Czujnik z osłoną",
      "ESP32 / deep sleep",
      "Odbiornik Wi-Fi"
    ],
    "wiring": "Dobierz źródło energii do zmierzonego poboru szczytowego i uśpienia. Nie ładuj ogniw bez układu przeznaczonego do ich chemii. Obudowa z osłoną radiacyjną i wentylacją.",
    "steps": [
      "Zmierz pobór prądu",
      "Wybierz zasilanie",
      "Zaprogramuj cykle snu",
      "Zaprojektuj osłonę",
      "Przetestuj na sucho i w warunkach zewnętrznych"
    ],
    "test": "Stabilna transmisja, znany bilans energii, brak kondensacji na elektronice.",
    "review": true,
    "depends": [
      "plan-6"
    ],
    "hours": 10,
    "lessons": [
      "1.7",
      "2.9",
      "2.10",
      "3.11",
      "3.14",
      "3.18",
      "6.7",
      "8.2",
      "8.9"
    ],
    "links": [],
    "starter": "Pseudokod: wybudź → pomiar → transmisja z limitem czasu → zapisz status → deep sleep. Najpierw zmierz pobór prądu całej płytki i modułów.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-9": {
    "title": "tester RS-232",
    "level": 2,
    "area": "Transmisja szeregowa",
    "goal": "Narzędzie do testowania TX/RX, ustawień portu i odpowiedzi urządzeń RS-232.",
    "parts": [
      [
        52,
        1
      ],
      [
        25,
        1
      ],
      [
        26,
        1
      ],
      [
        50,
        1
      ]
    ],
    "tools": [
      "Adapter USB–RS232 FTDI",
      "USB danych",
      "Multimetr"
    ],
    "missing": [],
    "blocks": [
      "ESP32 UART",
      "MAX3232",
      "DB9 / urządzenie"
    ],
    "wiring": "TX UART → wejście nadajnika MAX3232; wyjście odbiornika MAX3232 → RX UART; wspólne GND. Zweryfikuj DTE/DCE, moduł i poziomy; RS-232 nigdy bezpośrednio do GPIO.",
    "steps": [
      "Sprawdź pinout DB9",
      "Wykonaj loopback",
      "Sprawdź 9600 8N1",
      "Dodaj odbiór i podgląd bajtów",
      "Przetestuj z adapterem"
    ],
    "test": "Poprawna pętla zwrotna i odbiór znanej ramki przy zgodnej konfiguracji.",
    "review": false,
    "depends": [],
    "hours": 4,
    "lessons": [
      "1.3",
      "4.1",
      "4.2",
      "4.3",
      "4.4",
      "4.5",
      "4.6",
      "4.7",
      "4.8",
      "4.9",
      "4.10",
      "4.11",
      "4.12"
    ],
    "links": [
      [
        "TI MAX3232",
        "https://www.ti.com/product/MAX3232"
      ]
    ],
    "starter": "// Arduino-ESP32: test UART po stronie TTL przez MAX3232.\n// Nie podłączaj napięć RS-232 do GPIO.\n#define PIN_RX (-1)\n#define PIN_TX (-1)\n#if PIN_RX < 0 || PIN_TX < 0\n#error \"Ustal piny UART i pinout MAX3232\"\n#endif\nHardwareSerial port(1);\nvoid setup(){ Serial.begin(115200); port.begin(9600,SERIAL_8N1,PIN_RX,PIN_TX); }\nvoid loop(){\n while(Serial.available()) port.write(Serial.read());\n while(port.available()) Serial.write(port.read());\n}",
    "starterKind": "Szkic Arduino — wymaga konfiguracji GPIO i kompilacji"
  },
  "plan-10": {
    "title": "konwerter RS-232–Wi-Fi/Ethernet",
    "level": 4,
    "area": "Sieci / RS-232",
    "goal": "Bramka szeregowa z lokalnym TCP, najpierw Wi-Fi, później W5500.",
    "parts": [
      [
        52,
        1
      ],
      [
        25,
        1
      ],
      [
        63,
        1
      ],
      [
        26,
        1
      ],
      [
        70,
        1
      ]
    ],
    "tools": [
      "Adapter USB–RS232",
      "Switch",
      "USB danych"
    ],
    "missing": [],
    "blocks": [
      "RS-232 / MAX3232",
      "ESP32 UART ↔ TCP",
      "Wi-Fi / W5500"
    ],
    "wiring": "RS-232 przez MAX3232; Ethernet W5500 przez SPI i zweryfikowane zasilanie. Tylko sieć lokalna, limit bufora i timeout, bez publicznego portu.",
    "steps": [
      "Ukończ tester RS-232",
      "Uruchom UART",
      "Dodaj TCP w LAN",
      "Dodaj W5500",
      "Sprawdź utratę połączenia"
    ],
    "test": "Dwukierunkowy transfer znanej ramki, poprawny reconnect i brak nieautoryzowanego dostępu z Internetu.",
    "review": true,
    "depends": [
      "plan-9"
    ],
    "hours": 12,
    "lessons": [
      "4.3",
      "4.4",
      "4.10",
      "4.11",
      "4.16",
      "4.19",
      "5.4",
      "5.8",
      "5.9",
      "5.10",
      "6.10"
    ],
    "links": [
      [
        "TI MAX3232",
        "https://www.ti.com/product/MAX3232"
      ],
      [
        "ESP32 biblioteki",
        "https://docs.espressif.com/projects/arduino-esp32/en/latest/libraries/index.html"
      ]
    ],
    "starter": "Pseudokod: UART → ograniczony bufor → lokalny TCP; TCP → ograniczony bufor → UART. Obsłuż rozłączenie i timeout. Bez publicznego portu.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-11": {
    "title": "konwerter cyfrowych sygnałów audio (opcjonalny)",
    "level": 5,
    "area": "Audio cyfrowe",
    "goal": "Konwersja wybranego formatu cyfrowego audio z zachowaniem zegara i właściwej impedancji; formaty do ustalenia.",
    "parts": [],
    "tools": [
      "Oscyloskop odpowiedni do sygnału",
      "Źródło i odbiornik referencyjny"
    ],
    "missing": [
      "Dedykowany odbiornik/nadajnik cyfrowego audio",
      "Transformatory lub dopasowanie interfejsów i złącza"
    ],
    "blocks": [
      "Wejście cyfrowe",
      "Odbiornik / zegar",
      "Nadajnik / wyjście"
    ],
    "wiring": "Najpierw wybierz formaty, częstotliwości próbkowania i wymagania izolacji. Nie traktuj MAX3232 ani RS485 jako zamiennika gotowego toru AES3.",
    "steps": [
      "Zdefiniuj formaty",
      "Dobierz układy i zegar",
      "Zaprojektuj dopasowanie",
      "Uruchom z sygnałem referencyjnym"
    ],
    "test": "Odbiornik utrzymuje synchronizację i odtwarza sygnał bez błędów.",
    "review": true,
    "depends": [],
    "hours": 16,
    "lessons": [
      "7.1",
      "7.2",
      "7.3",
      "7.5",
      "9.1",
      "9.2",
      "9.8",
      "9.9",
      "9.13"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-12": {
    "title": "tester AES/EBU (opcjonalny)",
    "level": 5,
    "area": "Audio cyfrowe / diagnostyka",
    "goal": "Weryfikacja obecności i synchronizacji AES3 oraz odczyt podstawowych parametrów strumienia.",
    "parts": [
      [
        50,
        1
      ]
    ],
    "tools": [
      "Źródło AES3",
      "Oscyloskop odpowiedniego pasma"
    ],
    "missing": [
      "Dedykowany odbiornik AES3",
      "Wejście 110 Ω, transformator i złącze XLR"
    ],
    "blocks": [
      "AES3 XLR",
      "Dopasowanie / odbiornik",
      "MCU / ekran"
    ],
    "wiring": "Tor wejściowy projektować dla AES3 110 Ω i wymaganego pasma. Nie podłączać bezpośrednio do GPIO ani wejścia analogowego.",
    "steps": [
      "Poznaj kodowanie AES3",
      "Dobierz odbiornik i transformator",
      "Sprawdź lock",
      "Odczytaj parametry",
      "Przetestuj z wzorcem"
    ],
    "test": "Wykrywa prawidłowy sygnał i utratę synchronizacji, bez deklarowania pomiaru jakości bez kalibracji.",
    "review": true,
    "depends": [],
    "hours": 16,
    "lessons": [
      "7.3",
      "7.5",
      "7.12",
      "9.1",
      "9.2",
      "9.7",
      "9.8",
      "9.9",
      "9.13"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-13": {
    "title": "programowalny panel AV",
    "level": 4,
    "area": "Sterowanie AV",
    "goal": "Panel z przyciskami, enkoderem i ekranem, wysyłający komendy do urządzenia testowego przez RS-232 lub LAN.",
    "parts": [
      [
        52,
        1
      ],
      [
        50,
        1
      ],
      [
        53,
        1
      ],
      [
        58,
        4
      ],
      [
        25,
        1
      ],
      [
        13,
        60
      ]
    ],
    "tools": [
      "USB danych",
      "Drukarka 3D",
      "Urządzenie AV testowe"
    ],
    "missing": [],
    "blocks": [
      "Przyciski / enkoder",
      "ESP32 / konfiguracja",
      "RS-232 lub LAN"
    ],
    "wiring": "Przyciski do GPIO z pull-up, enkoder z poziomami 3,3 V, OLED I²C; MAX3232 dla RS-232. Komendy tylko z dokumentacji urządzenia.",
    "steps": [
      "Zaprojektuj mapę klawiszy",
      "Uruchom wejścia i ekran",
      "Dodaj protokół testowy",
      "Zintegruj urządzenie",
      "Wydrukuj obudowę"
    ],
    "test": "Każda komenda ma potwierdzenie lub timeout, brak wysyłania niezamierzonych poleceń.",
    "review": true,
    "depends": [
      "plan-9"
    ],
    "hours": 10,
    "lessons": [
      "3.7",
      "3.10",
      "3.12",
      "3.16",
      "4.7",
      "4.11",
      "4.19",
      "5.8",
      "7.1",
      "9.16"
    ],
    "links": [],
    "starter": "Pseudokod: odczyt przycisku z debounce → wyszukaj udokumentowaną komendę → wyślij → czekaj na odpowiedź z timeoutem → pokaż status.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-14": {
    "title": "laboratorium sieciowe",
    "level": 2,
    "area": "Sieci / VLAN",
    "goal": "Nauka zarządzania switchem, VLAN, portów access/trunk i budżetu PoE na odizolowanym stanowisku.",
    "parts": [
      [
        68,
        2
      ],
      [
        69,
        2
      ]
    ],
    "tools": [
      "Zyxel GS1200-8HPV3",
      "Router TP-Link",
      "Komputer i drugi host testowy"
    ],
    "missing": [],
    "blocks": [
      "Router / host A",
      "Switch VLAN",
      "Host B / PoE"
    ],
    "wiring": "Najpierw odizolowana sieć testowa. Ustal PVID, członkostwo VLAN i tagowanie; router musi obsługiwać 802.1Q, jeśli potrzebny routing między VLAN.",
    "steps": [
      "Zapisz konfigurację switcha",
      "Utwórz dwa VLAN",
      "Ustaw porty access",
      "Sprawdź izolację",
      "Sprawdź PoE i dokumentację"
    ],
    "test": "Hosty w tym samym VLAN komunikują się, w różnych nie bez routingu; dostęp administracyjny zachowany.",
    "review": false,
    "depends": [],
    "hours": 4,
    "lessons": [
      "5.1",
      "5.2",
      "5.3",
      "5.4",
      "5.5",
      "5.6",
      "5.10",
      "5.11",
      "5.12",
      "5.13",
      "5.14",
      "5.15",
      "5.16",
      "5.22"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-15": {
    "title": "domowy serwer i automatyka",
    "level": 4,
    "area": "Linux / IoT",
    "goal": "Lokalny serwer usług i automatyki, bezpieczny dostęp zdalny oraz kopie zapasowe.",
    "parts": [
      [
        70,
        1
      ]
    ],
    "tools": [
      "Mini PC lub stary MacBook",
      "Router",
      "Switch"
    ],
    "missing": [
      "Nośnik kopii zapasowej po doborze; UPS opcjonalny"
    ],
    "blocks": [
      "Urządzenia IoT",
      "Serwer Linux",
      "VPN / klient"
    ],
    "wiring": "Zainstaluj wspierany Linux, aktualizacje i lokalną zaporę; użyj VPN zamiast publicznego wystawiania paneli. Nie zapisuj sekretów w kartach projektu.",
    "steps": [
      "Wybierz host",
      "Zainstaluj system",
      "Skonfiguruj sieć i SSH",
      "Uruchom usługę automatyki",
      "Skonfiguruj VPN i backup"
    ],
    "test": "Dostęp lokalny i przez VPN, odtworzenie testowej kopii, brak niepotrzebnych publicznych portów.",
    "review": true,
    "depends": [
      "plan-14"
    ],
    "hours": 12,
    "lessons": [
      "5.4",
      "5.7",
      "6.1",
      "6.2",
      "6.3",
      "6.4",
      "6.5",
      "6.6",
      "6.7",
      "6.10",
      "6.11",
      "6.12"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-16": {
    "title": "Stream Deck",
    "level": 4,
    "area": "USB HID / druk 3D",
    "goal": "Programowalny panel skrótów komputerowych z przyciskami i enkoderem.",
    "parts": [
      [
        52,
        1
      ],
      [
        58,
        6
      ],
      [
        53,
        1
      ],
      [
        50,
        1
      ],
      [
        13,
        80
      ],
      [
        6,
        4
      ]
    ],
    "tools": [
      "USB danych",
      "Drukarka 3D"
    ],
    "missing": [],
    "blocks": [
      "Przyciski / enkoder",
      "ESP32-S3 USB HID",
      "macOS / Windows"
    ],
    "wiring": "Przyciski do zweryfikowanych GPIO i GND z pull-up; OLED I²C; użyj natywnego USB S3, nie portu wyłącznie UART.",
    "steps": [
      "Zaprojektuj klawiaturę",
      "Uruchom debounce",
      "Skonfiguruj HID",
      "Dodaj warstwę skrótów",
      "Wydrukuj obudowę"
    ],
    "test": "Jedno zdarzenie na naciśnięcie; skróty działają na wybranym systemie.",
    "review": true,
    "depends": [],
    "hours": 12,
    "lessons": [
      "3.1",
      "3.7",
      "3.10",
      "3.12",
      "3.16",
      "4.18",
      "8.4",
      "8.5",
      "8.6"
    ],
    "links": [],
    "starter": "Pseudokod: skanuj przyciski → debounce → zdarzenie naciśnięcia → wyślij przypisany raport USB HID → zwolnij klawisze.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-17": {
    "title": "generator 1 kHz",
    "level": 3,
    "area": "Audio analogowe",
    "goal": "Przenośne źródło sinusoidy 1 kHz do wstępnej kalibracji torów pętli indukcyjnych, z regulowanym poziomem.",
    "parts": [
      [
        21,
        1
      ],
      [
        13,
        50
      ],
      [
        16,
        2
      ],
      [
        23,
        1
      ]
    ],
    "tools": [
      "Multimetr",
      "Oscyloskop lub analizator audio"
    ],
    "missing": [
      "Układ generatora sinusoidalnego lub DAC + filtr",
      "Bufor wyjściowy i złącze audio",
      "Bezpieczne zasilanie bateryjne po doborze"
    ],
    "blocks": [
      "Generator / DAC",
      "Filtr i regulator",
      "Bufor / wyjście liniowe"
    ],
    "wiring": "NE555 sam daje przebieg prostokątny, nie zatwierdzoną sinusoidę. Dobierz topologię, filtr, poziom i izolację; nie podłączaj do wyjścia wzmacniacza.",
    "steps": [
      "Ustal poziomy i tolerancję",
      "Dobierz generator",
      "Zbuduj filtr i bufor",
      "Zmierz częstotliwość i THD",
      "Sprawdź obciążenie i baterię"
    ],
    "test": "1 kHz w ustalonej tolerancji, zmierzony poziom i zniekształcenia; dopiero potem użycie w instalacji.",
    "review": true,
    "depends": [],
    "hours": 10,
    "lessons": [
      "1.9",
      "2.4",
      "2.14",
      "7.3",
      "7.5",
      "7.12",
      "9.2",
      "9.5",
      "9.7",
      "9.17"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-18": {
    "title": "tester rezystancji/impedancji linii głośnikowych",
    "level": 5,
    "area": "Audio / pomiary",
    "goal": "Pomiar DC oraz impedancji przy wybranej częstotliwości na odłączonych liniach, z kalibracją.",
    "parts": [
      [
        52,
        1
      ],
      [
        50,
        1
      ],
      [
        23,
        1
      ]
    ],
    "tools": [
      "Multimetr wzorcowy",
      "Oscyloskop / analizator audio"
    ],
    "missing": [
      "Precyzyjny rezystor pomiarowy i źródło AC z ograniczeniem prądu",
      "Tor pomiarowy napięcia/prądu, zabezpieczenia i złącza"
    ],
    "blocks": [
      "Źródło małego AC",
      "Odłączona linia + shunt",
      "Pomiar U/I i wynik"
    ],
    "wiring": "Tylko odłączona, potwierdzona beznapięciowa linia. Rezystancja DC nie jest impedancją 1 kHz; pomiar amplitudy U/I daje moduł Z, faza wymaga osobnego pomiaru. Nie podłączać do aktywnej linii 100 V.",
    "steps": [
      "Zdefiniuj zakres i bezpieczeństwo",
      "Zaprojektuj źródło i ochronę",
      "Skalibruj na rezystorach",
      "Sprawdź obciążenia reaktywne",
      "Porównaj z miernikiem referencyjnym"
    ],
    "test": "Wyniki zgodne z ustaloną tolerancją na wzorcach; brak użycia na instalacji przed walidacją.",
    "review": true,
    "depends": [],
    "hours": 20,
    "lessons": [
      "1.3",
      "1.9",
      "2.10",
      "2.14",
      "7.3",
      "7.12",
      "9.2",
      "9.4",
      "9.7",
      "9.17"
    ],
    "links": [],
    "starter": "Kod nie jest jeszcze wymagany lub zostanie dobrany po weryfikacji architektury. Nie traktuj opisu jako gotowego firmware.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-19": {
    "title": "monitor systemu audio",
    "level": 4,
    "area": "Audio / IoT",
    "goal": "Monitor dostępności urządzeń i wybranych udokumentowanych alarmów z powiadomieniami.",
    "parts": [
      [
        52,
        1
      ],
      [
        63,
        1
      ],
      [
        70,
        1
      ]
    ],
    "tools": [
      "Switch",
      "Serwer lub komputer",
      "Urządzenie AV testowe"
    ],
    "missing": [],
    "blocks": [
      "Urządzenie / API",
      "Monitor LAN",
      "Alert / dziennik"
    ],
    "wiring": "Najpierw ping i lokalny test dostępności; następnie wyłącznie udokumentowane API/RS-232, preferuj odczyt. Brak dostępu do torów mocy i haseł w kodzie.",
    "steps": [
      "Ustal źródła danych",
      "Dodaj polling i timeout",
      "Rozróżnij awarie i utratę sieci",
      "Dodaj alert z deduplikacją",
      "Przetestuj symulowane awarie"
    ],
    "test": "Wykrywa kontrolowaną awarię i powrót; nie generuje lawiny powiadomień.",
    "review": true,
    "depends": [
      "plan-10",
      "plan-14"
    ],
    "hours": 12,
    "lessons": [
      "4.19",
      "5.8",
      "5.9",
      "5.10",
      "6.7",
      "6.8",
      "6.9",
      "6.10",
      "9.16"
    ],
    "links": [],
    "starter": "Pseudokod: co N sekund odczytaj status → zlicz kolejne błędy → zmień stan po progu → wyślij pojedynczy alert → potwierdź powrót.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  },
  "plan-20": {
    "title": "autorski kontroler AV – projekt końcowy.",
    "level": 5,
    "area": "Integracja AV",
    "goal": "Modułowy kontroler AV łączący panel, RS-232, Ethernet, konfigurację i diagnostykę.",
    "parts": [
      [
        52,
        1
      ],
      [
        25,
        1
      ],
      [
        63,
        1
      ],
      [
        50,
        1
      ],
      [
        53,
        1
      ],
      [
        58,
        4
      ],
      [
        13,
        100
      ]
    ],
    "tools": [
      "Switch",
      "Drukarka 3D",
      "Multimetr",
      "Urządzenia AV testowe"
    ],
    "missing": [
      "Docelowe zasilanie, złącza i ochrona po zatwierdzeniu architektury"
    ],
    "blocks": [
      "Panel użytkownika",
      "ESP32 / logika",
      "RS-232 / LAN / AV"
    ],
    "wiring": "Zintegruj sprawdzone moduły z wcześniejszych projektów. Zdefiniuj izolację, zasilanie, logikę awarii, uwierzytelnianie i wersjonowanie konfiguracji.",
    "steps": [
      "Ukończ panel i konwerter",
      "Zatwierdź wymagania",
      "Zaprojektuj architekturę",
      "Zintegruj podsystemy",
      "Przeprowadź testy awaryjne",
      "Udokumentuj urządzenie"
    ],
    "test": "Pełny scenariusz sterowania, bezpieczny restart, poprawne timeouty i kopia konfiguracji.",
    "review": true,
    "depends": [
      "plan-10",
      "plan-13",
      "plan-19"
    ],
    "hours": 24,
    "lessons": [
      "3.16",
      "4.11",
      "4.19",
      "5.8",
      "6.8",
      "7.1",
      "7.2",
      "7.3",
      "7.5",
      "7.12",
      "7.13",
      "9.15",
      "9.16",
      "9.18"
    ],
    "links": [],
    "starter": "Pseudokod: stan bezpieczny po starcie → wczytaj konfigurację → obsłuż panel i sieć → kolejka poleceń → potwierdzenie/timeout → log.",
    "starterKind": "Notatka / pseudokod — nie gotowy firmware"
  }
};
