/* VoiceModule 3.8.19 */
TL_PROJECT_PLANS['plan-21']={
  "title": "VoiceModule / Smart Voice / AI Assistant",
  "level": 4,
  "area": "Audio / IoT / AI",
  "goal": "Jedno urządzenie mono rozwijane w trzech etapach bez Dante.",
  "parts": [
    [
      75,
      1
    ],
    [
      76,
      1
    ],
    [
      77,
      1
    ],
    [
      78,
      1
    ],
    [
      79,
      1
    ]
  ],
  "tools": [
    "Zasilacz 5 V z ograniczeniem prądu",
    "Multimetr",
    "Płytka stykowa, przewody, kondensatory, przycisk i microSD do 32 GB z własnych zasobów",
    "Mac lub serwer lokalny"
  ],
  "missing": [],
  "blocks": [
    "V1: ESP32-S3 → UART → DFPlayer → głośnik",
    "V2: Wi-Fi / MQTT → ESP32-S3",
    "V3: INMP441 → I²S → ESP32-S3 ↔ serwer STT/AI/TTS → I²S MAX98357A → głośnik"
  ],
  "wiring": "Sprawdź pinout konkretnych modułów. W V1 zasil DFPlayer z 5 V, wspólna masa i UART 3,3 V po weryfikacji poziomów. W V3 odłącz DFPlayer od głośnika; INMP441 zasil 3,3 V, MAX98357A z 5 V, wspólna masa i I²S. Głośnik wyłącznie między wyjściami jednego wzmacniacza BTL, nie do GND. Zaczynaj od małej głośności. Klucze API tylko na serwerze.",
  "steps": [
    "Sprawdź BOM, microSD, zasilanie i pinout",
    "V1: przygotuj nagrania MP3 i uruchom DFPlayer przez UART",
    "V1: sprawdź głośność i odtwarzanie offline",
    "V2: dodaj Wi-Fi i MQTT, przetestuj alarm z czujnika",
    "V3: odłącz DFPlayer, podłącz INMP441 i MAX98357A",
    "V3: nagraj próbkę PCM i odtwórz odpowiedź przez I²S",
    "V3: połącz serwer STT/TTS i AI, przycisk push-to-talk",
    "Sprawdź utratę sieci, prywatność i zasilanie",
    "Zaprojektuj obudowę i udokumentuj wyniki"
  ],
  "test": "Poprawne komunikaty offline, MQTT po ponownym połączeniu, zrozumiała odpowiedź głosowa; brak nagrywania bez aktywacji; brak kluczy w firmware.",
  "review": true,
  "depends": [],
  "hours": 25,
  "lessons": [
    "1.4",
    "1.7",
    "3.1",
    "3.14",
    "4.3",
    "6.7",
    "6.8",
    "6.10",
    "8.6",
    "9.1",
    "9.4",
    "9.5",
    "9.7",
    "9.8",
    "9.9"
  ],
  "links": [],
  "starter": "Pseudokod: V1 UART play(track); V2 MQTT event → play(track); V3 push-to-talk → capture PCM → authenticated local server → response PCM → I²S playback. Nie jest gotowym firmware.",
  "starterKind": "Notatka / pseudokod — wymaga weryfikacji sprzętu"
};
