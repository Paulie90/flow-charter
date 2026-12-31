# `flow-charter` 0.1: założenia biznesowe

Biblioteka npm do rysowania i edycji schematów przebiegu (flowchartów). Rysuje w SVG, interakcje obsługuje
eventami DOM, kod jest w TypeScript.

- Data: 2026-12-17
- Źródło: wstępny opis zadania i wywiad doprecyzowujący.
- Status: wszystkie punkty są ustalone (opis wstępny, wywiad, przegląd założeń domyślnych i porównanie z Linearem).
  Kwestii otwartych brak (rozdz. 17).
- Nazwy metod, eventów, opcji i klas CSS są robocze. Ostateczne nazwy ustala projekt API (CHA-28). Ustalone
  2026-12-17: typy danych `DiagramNode` i `DiagramLink`, sygnatury przeliczania współrzędnych, zachowanie po
  `destroy()`, `getSelection()`, `VetoError`, kontener w dokumencie.

---

## 1. Cel i zakres

Wersja 0.1 daje edytor schematów osadzany w aplikacji hosta. Biblioteka zarządza Workspace (pan, zoom, siatka),
Node'ami, Portami i Linkami, kolizjami, przyciąganiem do siatki i kształtem Linków. Host dostarcza typy Node'ów i
dane diagramu, wywołuje API, nasłuchuje eventów i może zablokować każdą zmianę (veto).

0.1 to pierwsza wersja. Model danych i API muszą pozwalać na rozbudowę bez łamania zgodności, stąd pole `version`
w danych.

## 2. Słownik pojęć

| Pojęcie | Znaczenie |
| --- | --- |
| **Workspace** | Nieskończona powierzchnia, na której leżą wszystkie elementy schematu. Ma siatkę z kropek. |
| **Node** (bloczek) | Element schematu o kształcie z typu, z nazwą i 8 Portami (po 2 na każdej z 4 stron). |
| **Typ Node** | Definicja podawana przez hosta: id, nazwa wyświetlana, kształt, rozmiar, klasa CSS. |
| **Port** | Punkt na obrysie Node'a. Z Portu zaczyna się i na Porcie kończy Link. |
| **Link** (połączenie) | Skierowana krzywa Béziera od Portu źródłowego do Portu docelowego, z nazwą i strzałką. |
| **Host** | Aplikacja, która używa biblioteki. |
| **Użytkownik** | Osoba, która edytuje schemat w UI hosta. |
| **Oczko siatki** | Krok siatki przyciągania (`gridSize`), w jednostkach Workspace. |
| **Jednostka Workspace** | 1 px ekranu przy zoom = 1. |
| **Veto** | Asynchroniczny callback hosta wywoływany przed zmianą. Może ją zablokować. |
| **Źródło zmiany** | `user` (gest w UI) albo `api` (wywołanie metody przez hosta). |

## 3. Sprzeczności i luki w opisie wstępnym: rozstrzygnięcia

| # | Problem w opisie | Rozstrzygnięcie |
| --- | --- | --- |
| 1 | Są eventy usunięcia Node'a i Linka, ale żadna akcja nie usuwa. | Usuwanie przez API oraz przez pojedyncze zaznaczenie i klawisz Delete (rozdz. 8.6). |
| 2 | Jest event zmiany Portu w Linku, ale żadna akcja nie przepina. | Przepinanie przez uchwyty na końcach zaznaczonego Linka oraz przez API (rozdz. 8.4). |
| 3 | Event dodania Node'a nie wystąpi, bo Node dodaje tylko API. | Eventy są wysyłane także dla zmian z API, z polem `source` (rozdz. 12). |
| 4 | Node zatrzymuje się, gdy **kursor** najedzie na inny Node, ale Node'y nie mogą nachodzić (krawędź nachodzi wcześniej niż kursor). | Blokadę wyzwala nakładanie się prostokątów pozycji docelowej z odstępem 1 oczka (rozdz. 9). |
| 5 | Dane Linka „między bloczkami”, a definicja „między Portami”. Opis danych urywa się na „(id”. | Link łączy Porty. Pełny format w rozdz. 4.4. |
| 6 | Link ma nazwę, ale nic jej nie ustawia. | Nazwa w danych i w API oraz edycja inline (rozdz. 8.7). |
| 7 | „Grubość siatki”. | To krok siatki (rozmiar oczka), domyślnie 20 (rozdz. 6). |
| 8 | W danych Node'a brak rozmiaru, a jest potrzebny do kolizji i siatki. | Rozmiar jest stały i definiuje go typ Node (rozdz. 4.1). |
| 9 | „Po 2 Porty z każdej strony” jest niejednoznaczne. | 8 Portów: po 2 na każdej z 4 stron (rozdz. 4.3). |
| 10 | Nie wiadomo, co robi LPM na Linku (pan działa tylko poza Linkiem). | Klik zaznacza, dwuklik edytuje nazwę, przeciąganie środka nic nie robi (rozdz. 8.1). |
| 11 | Brak odczytu stanu, więc host nie zapisze diagramu. | Metoda `getState()` (rozdz. 11). |
| 12 | Nie wiadomo, jak użytkownik dodaje Node w UI. | Host robi to przez API i dostaje przeliczanie współrzędnych ekran → Workspace (rozdz. 8.8). |
| 13 | LPM na Porcie tworzy Link, a koniec Linka leży na Porcie, więc przepinanie koliduje z tworzeniem. | Uchwyty przepinania są tylko na zaznaczonym Linku (rozdz. 8.4). |
| 14 | Delete działający globalnie usuwałby elementy podczas pisania w formularzach hosta i w każdej instancji naraz. | Delete działa tylko z fokusem w kontenerze biblioteki (rozdz. 8.6). |

---

## 4. Model danych

### 4.1 Typ Node

Host podaje listę typów przy tworzeniu instancji. Lista jest stała przez cały czas życia instancji.

| Pole | Typ | Wymagane | Opis |
| --- | --- | --- | --- |
| `id` | string | tak | Unikalne w liście typów, bez białych znaków i różne od nazw stanów Node'a (rozdz. 13). Wartość `DiagramNode.type` wskazuje na nie. |
| `label` | string | tak | Nazwa wyświetlana typu, np. do palety hosta. Biblioteka jej nie rysuje. |
| `shape` | `"rect" \| "rounded-rect" \| "diamond"` | tak | Kształt z wbudowanego zestawu. |
| `width`, `height` | number | tak | Rozmiar Node'a w jednostkach Workspace. Większy od 0, wielokrotność `gridSize`. |
| `className` | string | nie | Dodatkowa klasa CSS na każdym Node'ie tego typu. |

- Biblioteka zawsze dodaje modyfikator z id typu, np. `fc-node--decision`.
- Typ nie ma domyślnej nazwy Node'a.
- Własne kształty (path SVG) są poza 0.1.

### 4.2 Node (typ `DiagramNode`)

| Pole | Typ | Wymagane | Opis |
| --- | --- | --- | --- |
| `id` | string | tak | Unikalne w diagramie, wśród Node'ów i Linków razem. |
| `type` | string | tak | Id typu z listy typów. |
| `name` | string | nie | Nazwa wyświetlana. Domyślnie pusta, pusta jest dozwolona. |
| `x`, `y` | number | tak | Lewy górny róg prostokąta otaczającego, w jednostkach Workspace. Ujemne wartości są dozwolone. |
| `data` | unknown | nie | Dane hosta. Biblioteka ich nie interpretuje ani nie kopiuje: zwraca tę samą referencję w stanie, eventach i wynikach. Ustawiane tylko przy tworzeniu i przez `load()`. |

- Rozmiar wynika z typu i nie występuje w danych Node'a.
- Pozycja wczytana z danych może być poza siatką. Node jest wtedy rysowany dokładnie tam. Pierwsze przesunięcie
  przyciąga go do siatki (rozdz. 9).

### 4.3 Port

- Każdy Node ma 8 Portów, po 2 na każdej stronie. Liczba i id Portów są stałe, a ich pozycje zależą od kształtu.
- Id Portów:
  - `top-1`, `top-2` i `bottom-1`, `bottom-2` (od lewej),
  - `left-1`, `left-2` i `right-1`, `right-2` (od góry).
- Strona Portu, a więc i kierunek, w którym wychodzi z niego Link, wynika z przedrostka id (`top` to w górę itd.),
  dla każdego kształtu.
- Pozycja na `rect` i `rounded-rect`: 1/3 i 2/3 długości boku.
- Pozycja na `diamond`: 4 wierzchołki i 4 środki boków (tabela niżej).
- Każdy Port jest jednocześnie wejściem i wyjściem. Liczba Linków na Porcie nie jest ograniczona.
- Obszar trafienia ma promień ok. 8 px ekranu, niezależnie od zoomu.
- Kropka Portu ma stały rozmiar na ekranie, niezależnie od zoomu.
- Porty nie są elementami danych. Link wskazuje Port parą `nodeId` i `portId`.

Porty rombu (`w`, `h`: rozmiar Node'a; punkty liczone od lewego górnego rogu):

| Port | Punkt | Port | Punkt |
| --- | --- | --- | --- |
| `top-1` | `w/4, h/4` | `bottom-1` | `w/2, h` |
| `top-2` | `w/2, 0` | `bottom-2` | `3w/4, 3h/4` |
| `right-1` | `3w/4, h/4` | `left-1` | `0, h/2` |
| `right-2` | `w, h/2` | `left-2` | `w/4, 3h/4` |

### 4.4 Link (typ `DiagramLink`)

| Pole | Typ | Wymagane | Opis |
| --- | --- | --- | --- |
| `id` | string | tak | Unikalne w diagramie. |
| `source` | `{ nodeId, portId }` | tak | Port źródłowy, czyli ten, z którego zaczęto przeciąganie. |
| `target` | `{ nodeId, portId }` | tak | Port docelowy. Na tym końcu jest strzałka. |
| `name` | string | nie | Nazwa wyświetlana. Domyślnie pusta. |
| `data` | unknown | nie | Dane hosta, jak w Node'ie. |

Reguły połączeń obowiązują w UI, w API i w danych wejściowych:

1. Link jest skierowany: `source` → `target`.
2. Port nie może łączyć się sam ze sobą.
3. Dozwolony jest Link między różnymi Portami tego samego Node'a.
4. Drugi Link między tą samą parą Portów jest zabroniony w obu kierunkach: istnienie A→B blokuje kolejny A→B
   oraz B→A.

### 4.5 Viewport

| Pole | Typ | Domyślnie | Opis |
| --- | --- | --- | --- |
| `pan` | `{ x, y }` | `{ x: 0, y: 0 }` | Położenie punktu (0, 0) Workspace w pikselach kontenera. |
| `zoom` | number | `1` | Skala. Mieści się w zakresie `minZoom` do `maxZoom`. |

Przeliczenie: `ekran = pan + punktWorkspace × zoom`.

### 4.6 Diagram (format wejścia i wyjścia)

```ts
interface Diagram {
  version: 1;          // wymagane; wersja schematu danych, do migracji w kolejnych wersjach
  nodes: DiagramNode[];
  links: DiagramLink[];
  viewport?: { pan: { x: number; y: number }; zoom: number }; // brak = wartości domyślne
}
```

`getState()` zwraca ten sam format: kopię gotową do `JSON.stringify`.

### 4.7 Opcje instancji

| Opcja | Domyślnie | Opis |
| --- | --- | --- |
| `container` | wymagane | Element HTML, w którym biblioteka rysuje Workspace. Rozmiar kontenera ustala host. Przy `createChart` musi być podłączony do dokumentu (pomiar tekstu przez `getBBox()`). Może być wtedy ukryty (`display: none`): nazwy są mierzone po jego pokazaniu. |
| `nodeTypes` | wymagane | Lista typów Node'ów (4.1). |
| `diagram` | pusty diagram | Dane początkowe (4.6). |
| `gridSize` | `20` | Krok siatki przyciągania w jednostkach Workspace. |
| `minZoom` / `maxZoom` | `0.25` / `4` | Zakres zoomu. |
| `zoomStep` | `1.1` | Mnożnik zoomu na jeden „ząbek” kółka. |
| `readOnly` | `false` | Tryb tylko do odczytu (8.10). |
| `vetoTimeout` | `10000` ms | Czas na odpowiedź callbacku veto. Po nim zmiana jest odrzucana. |
| `before*` | brak | Callbacki veto (rozdz. 10). |

- W trakcie działania można zmieniać tylko `readOnly` (`setReadOnly`).
- `gridSize`, limity zoomu i typy są stałe dla instancji.

### 4.8 Walidacja danych wejściowych

Walidacja dotyczy `diagram` przy tworzeniu instancji, `load()` i `nodeTypes`. Przy błędzie biblioteka rzuca jeden
błąd z listą **wszystkich** problemów i nic nie wczytuje.

Błędy:

- typy:
  - zdublowane id,
  - id z białym znakiem albo równe nazwie stanu Node'a (`selected`, `dragging`, `blocked`, `overlap`, `pending`,
    `editing`),
  - `width` / `height` nie są dodatnią wielokrotnością `gridSize`;
- id:
  - puste,
  - zdublowane wśród Node'ów i Linków;
- Node:
  - `type` spoza listy typów,
  - `x` / `y` nie jest liczbą skończoną;
- Link:
  - nieistniejący Node,
  - Port połączony sam ze sobą,
  - duplikat (w dowolnym kierunku);
- viewport:
  - nieskończone liczby,
  - zoom poza zakresem: obcinany do zakresu.

Nie są błędem:

- **Pozycja poza siatką.** Node jest wczytywany bez zmian.
- **Node'y nachodzące na siebie lub bliżej niż 1 oczko.** Są wczytywane bez zmian i dostają klasę `--overlap`,
  dopóki kolizja trwa. Zasady przeciągania takiego Node'a opisuje rozdz. 9.

---

## 5. Workspace

- Workspace jest nieskończony. Pan nie ma granic.
- Workspace wypełnia kontener i dopasowuje się do zmiany jego rozmiaru (ResizeObserver).
- Na jednej stronie może działać wiele niezależnych instancji.
- Kontener może dostać fokus (`tabindex`). Klik w Workspace daje mu fokus.
- Prawy przycisk myszy nie ma akcji, a biblioteka nie blokuje menu kontekstowego przeglądarki.

## 6. Siatka

- Siatka to kropki na przecięciach, co `gridSize`. Przesuwa się i skaluje razem z pan i zoom, więc zawsze pokrywa
  się z siatką przyciągania.
- Kolor i rozmiar kropek ustawia CSS.
- Gdy odstęp kropek na ekranie spada poniżej ok. 5 px, biblioteka rysuje co n-tą kropkę albo ukrywa siatkę
  (czytelność i wydajność).
- Przyciąganie wybiera najbliższy punkt siatki; pozycja dokładnie w połowie oczka trafia na większą współrzędną.
- Do siatki przyciągany jest lewy górny róg Node'a. Rozmiary typów są wielokrotnością oczka, więc wszystkie boki
  leżą na liniach siatki.

## 7. Wygląd elementów

### 7.1 Node

- Kształt pochodzi z typu.
- Nazwa jest wyśrodkowana i mieści się w jednej linii. Za długą nazwę biblioteka ucina znakiem „…”, a pełną
  pokazuje w tooltipie (`<title>`).
- Szerokość dostępna dla nazwy to szerokość kształtu na wysokości tekstu (w rombie mniejsza niż `width`) minus
  margines z CSS.
- Porty są widoczne:
  - na Node'ie pod kursorem,
  - na wszystkich Node'ach w trakcie tworzenia lub przepinania Linka.

  Kursor na Linku leżącym nad Node'em nie pokazuje jego Portów.

  W trybie read-only Porty są ukryte. Domyślną widoczność można zmienić w CSS.

### 7.2 Link

- Kształt to krzywa Béziera 3. stopnia od Portu źródłowego do docelowego.
- Każdy koniec wychodzi prostopadle do strony z id swojego Portu (4.3), dla każdego kształtu.
- Każdy punkt kontrolny leży od swojego końca o `max(1 oczko, d / 2)`, gdzie `d` to odległość euklidesowa końców.
  Ta sama reguła obowiązuje dla wszystkich Linków.
- Koniec bez Portu (kursor w podglądzie) działa jak Port po stronie przeciwnej do Portu na drugim końcu (dla
  `right` jest to `left`).
- Link między Portami tego samego Node'a liczy się tymi samymi regułami. Dla tej samej i sąsiednich stron tworzy
  pętlę, a dla stron przeciwnych przechodzi przez Node.
- Link nie omija Node'ów: brak routingu.
- Link późniejszy w danych leży nad wcześniejszym, także nad jego nazwą.
- Strzałka jest na końcu docelowym i podąża za styczną krzywej. Można ją ukryć w CSS.
- Nazwa jest na środku krzywej (t = 0,5), na tle zasłaniającym linię. Mieści się w jednej linii, ma maksymalną
  szerokość z CSS i ucięcie „…” z tooltipem.
- Maksymalna szerokość dotyczy tekstu; tło jest od niego większe o margines z CSS.
- Obszar trafienia to niewidoczna linia szerokości ok. 10 px ekranu.

### 7.3 Kolejność warstw (od dołu)

1. Tło i siatka.
2. Node'y.
3. Linki (krzywe, strzałki, nazwy).
4. Porty.
5. Uchwyty końców zaznaczonego Linka.
6. Przeciągany Node, podgląd tworzonego lub przepinanego Linka, edytor nazwy.

Linki leżą nad Node'ami. Tam, gdzie Link przechodzi przez Node, klik trafia w Link.

---

## 8. Interakcje

### 8.1 Mapa gestów

Klik to wciśnięcie i puszczenie bez ruchu większego niż 3 px. Ruch powyżej tego progu to przeciąganie.

| Gest | Cel | Akcja |
| --- | --- | --- |
| LPM: przeciąganie | Node (poza Portem) | Przesuwanie Node'a (8.2) |
| LPM: przeciąganie | Port | Tworzenie Linka (8.3) |
| LPM: przeciąganie | Uchwyt końca zaznaczonego Linka | Przepinanie Linka (8.4) |
| LPM: przeciąganie | Środek Linka lub jego nazwa | Brak akcji |
| LPM: przeciąganie | Puste tło Workspace | Pan (8.9) |
| LPM: klik | Node | Zaznaczenie Node'a, event kliknięcia Node'a |
| LPM: klik | Link lub jego nazwa | Zaznaczenie Linka (pokazuje uchwyty), event kliknięcia Linka |
| LPM: klik | Port | Brak akcji (bez zaznaczenia i eventu) |
| LPM: klik | Puste tło | Odznaczenie, event kliknięcia tła |
| LPM: dwuklik | Node | Edycja nazwy Node'a (8.7) |
| LPM: dwuklik | Link lub jego nazwa | Edycja nazwy Linka (8.7) |
| Środkowy przycisk: przeciąganie | Dowolne miejsce | Pan |
| Kółko myszy | Dowolne miejsce | Zoom do kursora (8.9) |
| Ctrl + kółko (pinch na trackpadzie) | Dowolne miejsce | Zoom do kursora |
| Dotyk: 1 palec | Dowolne miejsce | Pan (tap nie ma akcji) |
| Dotyk: 2 palce (pinch) | Dowolne miejsce | Zoom |
| Delete (+ Backspace) | Fokus w kontenerze | Usunięcie zaznaczonego elementu (8.6) |
| Escape | W trakcie gestu lub edycji | Anulowanie (8.11) |

### 8.2 Przesuwanie Node'a

1. LPM na Node'ie i ruch powyżej progu rozpoczyna przeciąganie. Node dostaje klasę `--dragging` i trafia do
   najwyższej warstwy.
2. Pozycja docelowa to pozycja startowa plus przesunięcie kursora, z lewym górnym rogiem przyciągniętym do
   najbliższego punktu siatki. Node skacze po oczkach w trakcie ruchu.
3. Jeśli pozycja docelowa koliduje (rozdz. 9), Node stoi w ostatniej wolnej pozycji i ma klasę `--blocked`.
   Gdy pozycja pod kursorem znów jest wolna, Node przeskakuje tam, także na drugą stronę przeszkody.
4. Podpięte Linki przeliczają się na bieżąco.
5. Każda zmiana wyświetlanej pozycji wysyła event `node:drag`. Gdy Node stoi zablokowany, eventów nie ma.
6. Puszczenie przycisku:
   - pozycja równa startowej: koniec, bez eventu;
   - inna pozycja: Node dostaje stan `--pending` i biblioteka wywołuje veto `beforeNodeMove`.
     - Zgoda: event `node:drop` (`source: "user"`).
     - Odmowa albo timeout: Node wraca na pozycję startową, bez eventu.
7. Przeciąganie nie zmienia zaznaczenia.
8. Escape w trakcie przeciągania: Node wraca na pozycję startową, bez eventu.
9. W trybie read-only przesuwanie jest wyłączone.

Uwaga: zakończenie przeciągania bez zmiany nie ma eventu. Escape, odmowa veto i upuszczenie w miejscu startu nie
wysyłają niczego. Host nie może traktować pozycji z `node:drag` jako stanu. Stanem jest tylko `node:drop` albo
`getState()`.

### 8.3 Tworzenie Linka

1. LPM na Porcie rozpoczyna tworzenie. Port źródłowy dostaje klasę `--active`, a Porty wszystkich Node'ów stają
   się widoczne.
2. Za kursorem biegnie podgląd: krzywa Béziera liczona jak docelowy Link, od Portu źródłowego do kursora.
3. Port w promieniu ok. 10 px ekranu od kursora jest kandydatem. Biblioteka sprawdza najpierw reguły połączeń
   (4.4). Gdy są spełnione, wywołuje veto `beforeLinkAdd`, raz na kandydata w jednym geście, z zapamiętanym
   wynikiem.
   - W trakcie oczekiwania Port ma klasę `--pending`.
   - Zgoda: klasa `--allowed`, koniec podglądu przyciąga się do Portu.
   - Odmowa albo złamana reguła: klasa `--denied`, brak przyciągania.
4. Puszczenie przycisku:
   - na dozwolonym Porcie: Link powstaje, event `link:add`, od razu otwiera się edytor nazwy Linka (8.7);
   - na Porcie z veto w toku: biblioteka czeka na wynik (stan `--pending`), potem tworzy Link albo nic nie robi;
   - w innym miejscu (tło, Node, Link, Port zabroniony): Link nie powstaje, bez eventu.
5. Escape anuluje tworzenie.
6. W trybie read-only tworzenie jest wyłączone.

### 8.4 Przepinanie Linka

1. Klik na Link zaznacza go. Na obu jego końcach pojawiają się uchwyty, ponad Portami.
2. LPM na uchwycie i ruch rozpoczyna przepinanie tego końca. Drugi koniec stoi w miejscu. Podgląd i kandydaci
   działają jak w 8.3, ale z veto `beforeLinkReconnect`. Przy sprawdzaniu duplikatów biblioteka pomija przepinany
   Link.
3. Puszczenie przycisku:
   - na dozwolonym Porcie innym niż obecny: event `link:reconnect` z poprzednim i nowym Portem;
   - poza Portem, na zabronionym Porcie albo na obecnym Porcie: Link wraca, bez eventu.
4. Przepięty koniec może trafić na inny Node albo na inny Port tego samego Node'a.
5. Escape anuluje przepinanie.
6. Bez zaznaczenia przeciąganie z Portu zawsze tworzy nowy Link, nawet gdy Port ma już Linki.

### 8.5 Zaznaczanie

- Zaznaczony może być jeden element: Node albo Link.
- Klik na element zaznacza go, a klik na puste tło odznacza.
- Zaznaczony element ma klasę `--selected`. Każda zmiana wysyła event `selection:change`.
- Usunięcie zaznaczonego elementu czyści zaznaczenie i wysyła `selection:change` po eventach usunięcia. Payload
  niesie zaznaczenie z chwili wysłania.
- API: `getSelection()` zwraca `{ kind: "node" | "link", id }` albo `null` (jak `selection:change`),
  `select(id | null)`. `select` z nieznanym id nic nie zmienia.
- Zaznaczanie działa też w trybie read-only.
- Brak zaznaczania wielu elementów i prostokąta zaznaczenia.

### 8.6 Usuwanie

- Klawisz Delete (i Backspace) usuwa zaznaczony element tylko wtedy, gdy fokus jest w kontenerze biblioteki.
  Delete w polach hosta i w innych instancjach nic nie usuwa.
- W edytorze nazwy Delete i Backspace edytują tekst.
- Usunięcie przechodzi przez veto `beforeNodeRemove` lub `beforeLinkRemove`.
- Usunięcie Node'a usuwa jego Linki kaskadowo:
  - veto jest jedno, `beforeNodeRemove`, z listą Linków do usunięcia;
  - eventy: najpierw `link:remove` dla każdego Linka, potem `node:remove`.
- Usuwanie jest też dostępne przez API.
- W trybie read-only Delete jest nieaktywny.

### 8.7 Edycja nazw inline

- Edytor (pole tekstowe w jednej linii) otwiera się:
  - po dwukliku na Node'ie: nazwa Node'a;
  - po dwukliku na Linku lub jego nazwie: nazwa Linka;
  - automatycznie po utworzeniu Linka myszą: nazwa nowego Linka.
- Edytor otwiera się z obecną nazwą zaznaczoną.
- Enter albo klik poza edytorem zatwierdza:
  - nazwa bez zmian: koniec;
  - inna nazwa: veto `beforeNodeRename` / `beforeLinkRename`, przy zgodzie event `node:rename` / `link:rename`,
    przy odmowie powrót do starej nazwy.
- Escape anuluje edycję. Nowy Link zostaje bez nazwy, istniejący zachowuje poprzednią.
- Pusta nazwa jest dozwolona.
- W trybie read-only edycja jest wyłączona.

### 8.8 Dodawanie Node'a

- W UI biblioteki nie ma palety ani gestu dodawania. Host dodaje Node przez `createNode`.
- Do drag & drop z palety hosta biblioteka daje `screenToWorkspace(clientX, clientY)` oraz
  `workspaceToScreen(x, y)`. Współrzędne ekranu to `clientX` / `clientY` zdarzeń DOM; obie metody zwracają
  `Point`.
- Gdy pozycja jest zajęta, Node trafia na najbliższą wolną pozycję (rozdz. 9).

### 8.9 Pan i zoom

- **Pan:**
  - LPM na pustym tle, środkowy przycisk w dowolnym miejscu albo jeden palec na ekranie dotykowym;
  - w trakcie event `viewport:pan`, raz na klatkę, na końcu gestu `viewport:panend`.
- **Zoom:**
  - kółko myszy, Ctrl + kółko (pinch trackpada), pinch na ekranie dotykowym;
  - punkt pod kursorem (lub środek palców) zostaje w miejscu;
  - krok to `zoomStep` na ząbek kółka, a dla płynnych delt trackpada proporcjonalnie;
  - wynik mieści się w zakresie `minZoom` do `maxZoom`;
  - w trakcie event `viewport:zoom`, na końcu `viewport:zoomend` (po ok. 200 ms bez ruchu kółka albo po końcu
    pinch).
- Konsekwencja opisu: zwykłe przewijanie dwoma palcami na trackpadzie to event kółka, więc zoomuje zamiast
  przesuwać.
- Pan i zoom nie przechodzą przez veto. Działają w trybie read-only i w czasie oczekiwania na veto.
- API:
  - `setViewport({ pan?, zoom? })`;
  - `fitView()`: dopasowuje widok do zawartości z marginesem 1 oczka, z zoomem w zakresie limitów.

  Zmiany z API wysyłają tylko eventy końcowe (`viewport:panend` / `viewport:zoomend`, `source: "api"`).

### 8.10 Tryb read-only

- Ustawiany opcją `readOnly` albo przełączany w trakcie metodą `setReadOnly(boolean)`.
- Działają:
  - pan i zoom,
  - eventy kliknięć,
  - zaznaczanie i `selection:change`.
- Nie działają:
  - przesuwanie Node'ów,
  - tworzenie i przepinanie Linków,
  - edycja nazw,
  - Delete.

  Porty są ukryte.
- Metody API zmieniające dane działają normalnie.
- Przełączenie w read-only w trakcie gestu edycji anuluje ten gest.
- Kontener ma klasę `--readonly`.

### 8.11 Klawiatura

- Escape:
  - anuluje przeciąganie Node'a (powrót, bez eventu),
  - anuluje tworzenie i przepinanie Linka,
  - anuluje edycję nazwy.
- Delete (i Backspace) z fokusem w kontenerze usuwa zaznaczony element.
- Enter w edytorze zatwierdza nazwę.
- Inna obsługa klawiatury (nawigacja Tab, skróty, ARIA) jest poza 0.1.

### 8.12 Dotyk

- Dotyk służy tylko do nawigacji: jeden palec przesuwa widok w dowolnym miejscu, także nad Node'em i Linkiem,
  pinch zoomuje. Tap nie ma akcji.
- Edycja dotykiem jest poza 0.1. Obsługa wejścia opiera się na Pointer Events, żeby dało się ją dodać
  później.

---

## 9. Kolizje i przyciąganie

- **Definicja kolizji.** Node'y A i B kolidują, gdy ich prostokąty otaczające, powiększone o odstęp 1 oczka, na
  siebie nachodzą. Brak kolizji oznacza, że w osi X albo w osi Y odstęp między prostokątami wynosi co najmniej
  `gridSize`.
- Kolizje liczą się po prostokącie otaczającym, także dla rombu.
- Przeciągany Node nie koliduje sam ze sobą.
- **Przeciąganie** (8.2): blokuje je kolizja pozycji docelowej po przyciągnięciu do siatki.
- **Node kolidujący od wczytania danych:** dopóki pozycja pod kursorem koliduje, Node stoi w miejscu startowym. Gdy
  trafi na wolne miejsce, obowiązują zwykłe zasady.
- **API (`createNode`, `moveNode`):**
  - pozycja jest przyciągana do siatki;
  - jeśli koliduje, Node trafia na najbliższą wolną pozycję na siatce, czyli punkt o najmniejszej odległości
    euklidesowej od żądanego (pozycji przed przyciągnięciem); przy remisie wygrywa mniejsze `y`, potem mniejsze `x`;
  - wynik i event zawierają faktyczną pozycję.
- Workspace jest nieskończony, więc wolna pozycja zawsze istnieje.
- Linki nie biorą udziału w kolizjach.

## 10. Veto (callbacki `before*`)

- Każdą zmianę danych, z UI i z API, poprzedza veto hosta, jeśli host je podał:

  | Callback | Zmiana |
  | --- | --- |
  | `beforeNodeAdd` | dodanie Node'a |
  | `beforeNodeRemove` | usunięcie Node'a |
  | `beforeNodeMove` | przesunięcie Node'a |
  | `beforeNodeRename` | zmiana nazwy Node'a |
  | `beforeLinkAdd` | dodanie Linka |
  | `beforeLinkRemove` | usunięcie Linka |
  | `beforeLinkReconnect` | przepięcie Linka |
  | `beforeLinkRename` | zmiana nazwy Linka |

- Veto nie obejmuje: pan, zoom, `load()`, zaznaczenia, kliknięć, eventów `node:drag`.
- Wywołanie API, które niczego nie zmienia (`moveNode`, po którym Node zostaje na miejscu, `renameNode` i
  `renameLink` z obecną nazwą, `reconnectLink` na obecne Porty), nie wywołuje veto ani eventu i kończy się sukcesem z
  elementem.
- Callback dostaje proponowany stan elementu po zmianie (np. Node z faktyczną pozycją po wyznaczeniu wolnego
  miejsca), poprzednie wartości i `source`. Zwraca `Promise<boolean>`. Wartość `boolean` bez Promise też jest
  akceptowana.
- Odmową jest każdy z tych wyników: `false`, wyjątek, odrzucony Promise, brak odpowiedzi w czasie `vetoTimeout`.
- Czas `vetoTimeout` liczy się od wywołania callbacku, nie od wejścia do kolejki. Odpowiedź po czasie jest
  ignorowana, także odrzucony Promise.
- **W czasie oczekiwania:**
  - element ma klasę `--pending`, a kontener klasę `--busy`;
  - przy usuwaniu Node'a klasę `--pending` dostają też Linki, które znikną razem z nim;
  - przy `createNode` i `createLink` elementu nie widać do zgody, jest tylko `--busy` na kontenerze;
  - początek oczekiwania anuluje trwający gest edycji (jak Escape), także gdy zmiana dotyczy innego elementu;
  - gesty edycji są ignorowane: przeciąganie, tworzenie i przepinanie Linków, Delete, edycja nazw;
  - pan, zoom, kliknięcia i zaznaczanie działają;
  - wywołania API czekają w kolejce i wykonują się po kolei.
- Veto kandydata przy tworzeniu i przepinaniu Linka (8.3, 8.4) jest częścią swojego gestu: nie anuluje go.
- Callback nie może czekać na metodę zmieniającą dane tej samej instancji: kolejka wykona ją dopiero po tej
  zmianie, więc veto skończy się upływem `vetoTimeout`.
- **Odmowa przy API:** metoda zwraca odrzucony Promise z błędem `VetoError` (pola `action`: nazwa akcji, `id`:
  id elementu).
- **Odmowa w UI:** zmiana się cofa, bez eventu.
- Przy wyjątku i odrzuconym Promise oryginalny błąd jest w `VetoError.cause`. Przy zmianie z UI trafia do
  `reportError`.
- Kaskada przy usuwaniu Node'a: jedno veto `beforeNodeRemove` z listą Linków. Linki nie dostają osobnego
  `beforeLinkRemove`.

## 11. API

Instancję tworzy fabryka `createChart(options)`. Metody zmieniające dane są asynchroniczne
(veto, kolejka).

| Metoda | Wynik | Opis |
| --- | --- | --- |
| `createNode({ type, x, y, name?, id?, data? })` | `Promise<DiagramNode>` | Snap i najbliższa wolna pozycja. Bez `id` biblioteka generuje UUID. |
| `removeNode(id)` | `Promise<void>` | Usuwa kaskadowo Linki. |
| `moveNode(id, { x, y })` | `Promise<DiagramNode>` | Snap i najbliższa wolna pozycja. |
| `renameNode(id, name)` | `Promise<DiagramNode>` | |
| `createLink({ source, target, name?, id?, data? })` | `Promise<DiagramLink>` | Reguły połączeń z 4.4. |
| `removeLink(id)` | `Promise<void>` | |
| `reconnectLink(id, { source?, target? })` | `Promise<DiagramLink>` | |
| `renameLink(id, name)` | `Promise<DiagramLink>` | |
| `load(diagram)` | `Promise<void>` | Podmienia cały stan. Bez veto, czeka w kolejce, przy błędzie walidacji odrzuca z listą problemów. Wysyła jeden event `diagram:load`. Anuluje trwający gest. |
| `getState()` | `Diagram` | Kopia stanu (Node'y, Linki, viewport) w formacie 4.6. |
| `setViewport({ pan?, zoom? })` | `void` | Zoom obcięty do limitów. |
| `fitView()` | `void` | |
| `screenToWorkspace(clientX, clientY)` / `workspaceToScreen(x, y)` | `Point` | Ekran: `clientX` / `clientY` zdarzeń DOM (8.8). |
| `getSelection()` / `select(id \| null)` | `{ kind: "node" \| "link", id } \| null` / `void` | |
| `setReadOnly(value)` | `void` | |
| `on(event, listener)` | `() => void` | Zwraca funkcję wyrejestrowania. |
| `destroy()` | `void` | Usuwa DOM i listenery. Kolejne wywołania `destroy()` nic nie robią. |

- Błędne argumenty kończą się odrzuconym Promise z opisem błędu. Przykłady: nieistniejące id, nieznany typ,
  złamana reguła połączeń.
- Zmiana wykonuje się zawsze asynchronicznie, także przy pustej kolejce: `getState()` zaraz po wywołaniu bez `await`
  zwraca stan sprzed zmiany. Odrzucona zmiana nie zatrzymuje następnych.
- Wywołanie, które niczego nie zmienia, zwraca element bez veto i bez eventu (rozdz. 10).
- `load()` zostawia zaznaczenie, gdy nowy diagram ma element o tym samym id i rodzaju. Inaczej je czyści i po
  `diagram:load` wysyła `selection:change`.
- Id generuje `crypto.randomUUID()`. Ta funkcja działa tylko w bezpiecznym kontekście (HTTPS, localhost), więc
  potrzebny jest zapasowy generator.
- Wywołanie API, które usuwa lub przesuwa element objęty trwającym gestem użytkownika, anuluje ten gest.
- Walidacja danych nie jest osobną funkcją publiczną: wykonują ją `createChart` i `load()`.
- Po `destroy()`: oczekujące w kolejce i kolejne wywołania metod zmieniających dane kończą się odrzuconym Promise z
  błędem, a pozostałe metody (poza `destroy()`) rzucają błąd. Zmiana czekająca na veto też jest odrzucana tym błędem
  (nie `VetoError`), od razu, bez czekania na callback.

## 12. Eventy

Każdy payload zawiera `source: "user" | "api"`. Zmiany zawierają kopię elementu po zmianie i poprzednie wartości;
zmiana kopii przez hosta nie wpływa na stan. Pole `data` nie jest kopiowane (4.2). Eventy kliknięć zawierają
oryginalny event DOM. Eventy zmian wychodzą dopiero po zgodzie veto.

Wyjątek rzucony przez listener trafia do `reportError`. Pozostałe listenery i eventy idą dalej, a wywołanie API
kończy się sukcesem.

| Event | Kiedy | Źródła |
| --- | --- | --- |
| `node:add` | Dodano Node. | api |
| `node:remove` | Usunięto Node (po `link:remove` jego Linków). | user, api |
| `node:drag` | Zmiana wyświetlanej pozycji w trakcie przeciągania (co oczko). | user |
| `node:drop` | Zatwierdzone przesunięcie: upuszczenie po veto albo `moveNode`. Zawiera pozycję poprzednią i nową. | user, api |
| `node:rename` | Zmiana nazwy Node'a. | user, api |
| `node:click` | Klik na Node. | user |
| `link:add` | Dodano Link. | user, api |
| `link:remove` | Usunięto Link (także kaskadowo). | user, api |
| `link:reconnect` | Przepięto Link. Zawiera poprzednie i nowe `source` / `target`. | user, api |
| `link:rename` | Zmiana nazwy Linka. | user, api |
| `link:click` | Klik na Link. | user |
| `workspace:click` | Klik na puste tło. | user |
| `selection:change` | Zmiana zaznaczenia: `{ kind: "node" \| "link", id }` albo `null`. | user, api |
| `viewport:pan` | W trakcie pan, raz na klatkę. | user |
| `viewport:panend` | Koniec gestu pan albo `setViewport` / `fitView`. | user, api |
| `viewport:zoom` | W trakcie zoomu. | user |
| `viewport:zoomend` | Koniec zoomu (ok. 200 ms bez kółka, koniec pinch) albo `setViewport` / `fitView`. | user, api |
| `diagram:load` | Wczytano diagram przez `load()`. | api |

Nie ma eventów anulowania przeciągania ani odmowy veto.

## 13. Stylowanie

- Paczka udostępnia plik CSS z domyślnym stylem do zaimportowania.
- Każdy element ma klasy BEM z prefiksem `fc-` (np. `fc-node`, `fc-node--selected`). Kolory, grubości i rozmiary
  są w zmiennych CSS (custom properties) `--fc-…`.
- Domyślny CSS ma tylko motyw jasny. Inne motywy (np. ciemny) host robi, nadpisując zmienne CSS.
- Elementy z klasą:
  - kontener (własny element biblioteki `fc-chart` wewnątrz elementu z opcji `container`), `svg`, warstwa siatki;
  - Node: kształt, nazwa;
  - Port i grupa Portów Node'a (`fc-ports`);
  - Link: ścieżka, obszar trafienia, strzałka, tło nazwy, nazwa;
  - uchwyty końców Linka, podgląd Linka, edytor nazwy.
- Modyfikatory stanu:

  | Element | Modyfikatory |
  | --- | --- |
  | Node | `--<typeId>`, `className` typu, `--selected`, `--dragging`, `--blocked`, `--overlap`, `--pending`, `--editing` |
  | Port | `--active` (źródło), `--allowed`, `--denied`, `--pending` |
  | Link | `--selected`, `--pending`, `--editing`, `--reconnecting` |
  | Kontener | `--readonly`, `--panning`, `--linking`, `--dragging`, `--busy` |

- Kursory (`grab`, `grabbing`, `crosshair` na Porcie, `not-allowed` przy odmowie) ustawia domyślny CSS.
- Pomiar tekstu uwzględnia klasy typu, ale nie modyfikatory stanu, więc modyfikatory stanu nie mogą zmieniać fontu
  nazwy.
- Zmiana CSS w trakcie działania (np. motyw z innym fontem) nie wywołuje ponownego pomiaru tekstu.

## 14. Wrapper React

- Osobna paczka npm `flow-charter-react` w tym samym repozytorium (npm workspaces). React 18 i 19 jako `peerDependency`.
- Komponent jest niekontrolowany:
  - dane początkowe idą w propsie (`defaultDiagram`);
  - opcje (typy, `gridSize`, limity zoomu, `readOnly`, `vetoTimeout`, callbacki veto) idą w propsach;
  - eventy idą jako propsy `onX` (`onNodeAdd`, `onLinkReconnect` itd.);
  - `ref` daje pełne API instancji.
- Zachowanie po zamontowaniu:
  - zmiana `defaultDiagram` jest ignorowana, do podmiany służy `ref.load()`;
  - zmiana `readOnly` wywołuje `setReadOnly`;
  - nowe callbacki działają bez tworzenia instancji od nowa;
  - zmiana typów, `gridSize` lub limitów zoomu jest ignorowana, z ostrzeżeniem w trybie deweloperskim.

## 15. Wymagania niefunkcjonalne

| Obszar | Wymaganie |
| --- | --- |
| Język | TypeScript. Typy publiczne w paczce (`.d.ts`). |
| Rendering | SVG. Interakcje przez eventy DOM (Pointer Events). |
| Przeglądarki | 2 ostatnie wersje Chrome, Edge, Firefox i Safari na desktopie. Safari iOS i Chrome Android tylko dla nawigacji dotykiem. |
| Wydajność | Pan, zoom i przeciąganie płynnie (ok. 60 fps) przy ok. 200 Node'ach i ok. 200 Linkach. |
| Zależności runtime | Preferowane gotowe biblioteki zamiast własnego kodu, gdy to możliwe. Tylko licencja MIT. Każda nowa zależność wymaga zgody właściciela projektu przed dodaniem. |
| Paczki | `flow-charter` (rdzeń) i `flow-charter-react`, monorepo npm workspaces. ESM + CJS + `.d.ts`. Plik CSS jako osobny eksport (`flow-charter/style.css`). |
| Licencja | MIT. |
| Dokumentacja | README z opisem API i przykładami, referencja API generowana z TSDoc (TypeDoc) oraz publiczna strona demo pokazująca wszystkie funkcje 0.1. |
| Instancje | Wiele niezależnych instancji na stronie, bez stanu globalnego. |

## 16. Poza zakresem 0.1

- Undo / redo.
- Dostępność: nawigacja klawiaturą, ARIA, czytniki ekranu.
- Wrapper Vue.
- Eksport do obrazu (SVG, PNG).
- Zmiana pola `data` po utworzeniu elementu (poza `load()`).
- Zaznaczanie wielu elementów, prostokąt zaznaczenia, przesuwanie grupy.
- Wbudowana paleta typów.
- Edycja dotykiem.
- Własne kształty Node'ów (path SVG). Liczba i pozycje Portów definiowane przez hosta.
- Zmiana w trakcie działania: `gridSize`, limitów zoomu, typów.
- Veto dla pan, zoom i `load()`.
- Zmiana rozmiaru Node'a przez użytkownika.
- Auto-layout.
- Routing Linków omijający Node'y, linie ortogonalne, punkty załamania.
- Grupy i kontenery.
- Minimapa.
- Kopiuj / wklej.
- Menu kontekstowe.
- Tłumaczenia (biblioteka nie wyświetla własnych tekstów).
- Typy Linków (osobny wygląd per Link albo typ Linka). Wygląd Linków ustawia tylko CSS.
- Motyw ciemny w domyślnym CSS.

## 17. Kwestie otwarte

Brak. Nazwa paczki (`flow-charter`) i prefiks CSS (`fc-`) ustalono 2026-12-17.
