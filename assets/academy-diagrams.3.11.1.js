/* TECH LAB Academy — responsive, static instructional drawings, no external dependencies. */
(function(){
'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ink='#84e1cf', muted='#a9bdcb', white='#f1f7fa', amber='#ffce80', blue='#86caff';
const line=(x1,y1,x2,y2,c=ink,dash='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
const path=(d,c=ink,dash='')=>`<path d="${d}" stroke="${c}" stroke-width="2" fill="none" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
const text=(x,y,t,align='middle',c=white,size=12)=>`<text x="${x}" y="${y}" text-anchor="${align}" fill="${c}" font-size="${size}">${esc(t)}</text>`;
const label=(x,y,t)=>text(x,y,t,'middle',muted,11);
const dot=(x,y)=>`<circle cx="${x}" cy="${y}" r="3.1" fill="${ink}"/>`;
const rect=(x,y,w,h,fill='#172b38',stroke=ink,rx=5)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"/>`;
const box=(x,y,w,h,t,sub='',color=ink)=>rect(x,y,w,h,'#172b38',color)+text(x+w/2,y+(sub?17:h/2+4),t)+ (sub?text(x+w/2,y+32,sub,'middle',muted,10.5):'');
const arrow=(x1,y1,x2,y2,c=ink,both=false)=>{const a=Math.atan2(y2-y1,x2-x1);const head=(x,y,b)=>path(`M ${x-7*Math.cos(b-.55)} ${y-7*Math.sin(b-.55)} L ${x} ${y} L ${x-7*Math.cos(b+.55)} ${y-7*Math.sin(b+.55)}`,c);return line(x1,y1,x2,y2,c)+head(x2,y2,a)+(both?head(x1,y1,a+Math.PI):'');};
const gnd=(x,y)=>line(x,y,x,y+5)+line(x-11,y+5,x+11,y+5)+line(x-7,y+9,x+7,y+9)+line(x-3,y+13,x+3,y+13);
const rV=(x,y,desc)=>rect(x-9,y,18,33,'#101419',ink,0)+text(x+17,y+20,desc,'start');
const rH=(x,y,desc)=>rect(x,y-8,34,16,'#101419',ink,0)+text(x+17,y-15,desc);
const cap=(x,y,desc)=>line(x-13,y,x+13,y)+line(x-13,y+8,x+13,y+8)+text(x+19,y+8,desc,'start');
const diode=(x,y,desc,led=false,up=false)=>{const d=up?-1:1;return `<path d="M${x-10} ${y-9*d} L${x+10} ${y-9*d} L${x} ${y+9*d} Z" stroke="${ink}" stroke-width="2" fill="none"/>`+line(x-11,y+9*d,x+11,y+9*d)+text(x+17,y+4,desc,'start')+(led?arrow(x-13,y-4,x-26,y-17,amber)+arrow(x-17,y+6,x-30,y-7,amber):'');};
const drawings=Object.create(null);
function add(id,title,caption,h,body){drawings[id]={title,caption,h,body};}
function flow(id,title,caption,steps){const h=steps.length*60+8;let b='';steps.forEach((s,i)=>{const y=10+i*60;b+=box(49,y,262,40,Array.isArray(s)?s[0]:s,Array.isArray(s)?s[1]:'');if(i<steps.length-1)b+=arrow(180,y+40,180,y+58);});add(id,title,caption,h,b);}
function chain(id,title,caption,items){let b='';const w=96, xs=[12,132,252];items.forEach((n,i)=>{b+=box(xs[i],27,w,45,Array.isArray(n)?n[0]:n,Array.isArray(n)?n[1]:'');if(i<items.length-1)b+=arrow(xs[i]+w,49,xs[i+1],49);});add(id,title,caption,100,b);}
function ledCircuit(id,v,r,caption){add(id,'LED z rezystorem szeregowym',caption,207,
 text(126,19,v)+line(126,25,126,40)+rV(126,40,r)+line(126,73,126,106)+diode(126,115,'LED',true)+line(126,124,126,165)+gnd(126,165)+label(126,192,'GND / 0 V')+arrow(75,46,75,108,blue)+text(64,81,'I','end',blue));}
ledCircuit('2.1','+5 V','330 Ω','Rezystor ogranicza prąd LED. Dla Vf ≈ 2 V: I ≈ 9 mA.');
ledCircuit('2.3','+3,3 V','220 Ω','Anoda od strony rezystora, katoda (kreska symbolu) od strony GND.');
add('2.2','Dzielnik napięcia','Woltomierz mierzy Vout względem GND. Bez obciążenia: Vout = Vin × R2/(R1+R2).',210,
 text(110,20,'Vin = 3,3 V')+line(110,26,110,39)+rV(110,39,'R1 10 kΩ')+line(110,72,110,105)+dot(110,105)+line(110,105,242,105)+dot(242,105)+text(242,91,'Vout ≈ 1,65 V')+line(110,105,110,129)+rV(110,129,'R2 10 kΩ')+line(110,162,110,178)+gnd(110,178)+label(110,204,'GND'));
add('2.4','Ładowanie kondensatora RC','Węzeł pomiarowy jest na kondensatorze; τ = R × C = 1 s. Zachowaj biegunowość elektrolitu.',170,
 text(27,30,'3,3 V','start')+line(31,60,78,60)+rH(78,60,'10 kΩ')+line(112,60,197,60)+dot(197,60)+line(197,60,300,60)+text(300,45,'Vc')+line(197,60,197,94)+cap(197,94,'100 µF')+text(178,88,'+','end',amber)+line(197,102,197,136)+gnd(197,136)+label(197,161,'GND'));
add('2.5','Cewka z diodą gaszącą','Dioda jest podłączona równolegle do cewki, katodą do dodatniego zasilania. Klucz pozostaje uproszczonym symbolem.',244,
 text(150,19,'+V (DC)')+line(150,25,150,39)+dot(150,39)+path('M150 39 V53 C172 53 172 65 150 65 C172 65 172 77 150 77 C172 77 172 89 150 89 C172 89 172 101 150 101 V117')+text(180,79,'Cewka','start')+dot(150,117)+path('M150 39 H70 V69')+diode(70,80,'D1',false,true)+path('M70 89 V117 H150')+line(150,117,150,143)+dot(150,143)+path('M150 143 L170 172')+dot(150,184)+line(150,184,150,206)+gnd(150,206)+text(176,164,'Klucz','start')+label(150,233,'GND'));
add('2.6','NPN jako klucz dolny','Przykład LED z rezystorem. GPIO steruje bazą przez Rb; emiter jest połączony z GND.',250,
 text(224,17,'+5 V')+line(224,23,224,31)+rV(224,31,'R LED')+line(224,64,224,77)+diode(224,86,'LED',true)+line(224,95,224,114)+path('M224 114 V126 L199 145 M199 134 V176 M199 164 L224 183 V207')+arrow(212,174,223,182)+text(235,132,'C','start')+text(235,185,'E','start')+text(188,129,'B')+line(199,155,148,155)+rH(114,155,'2,2 kΩ')+line(114,155,55,155)+text(54,143,'GPIO')+gnd(224,207)+label(224,235,'GND'));
add('2.7','MOSFET N jako klucz dolny','Bramka sterowana przez Rg, pull-down utrzymuje stan wyłączenia. Dobierz MOSFET o gwarantowanym RDS(on) przy 3,3 V.',271,
 text(263,17,'+V (DC)')+line(263,23,263,31)+rV(263,31,'R LED')+line(263,64,263,73)+diode(263,82,'LED',true)+line(263,91,263,115)+path('M263 115 V131 H249 V146 M249 151 V164 M249 169 V184 H263 V220')+path('M235 137 V184 M235 159 H198')+text(270,127,'D','start')+text(270,194,'S','start')+text(224,131,'G')+line(198,159,99,159)+rH(65,159,'100 Ω')+line(26,159,65,159)+text(31,145,'GPIO')+dot(163,159)+line(163,159,163,180)+rV(163,180,'100 kΩ')+line(163,213,163,236)+path('M263 220 V236 H163')+gnd(263,236)+label(263,263,'GND'));
add('2.8','Przekaźnik: cewka i styki','Sterownik zasila cewkę. COM i NC są zwarte w spoczynku, NO pozostaje otwarty. Rysunek pokazuje dwa obwody, bez połączenia elektrycznego.',221,
 box(12,18,102,38,'GPIO')+arrow(63,56,63,80)+box(12,80,102,40,'Sterownik')+arrow(63,120,63,151)+rect(29,151,68,31,'#101419')+text(63,171,'Cewka')+line(97,167,173,167,muted,'5 4')+dot(183,167)+line(183,167,183,191)+text(183,207,'COM')+path('M183 167 L243 104')+dot(243,104)+line(243,104,300,104)+text(308,108,'NC','start')+dot(243,139)+line(243,139,300,139)+text(308,143,'NO','start')+text(245,73,'Styki (spoczynek)'));
flow('2.9','Tor zasilania','Przetwornica dopasowuje napięcie do odbiornika, zabezpieczenie ogranicza skutki awarii.',[['Źródło DC','np. 12 V'],['Zabezpieczenie','bezpiecznik / ograniczenie prądu'],['DC/DC buck','np. 12 V → 5 V'],['Odbiornik','np. 5 V / 1 A']]);
flow('2.10','Ochrona układu','Przykładowa kolejność bloków. Dobór elementów i parametrów wymaga uwzględnienia źródła i odbiornika.',[['Wejście 5 V'],['Bezpiecznik','ochrona nadprądowa'],['Ochrona polaryzacji','dioda / odpowiedni MOSFET'],['Układ niskonapięciowy']]);
add('2.11','NE555 — układ astabilny','Schemat funkcjonalny: RA między VCC i pinem 7, RB między pinem 7 i węzłem 2/6; C od węzła 2/6 do GND. RESET (4) do VCC; pin 5 może być odsprzęgnięty zgodnie z kartą.',260,
 text(105,17,'VCC')+path('M105 23 V34 H257 V49 M105 34 V42')+dot(105,34)+rV(105,42,'RA')+line(105,75,105,97)+dot(105,97)+path('M105 97 H190')+text(181,90,'7','end')+line(105,97,105,116)+rV(105,116,'RB')+line(105,149,105,174)+dot(105,174)+path('M105 174 H171 V151 H190 M171 151 V129 H190')+dot(171,151)+text(184,123,'2','end')+text(184,145,'6','end')+line(105,174,105,195)+cap(105,195,'C')+line(105,203,105,229)+gnd(105,229)+rect(190,49,133,145)+text(257,76,'NE555')+label(257,59,'8 / 4')+text(199,100,'DIS','start',muted,10)+text(199,132,'TRIG','start',muted,10)+text(199,154,'THR','start',muted,10)+text(297,117,'3','end')+arrow(323,121,350,121)+text(275,137,'OUT')+text(257,184,'1 GND')+line(257,194,257,229)+gnd(257,229));
chain('2.12','Sterowanie PWM','Sterownik dopasowuje prąd i napięcie do odbiornika; GPIO nie zasila bezpośrednio silnika.',[['GPIO','PWM'],['Sterownik','klucz PWM'],['Odbiornik','np. silnik']]);
add('2.14','Filtr dolnoprzepustowy RC','Wyjście mierzone na kondensatorze; dla R = 1 kΩ oraz C = 100 nF częstotliwość graniczna wynosi ok. 1,59 kHz.',188,
 text(35,42,'Vin')+line(20,65,78,65)+rH(78,65,'1 kΩ')+line(112,65,315,65)+dot(205,65)+text(312,48,'Vout')+line(205,65,205,105)+cap(205,105,'100 nF')+line(205,113,205,151)+gnd(205,151)+label(205,178,'GND'));
add('3.1','Bloki ESP32-S3','Schemat logiczny, nie pinout modułu. Flash i PSRAM współpracują z MCU.',188,
 box(12,22,94,42,'USB')+arrow(106,43,135,43,ink,true)+box(135,22,100,42,'ESP32-S3','MCU')+arrow(235,43,254,43,ink,true)+box(254,22,94,42,'GPIO')+arrow(180,64,180,99,ink,true)+path('M180 99 H82 V122 M180 99 H278 V122')+box(18,122,128,45,'Flash','program / dane')+box(214,122,128,45,'PSRAM','pamięć robocza'));
add('3.7','Przycisk z INPUT_PULLUP','Po zwolnieniu przycisku wejście jest HIGH; wciśnięcie zwiera je do masy (LOW). Rezystor może być wewnętrzny.',207,
 text(128,18,'+3,3 V')+line(128,24,128,43)+rV(128,43,'Pull-up')+line(128,76,128,100)+dot(128,100)+line(128,100,263,100)+box(263,81,76,38,'GPIO')+line(128,100,128,125)+dot(128,125)+path('M128 125 L148 150')+dot(128,159)+line(128,159,128,177)+gnd(128,177)+text(155,146,'Przycisk','start'));
function i2c(id,title,caption){add(id,title,caption,211,
 box(12,20,104,38,'ESP32')+box(242,20,106,38,'AHT20')+box(242,156,106,38,'BMP280')+
 path('M64 58 V77 H294 V58',blue)+path('M86 58 V102 H316 V58',ink)+
 path('M294 77 V156',blue)+path('M316 102 V156',ink)+dot(294,77)+dot(316,102)+
 text(174,69,'SDA','middle',blue)+text(174,96,'SCL','middle',ink)+
 path('M128 77 V48',blue)+path('M152 102 V48',ink)+rect(119,28,18,20,'#101419',blue,0)+rect(143,28,18,20,'#101419',ink,0)+path('M128 28 V15 H152 V28',muted)+label(140,12,'3,3 V')+label(174,133,'Pull-up na obu liniach')+label(125,162,'VCC i GND wspólne'));
}
i2c('3.11','Dwa czujniki na I²C','SDA i SCL są współdzielone (różne adresy). Linie podciągnij do zgodnego napięcia, uwzględniając rezystory na modułach.');
flow('3.17','Przepływ telemetrii IoT','Czujnik przekazuje pomiary do ESP; broker MQTT pośredniczy w dostawie danych do aplikacji.',[['Czujnik','pomiar'],['ESP32','odczyt i publikacja'],['Broker MQTT','tematy'],['Serwer','historia danych'],['Panel','wizualizacja']]);
add('4.3','UART — skrzyżowanie TX/RX','Obie strony muszą mieć zgodne poziomy logiczne. TX A do RX B, TX B do RX A, wspólne GND.',172,
 rect(12,15,100,142)+rect(248,15,100,142)+text(62,34,'UART A')+text(298,34,'UART B')+
 text(103,60,'TX','end')+text(103,94,'RX','end')+text(103,139,'GND','end')+
 text(257,60,'RX','start')+text(257,94,'TX','start')+text(257,139,'GND','start')+
 arrow(112,56,248,56,blue)+arrow(248,90,112,90,ink)+line(112,135,248,135,muted));
function rs232(id){add(id,'Konwersja UART ↔ RS-232','Nie podłączaj RS-232 bezpośrednio do GPIO. Po stronie TTL użyj zgodnej logiki 3,3 V, a po stronie RS-232 sprawdź TX/RX i pinout.',174,
 box(12,30,96,44,'ESP32','UART 3,3 V')+box(132,30,96,44,'MAX3232','transceiver')+box(252,30,96,44,'Urządzenie','RS-232')+
 arrow(108,43,132,43,blue)+arrow(132,62,108,62)+arrow(228,43,252,43,blue)+arrow(252,62,228,62)+
 path('M60 74 V114 H300 V74',muted)+line(180,74,180,114,muted)+dot(180,114)+gnd(180,114)+label(180,154,'Wspólna masa sygnałowa'));}
rs232('4.4');rs232('4.10');
add('4.13','Przykładowa ramka własnego protokołu','SOF synchronizuje, LEN opisuje długość, CMD określa operację, DATA niesie treść, CRC wykrywa część błędów.',150,
 ['SOF','LEN','CMD','DATA','CRC'].map((x,i)=>rect(12+i*67,35,67,48,i===3?'#244661':'#172b38',ink,0)+text(45.5+i*67,63,x)).join('')+arrow(12,109,348,109,blue)+label(180,132,'Kolejność bajtów → (pola nie w skali)'));
add('4.14','RS-485: magistrala różnicowa','Rezystory 120 Ω na obu fizycznych końcach (typowa impedancja kabla). Odgałęzienia krótkie; połączenia masy/odniesienia dobierz wg urządzeń.',198,
 line(30,66,330,66,blue)+line(30,114,330,114,ink)+text(20,62,'A','end',blue)+text(20,110,'B','end',ink)+
 rect(25,75,10,30,'#101419',amber,0)+line(30,66,30,75,amber)+line(30,105,30,114,amber)+rect(325,75,10,30,'#101419',amber,0)+line(330,66,330,75,amber)+line(330,105,330,114,amber)+
 label(45,133,'120 Ω')+label(315,133,'120 Ω')+
 box(70,15,100,36,'Węzeł 1')+box(190,150,100,36,'Węzeł 2')+path('M105 51 V66',blue)+dot(105,66)+path('M135 51 V114',ink)+dot(135,114)+path('M225 150 V66',blue)+dot(225,66)+path('M255 150 V114',ink)+dot(255,114));
add('4.15','Modbus RTU: żądanie i odpowiedź','Urządzenie master inicjuje żądanie kierowane do adresu slave; odpowiedź zależy od funkcji (broadcast nie ma odpowiedzi).',160,
 box(12,20,100,43,'Master')+box(248,20,100,43,'Slave')+arrow(112,33,248,33,blue)+arrow(248,53,112,53,ink)+label(180,18,'Żądanie')+label(180,74,'Odpowiedź')+
 ['Adres','Funkcja','Dane','CRC'].map((x,i)=>rect(12+i*84,100,84,37,'#172b38',ink,0)+text(54+i*84,123,x)).join(''));
add('4.16','I²C i SPI — porównanie połączeń','I²C dzieli linie SDA/SCL i adresuje urządzenia; SPI ma wspólne linie zegara/danych oraz osobne CS. Zasilanie i masa nie zostały pokazane.',255,
 text(180,19,'I²C')+box(12,30,93,35,'MCU')+box(255,30,93,35,'Czujnik 1')+box(255,77,93,35,'Czujnik 2')+path('M105 40 H255 M220 40 V87 H255',blue)+path('M105 55 H255 M235 55 V102 H255')+dot(220,40)+dot(235,55)+label(164,34,'SDA')+label(164,70,'SCL')+
 line(12,124,348,124,muted,'3 4')+text(180,144,'SPI')+box(12,158,93,40,'MCU')+box(255,157,93,40,'Układ 1')+box(255,209,93,36,'Układ 2')+
 path('M105 168 H255 M230 168 V219 H255',blue)+dot(230,168)+label(173,162,'SCLK/MOSI/MISO')+path('M105 188 H255',amber)+label(165,183,'CS1')+path('M105 198 V232 H255',ink)+label(166,225,'CS2'));
chain('4.19','Sterowanie urządzeniem AV po IP','Kontroler komunikuje się zgodnie z protokołem producenta, np. TCP/IP.',[['Kontroler','klient'],['Sieć IP','Ethernet'],['Urządzenie','AV / DSP']]);
flow('5.1','Warstwy komunikacji','Każda warstwa ma odrębną funkcję. Na schemacie uproszczony model TCP/IP z rozdzieleniem warstwy fizycznej.',[['Aplikacja','HTTP / DNS'],['Transport','TCP / UDP'],['Sieć','IP'],['Łącze danych','Ethernet / MAC'],['Fizyczna','przewód / sygnał']]);
add('5.13','Port access oraz trunk','Port access przyjmuje ruch nietagowany w VLAN 20; trunk przenosi tagi 802.1Q dla VLAN 10 i 20.',173,
 box(12,49,96,48,'ESP32','VLAN 20')+box(132,49,96,48,'Switch','zarządzalny')+box(252,49,96,48,'Router','L3')+
 arrow(108,73,132,73,blue,true)+arrow(228,73,252,73,amber,true)+path('M120 45 V25 H59',blue)+text(60,18,'Access / untagged')+path('M240 101 V129 H303',amber)+text(300,147,'Trunk / tagged')+label(300,160,'VLAN 10 + 20'));
add('5.20','RSTP — redundantna topologia','Połączenie oznaczone linią przerywaną jest logicznie zablokowane w przykładowym stanie drzewa; może zostać użyte po awarii aktywnej ścieżki.',194,
 box(123,14,114,42,'Switch A','root bridge')+box(12,140,110,42,'Switch B')+box(238,140,110,42,'Switch C')+
 line(139,56,67,140,ink)+line(221,56,293,140,ink)+line(122,161,238,161,amber,'7 5')+text(180,151,'blokada STP','middle',amber,11)+label(180,100,'Aktywne ścieżki'));
chain('6.7','MQTT: publikacja i subskrypcja','Broker odbiera publikację na temat i przekazuje ją klientom subskrybującym pasujący temat.',[['ESP32','publisher'],['Broker','MQTT'],['Panel','subscriber']]);
add('6.13','System pomiarowy i serwer','Przepływ telemetrii przez broker i zapis w bazie; UPS zasila infrastrukturę, nie stanowi ścieżki danych.',219,
 box(12,16,104,42,'ESP32','czujnik')+arrow(116,37,136,37)+box(136,16,104,42,'Broker','MQTT')+box(252,16,96,42,'Baza','historia')+arrow(240,37,252,37)+arrow(300,58,300,91)+box(252,91,96,42,'Panel','wykresy')+rect(118,7,237,137,'none',muted,6).replace('stroke-width="1.6"','stroke-width="1" stroke-dasharray="4 4"')+label(180,156,'Serwer / usługi')+box(12,165,104,42,'UPS','zasilanie',amber)+path('M116 186 H180 V144',amber,'6 4'));
add('7.2','Architektura termometru ESP32','Linie niebieskie oznaczają dane, pomarańczowe zasilanie. Na schemacie blokowym nie podano wszystkich przewodów.',201,
 box(12,14,102,40,'5 V','źródło',amber)+arrow(114,34,131,34,amber)+box(131,14,98,40,'Regulator','3,3 V',amber)+arrow(180,54,180,83,amber)+box(131,83,98,44,'ESP32')+
 box(12,83,96,44,'Czujnik','I²C')+arrow(108,105,131,105,blue,true)+box(252,83,96,44,'OLED','I²C')+arrow(229,105,252,105,blue)+
 label(180,163,'Zasilanie i GND do wszystkich bloków')+label(180,184,'Niebieski: dane / żółty: zasilanie'));
i2c('7.3','Połączenia zasilania i magistrali I²C','Zasil moduły ze zgodnego napięcia; SDA i SCL współdzielą magistralę. Zweryfikuj konkretne numery pinów i obecność pull-up.');
add('8.1','Bambu Lab A1 Combo — ruch i podawanie','Widok poglądowy, nie w skali. Zostaw prześwit na ruch stołu, przewód grzałki oraz prowadzenie PTFE.',265,
 rect(16,123,208,112,'#12212b',muted)+rect(35,40,18,141,'#253b48',ink,2)+rect(188,40,18,141,'#253b48',ink,2)+rect(35,40,171,15,'#253b48',ink,2)+rect(48,85,146,11,'#253b48',ink,2)+rect(105,77,43,35,'#23433f',ink)+text(126,98,'Głowica','middle',white,10)+path('M125 112 L130 120 L135 112',amber)+
 rect(66,152,119,63,'#354352',blue,3)+text(126,183,'Stół')+arrow(126,223,126,250,blue,true)+label(169,249,'Oś Y')+
 box(244,35,102,43,'AMS lite','4 rolki')+path('M244 57 H229 V23 H126 V77',amber,'5 3')+label(181,19,'PTFE')+
 rect(56,137,139,91,'none',blue,2).replace('stroke-width="1.6"','stroke-width="1" stroke-dasharray="4 4"'));
add('8.6','Obudowa elektroniki — przekrój','Pokrywa, przestrzeń nad częściami, PCB, dystanse i podstawa. Zostaw luz na przewody i złącza.',231,
 rect(27,23,306,25,'#253b48',muted)+text(180,39,'Pokrywa')+path('M35 48 V202 H325 V48',muted,'4 4')+
 rect(110,100,43,29,'#253b48',amber)+rect(174,114,50,15,'#253b48',amber)+text(132,94,'MCU')+rect(59,129,240,12,'#23433f',ink,1)+text(180,138,'PCB','middle',white,10)+
 rect(79,141,16,43,'#253b48',muted,1)+rect(265,141,16,43,'#253b48',muted,1)+text(180,165,'Dystanse')+rect(27,184,306,25,'#253b48',muted,2)+text(180,200,'Podstawa')+arrow(315,53,315,123,blue,true)+text(302,84,'Luz','end',blue));
add('9.3','Symetryczny tor audio XLR','Odbiornik różnicowy korzysta z różnicy sygnałów na pinach 2 i 3. Pin 1 jest ekranem; schemat poglądowy bez szczegółów połączeń obudowy.',190,
 rect(12,22,94,130)+text(59,40,'Źródło')+rect(254,22,94,130)+text(301,40,'Wejście')+
 text(95,65,'2 (+)','end')+text(95,102,'3 (−)','end')+text(95,139,'1','end')+
 text(265,65,'2 (+)','start')+text(265,102,'3 (−)','start')+text(265,139,'1','start')+
 path('M106 61 H254',blue)+path('M106 98 H254',ink)+path('M106 135 H254',muted,'5 3')+label(180,52,'Hot')+label(180,93,'Cold')+label(180,126,'Ekran')+label(180,170,'Para symetryczna'));
flow('9.5','Tor audio: od mikrofonu do głośnika','Dobierz gain na kolejnych etapach, zachowując zapas przed przesterowaniem.',[['Mikrofon','niski poziom'],['Przedwzmacniacz','gain'],['DSP','filtry / routing'],['Końcówka mocy','wzmocnienie mocy'],['Głośnik','dźwięk']]);
flow('9.8','Cyfrowy mikrofon I²S','MCU zbiera strumień próbek, bufor pozwala przetwarzać dane porcjami.',[['INMP441','dane I²S'],['ESP32','odbiór próbek'],['Bufor / DMA','blok danych'],['Zapis / analiza','np. poziom sygnału']]);
chain('9.10','Dante: subskrypcja audio','Przykładowy przepływ jednego strumienia TX → RX przez sieć. Routing kanałów konfiguruje się w zgodnym oprogramowaniu.',[['Nadajnik','TX'],['Switch','sieć IP'],['Odbiornik','RX']]);
add('9.13','PTP — drzewo synchronizacji','Grandmaster jest źródłem czasu; odbiorniki wymieniają komunikaty synchronizacyjne zgodnie z profilem PTP.',206,
 box(111,12,138,39,'Grandmaster','zegar odniesienia')+arrow(180,51,180,78,blue)+box(111,78,138,39,'Switch','transport PTP')+
 path('M180 117 V135 H58 V156 M180 135 H302 V156',blue)+arrow(180,135,180,156,blue)+arrow(58,145,58,156,blue)+arrow(302,145,302,156,blue)+
 box(12,156,92,37,'Zegar A')+box(134,156,92,37,'Zegar B')+box(256,156,92,37,'Zegar C'));
add('9.18','Logika kontrolera AV','Rozdzielenie UI, logiki, transportów i zapisu ułatwia testowanie oraz serwis.',238,
 box(119,12,122,35,'UI / panel')+arrow(180,47,180,72,blue,true)+box(119,72,122,47,'ESP32','logika komend')+
 path('M180 119 V140 H67 V158 M180 140 H293 V158',blue)+arrow(67,145,67,158,blue,true)+arrow(293,145,293,158,blue,true)+arrow(180,140,180,158,muted)+
 box(12,158,110,57,'RS-232','MAX3232')+box(125,158,110,57,'Logi','magazyn danych')+box(238,158,110,57,'IP','Ethernet / Wi-Fi'));
add('3.8','ADC: od napięcia do kodu','Przykład idealnej skali 12-bitowej przy zakresie 0–3,3 V. Rzeczywisty zakres ESP zależy od konfiguracji i kalibracji.',146,
 box(12,21,98,45,'Napięcie','np. 1,65 V')+arrow(110,43,132,43)+box(132,21,96,45,'ADC','12 bitów')+arrow(228,43,250,43)+box(250,21,98,45,'Kod','ok. 2048')+
 line(30,99,330,99,blue)+line(30,93,30,105,blue)+line(180,93,180,105,blue)+line(330,93,330,105,blue)+dot(180,99)+label(30,122,'0')+label(180,122,'2048')+label(330,122,'4095'));
add('3.9','PWM — różne wypełnienia','Przy tej samej częstotliwości wypełnienie 25% oznacza krótszy czas HIGH niż 50% lub 75%. Napięcie szczytowe pozostaje takie samo.',222,
 [25,50,75].map((d,i)=>{const y=35+i*60,w=108*d/100;
 return text(14,y+11,d+'%','start')+line(70,y+22,336,y+22,muted,'3 4')+path('M70 '+(y+22)+' V'+y+' H'+(70+w)+' V'+(y+22)+' H178 V'+y+' H'+(178+w)+' V'+(y+22)+' H286',blue)+line(70,y-7,70,y+27,muted,'3 3')+line(178,y-7,178,y+27,muted,'3 3')+line(286,y-7,286,y+27,muted,'3 3');}).join('')+arrow(70,208,178,208,amber,true)+label(124,198,'Okres T'));
add('4.6','UART — ramka 8N1','Przykładowy bajt 0x55: transmisja bitów danych od najmniej znaczącego (LSB). Stan spoczynku i bit STOP są wysokie.',152,
 label(20,12,'Idle')+label(53,12,'Start')+label(179,12,'8 bitów danych')+label(309,12,'Stop')+
 [1,0,1,0,1,0,1,0,1,0,1].map((v,i)=>{const x=10+i*31,y=v?36:78;return line(x,y,x+31,y,blue)+(i?line(x,y,x,i%2===0?78:36,blue):'')+line(x,27,x,92,muted,'3 4')+label(x+15.5,110,i===0?'1':i===1?'0':i===10?'1':String(v));}).join('')+label(180,137,'Jednostka czasu jednego bitu'));
add('9.6','Filtry LPF i HPF — odpowiedź poglądowa','Dolnoprzepustowy tłumi wyższe częstotliwości, górnoprzepustowy niższe. Rysunek jakościowy, bez dokładnej skali charakterystyki.',180,
 path('M39 18 V139 H337',muted)+text(34,17,'Gain','end',muted,10)+text(337,163,'f →','end',muted,11)+path('M39 46 H155 Q181 46 198 65 L309 127',blue)+path('M55 127 L165 65 Q181 46 207 46 H331',amber)+line(181,21,181,139,muted,'4 4')+label(181,153,'fc')+text(86,35,'LPF','middle',blue)+text(270,35,'HPF','middle',amber));
function render(id){
 const a=drawings[id];if(!a)return '';
 const {title,caption,h,body}=a;
 return `<figure class="academy-drawing" style="margin:10px 0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${h}" role="img" aria-label="${esc(title)}" style="display:block;width:100%;height:auto;max-height:none;max-width:560px;margin:0 auto;background:#101419;border-radius:8px" font-family="system-ui,sans-serif" stroke-linecap="round" stroke-linejoin="round"><title>${esc(title)}</title><desc>${esc(caption)}</desc>${body}</svg><figcaption style="line-height:1.55;margin-top:8px;color:inherit"><strong>${esc(title)}</strong><br>${esc(caption)}</figcaption></figure>`;
}
window.TLAcademyDiagrams=Object.freeze({render,ids:Object.freeze(Object.keys(drawings))});
})();
