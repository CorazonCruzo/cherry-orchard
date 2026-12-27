# С веранды в сад

[Открыть утренний ракурс](https://corazoncruzo.github.io/cherry-orchard/?zone=overview&mood=morning&view=left) · [Посмотреть 8 секунд движения](previews/garden-wind.mp4) · [Прилечь в траве](https://corazoncruzo.github.io/cherry-orchard/?zone=grass&mood=golden)

![Раннее утро, взгляд влево](previews/garden-morning.jpg)

[Архивный вид до обеих переделок](previews/garden-before.jpg) · [Новый вид в полдень](previews/garden-noon.jpg)

| Свет и погода | Откуда смотрим |
| --- | --- |
| [Золотой час](previews/garden-golden.jpg) | [С дорожки на дом](previews/garden-orchard.jpg) |
| [Перед грозой](previews/garden-storm.jpg) | [Со скамьи](previews/garden-bench.jpg) |
| [Синие сумерки](previews/garden-dusk.jpg) | [Из детской](previews/garden-nursery-window.jpg) |
| [Просвет над пледом](previews/garden-grass.jpg) | [Вдоль дальних рядов](previews/garden-bloom.jpg) |
| [У перил](previews/garden-rail.jpg) | [Из кабинета](previews/garden-study-window.jpg) |
| [Цветки и кора вблизи](previews/garden-detail.jpg) | [Утро с дорожки](previews/garden-orchard-morning.jpg) |

## Вишня в мае

![Веер стволов перед домом](previews/garden-orchard-morning.jpg)

Образ сада задан двумя фотографиями. От одиночной вишни взяты три ствола у земли, плотный купол и свисающие по краям белые кисти. От сада за перилами — чередование веера с низкой V-развилкой, молодые листья на концах ветвей и постепенное ослабление контраста за первым рядом. Фотографии для сравнения хранились отдельно от проекта. Ближние деревья строятся в браузере. С веранды, со скамьи и сквозь окна видны одни и те же ветви.

### Деревья у дома

[Посадки](../src/world/orchard.js) и [форма ветвей](../src/world/cherry-form.js) заданы раздельно. Диаметр стволов у основания около 11–17 см. Высота в таблице измерена до верхнего узла цветения от поверхности земли. Край лепестка может оказаться ещё на несколько сантиметров выше.

| Расположение | Стволы | Высота, м | Зонтики | Цветки | Листья |
| --- | --- | ---: | ---: | ---: | ---: |
| Над пледом | Низкая развилка | 4,16 | 10 286 | 61 760 | 9 501 |
| У скамьи | Три от земли | 3,98 | 13 335 | 79 999 | 12 307 |
| За дорожкой | Низкая развилка | 4,45 | 10 879 | 65 326 | 9 924 |
| У детской | Два от земли | 3,99 | 10 626 | 63 802 | 9 781 |
| **Всего** | | | **45 126** | **270 887** | **41 513** |

В [геометрии кроны](../src/world/cherry-crown.js) каждый из пяти ярусов ветвей начинается на ближайшем стволе. Тонкие побеги отклоняются от оси по спирали, под весом цветов кончики уходят вниз. Вдоль изгиба дорожки и над скамьёй нижние ветви приподнимаются. Самые низкие точки крепления зонтиков в спокойной позе находятся примерно в 2,16 м от земли над дорожкой и 2,04 м в радиусе 93 см от камеры скамьи.

### Цветение вблизи

![Кисти у пледа](previews/garden-detail.jpg)

Из одного узла выходят 4–8 цветоножек. Крайние короче и сильнее расходятся в стороны, центральные тянутся вперёд. У каждого венчика свой наклон, размер и разворот. Перегибы пяти лепестков образуют десять треугольников, ещё два дают цветоножку и чашечку. Мелкие жилки, выемки по краям и золотые тычинки передаёт макроснимок. Снизу видны зелёные чашелистики. Листья длиной 31–52 мм сложены вдоль жилки. На самом конце побега растёт розетка из 4–6 листочков, отдельные листочки попадаются между букетами.

На цветки приходится примерно **92,4%** площади, на молодую зелень **7,6%**. Для оценки сложены квадраты размеров венчиков и половины квадратов длин листьев с поправкой на среднюю непрозрачность их текстур (0,639 и 0,611 соответственно). Угол к камере и взаимные перекрытия меняют видимую долю в каждом кадре.

[Материалы](../src/world/cherry-materials.js) используют освещённость узла и направление к просвету. При сборке кроны на сетке с шагом 18 см рассчитывается, сколько света доходит с шести сторон. В кадре добавляются тень от сада, тёплый проходящий свет на лепестках и прохладное отражение неба в глубине. На стволы наложена каштановая кора с поперечными чечевичками, слабым рельефом и мягким отблеском.

### Расстояние, ветер и смена цветения

Для цветков каждая крона разделена на восемь частей. Камера выбирает детализацию по расстоянию до каждой части с учётом приближения объектива. Сначала сглаживаются сгибы лепестков, остаётся чашевидный венчик с цветоножкой из пяти треугольников. Дальше он плавно уплощается до двух треугольников. Положение и направление отдельного цветка сохраняются. Для листа используются шесть или два треугольника. Для зеркала детализация вычисляется отдельно. Карты теней всегда получают полную форму.

Для направлений экземпляров и длин используются нормализованные 16-битные числа, для рассеянного света — 8-битные. Координаты узлов хранятся с исходной точностью. На экземпляр приходится 36 байт атрибутов вместо 64. Поэтому при росте числа цветков со 126 705 до 270 887 буферы атрибутов цветков и листьев в сумме по-прежнему занимают около 10,7 МиБ. Это только данные экземпляров без текстур, ветвей и прочей геометрии.

В [дальних рядах](../src/world/cherry-rows.js) 189 деревьев трёх силуэтов. Для каждой вырезки в `plantRows` задана своя точка, в которой ствол касается земли. Рельефная сетка 16 × 12 закреплена у земли и ориентируется по положению зрителя. Поворот головы на месте сохраняет ориентацию рядов. Меняются пропорции, отражение и оттенок. При близком обходе можно заметить повторы и ограниченную глубину этих крон.

Побеги и цветки разделяют смещение в точке крепления, а листья и венчики слегка дрожат отдельно. Поле порывов общее с травой. Сила задаётся ползунком или `estateDirector.setWind(0.7)`. Тени запекаются в спокойной позе. Канал `bloom` раскрывает и убирает отдельные цветки вблизи и меняет окраску цветущих частей дальних деревьев.

## Съёмка и проверка

В [настройках камер](../src/zones/zones.js) угол обзора с дорожки расширен с 48° до 56°, точка взгляда поднята на 40 см. С пледа фокус сдвинут на 10 см ближе к зрителю и уменьшено размытие передних кистей. Точки расположения зрителя сохранены.

Для снимков из корня проекта нужны Node.js с WebSocket, Chromium, Python 3 и WebGL 2. Для ролика дополнительно нужен FFmpeg с libx264. Сценарий записи принимает новое имя файла.

```sh
node tools/shoot.mjs --gpu --format jpeg --size 1600x1036 --out /tmp/garden --wait 1300 \
  'garden-morning=zone=overview&view=left&mood=morning&q=high&ui=0'
node tools/shoot.mjs --gpu --format jpeg --one --size 1600x900 --out /tmp/garden --wait 1450 \
  'garden-noon=zone=overview&view=left&mood=noon&q=high&ui=0' \
  'garden-storm=@@await estateDirector.setMood("storm",{seconds:0})' \
  'garden-dusk=@@await estateDirector.setMood("dusk",{seconds:0})' \
  'garden-golden=@@await estateDirector.setMood("golden",{seconds:0})' \
  'garden-rail=@@await estateDirector.frame({eye:[-4.25,1.52,-1.1],look:[.42,1.10,-7.54],focus:5,fov:47,seconds:0,aperture:.05})' \
  'garden-grass=@@await estateDirector.goTo("grass",{seconds:0})' \
  'garden-bench=@@await estateDirector.goTo("bench",{seconds:0})' \
  'garden-orchard=@@await estateDirector.goTo("orchard",{seconds:0})' \
  'garden-bloom=@@await estateDirector.frame({eye:[4.5,.74,-10.5],look:[8,1.26,-19],focus:10,fov:48,seconds:0,aperture:.05})' \
  'garden-nursery-window=@@const d=estateDirector;await d.goTo("nursery",{seconds:0});await d.frame({eye:[-6.22,1.5,4.75],look:[-6.22,1.56,0],focus:7,fov:47,seconds:0,aperture:.09})' \
  'garden-orchard-morning=@@const d=estateDirector;await d.goTo("orchard",{seconds:0});await d.setMood("morning",{seconds:0})' \
  'garden-detail=@@await estateDirector.frame({eye:[-2.34,.14,-6.52],look:[-3.1,.94,-5.95],focus:1.3,fov:33,seconds:0,aperture:.1})' \
  'garden-study-window=@@const d=estateDirector;await d.goTo("study",{seconds:0});await d.frame({eye:[-5.45,1.48,8.35],look:[-9,1.48,8.35],focus:6,fov:48,seconds:0,aperture:.08})'
node tools/film-garden.mjs /tmp/garden-preview.mp4
node tools/check-garden.mjs
```

[Сценарий съёмки](../tools/film-garden.mjs) продвигает симуляцию с шагом 1/24 с. Первые четыре секунды — утро на веранде, следующие четыре — предвечерний свет над пледом. Исходные кадры 1600 × 900, ролик 1280 × 720. Видео открывается отдельно и при запуске сцены не загружается.

### Проверка 25 декабря 2026 года

[Проверка в Chromium](../tools/check-garden.mjs) прошла по 11 зонам с перелётами. Проверены все пять настроений, окна столовой, детской и кабинета, отрисовка отражения в столовой, ползунок ветра в положениях 0 и 1, вызов `setWind(.7)` и переход `bloom` от 1 к 0 и обратно. У самовара в чашке последовательно появились заварка из чайника и вода из крана. При съёмке и проверке сценарий зарегистрировал 0 ошибок в консоли и WebGL.

Arch Linux ARM, Apple M2 Pro, Chromium 159.0.8154.58 без окна, WebGL 2 через ANGLE (Mesa, AGX G14S B1, OpenGL ES 3.2). Размер 1600 × 1036, DPR 1, утро, интерфейс скрыт. В таблице качество зафиксировано на `high`. Кадры для просмотра с дорожки, с пледа и со скамьи сняты в другом свете, в золотой час.

| Точка наблюдения | Треугольники | Вызовы отрисовки | Среднее время кадра в каждом из трёх прогонов, мс |
| --- | ---: | ---: | --- |
| Веранда влево, `2c329d5` | 1 008 332 | 132 | 19,03 / 21,92 / 21,12 |
| Веранда влево, новая | 1 024 092 | 152 | 22,30 / 24,85 / 24,27 |
| Дорожка | 1 682 540 | 227 | 25,72 / 23,80 / 25,45 |
| Плед | 1 328 877 | 80 | 14,76 / 11,77 / 11,82 |
| Скамья | 2 047 348 | 201 | 18,93 / 19,30 / 18,83 |

После восьми кадров прогрева счётчики `renderer.info` суммируют проходы одного обычного кадра с отключённым автосбросом. Время измерялось отдельно, по 20 вызовов `estateDirector.debug.tick` подряд с чтением пикселя в конце каждой серии. Это время работы сцены без ожидания показа кадра браузером.

### Частота обновления при автоподстройке

На веранде с тем же ракурсом без параметра `q` после четырёх секунд прогрева измерены два отрезка по шесть секунд. В расчёт вошли только вызовы `pipeline.render`. Частота вычислена по времени между первым и последним отрисованными кадрами. Интервалы взяты по меткам `requestAnimationFrame` этих кадров.

| Версия | Кадров/с | Медиана интервала, мс | 95-й процентиль, мс |
| --- | --- | --- | --- |
| `2c329d5`, повторный замер | 22,03 / 22,93 | 50,0 / 49,9 | 66,5 / 66,6 |
| Новая | 24,13 / 23,66 | 33,4 / 49,9 | 66,6 / 50,1 |

В конце каждого отрезка масштаб отрисовки составлял 1, шаг — два обновления экрана. На `high` при взгляде с веранды стало на 1,6% больше треугольников и на 20 вызовов отрисовки больше. Среднее время непрерывного рендера выросло с 20,7 до 23,8 мс на кадр. При автоподстройке частота близка к исходной с учётом разброса коротких прогонов. Стабильных 60 кадров/с на этой машине нет.

При первом запуске одновременно работала ещё одна тестовая вкладка с садом, оставшаяся после прерванного замера. Тогда получились 16,47 и 16,40 кадра/с. В таблицах приведены повторные замеры без второй копии теста. Запись видео с фиксированным шагом 24 кадра/с проводилась отдельно.

## Текстуры и промпты

Встроенный генератор изображений OpenAI получил оба утверждённых референса для каждого из трёх деревьев. Прозрачные вырезки приведены к 1248 × 1248 для расчёта мип-уровней по блокам 16 × 16. Для коры использован отдельный запрос. Четыре новых файла в WebP вместе занимают около 2,47 МиБ. Имена сортов помогают различать художественные варианты.

### `assets/vladimirskaya.webp`

Background extraction for a photographic botanical cutout. Use the two reference photographs for the exact tree species, natural proportions and density of May flowering. Return ONE isolated whole Russian sour cherry (Prunus cerasus) at peak bloom, on real transparent alpha, including between the twigs. Extract the tree in photo 1. Preserve its three slender almost straight dark chestnut stems fanning out from one point at ground level, tiny horizontal amber lenticels, exuberant softly rounded dome of white and low pendant side sprays. 4 m tall by 4.4 m wide. Abundant lacy billows of thousands of little creamy WHITE blossoms in fluffy umbels covering delicate ascending branches, even inside the canopy. A few clear small gaps showing the fine dark twigs. Only tiny tips of emerging yellow-green leaves, less than 8 percent green. Soft neutral diffused daylight, pearly shade in the depths, true natural colors. Crisp high resolution telephoto photo at eye level, sharp throughout. Square frame, entire tree from base to very last tips, centered with narrow clear margins on all four sides. Remove everything else including grass, ground, roots, shadows, sky, buildings and surrounding trees. No halo, no pink, no illustration, no lettering.

### `assets/shubinka.webp`

Background extraction for a photographic botanical cutout. Use the two reference photographs for the exact tree species, natural proportions and density of May flowering. Return ONE isolated whole Russian sour cherry (Prunus cerasus) at peak bloom, on real transparent alpha, including between the twigs. Reconstruct the full tree on the left of photo 2. One slim upright russet trunk with a low natural V fork at 55 cm, two elegant fairly straight rising limbs, a dense rounded crown, a slight lean to the right, drooping white sprays to the left. About 4 m tall and 3.9 m wide. Abundant lacy billows of thousands of little creamy WHITE blossoms in fluffy umbels covering delicate ascending branches, even inside the canopy. A few clear small gaps showing the fine dark twigs. Only tiny tips of emerging yellow-green leaves, less than 8 percent green. Soft neutral diffused daylight, pearly shade in the depths, true natural colors. Crisp high resolution telephoto photo at eye level, sharp throughout. Square frame, entire tree from base to very last tips, centered with narrow clear margins on all four sides. Remove everything else including grass, ground, roots, shadows, sky, buildings and surrounding trees. No halo, no pink, no illustration, no lettering.

### `assets/lyubskaya.webp`

Background extraction for a photographic botanical cutout. Use the two reference photographs for the exact tree species, natural proportions and density of May flowering. Return ONE isolated whole Russian sour cherry (Prunus cerasus) at peak bloom, on real transparent alpha, including between the twigs. Reconstruct a taller asymmetrical tree from the orchard in photo 2. A pair of slim dark mahogany trunks rise together, one long leader lifting towards the upper left, the other carrying a lower shoulder of cascading white sprays reaching out to the right. A softly domed tall oval cloud, 4.6 m tall by 3.75 m wide. Abundant lacy billows of thousands of little creamy WHITE blossoms in fluffy umbels covering delicate ascending branches, even inside the canopy. A few clear small gaps showing the fine dark twigs. Only tiny tips of emerging yellow-green leaves, less than 8 percent green. Soft neutral diffused daylight, pearly shade in the depths, true natural colors. Crisp high resolution telephoto photo at eye level, sharp throughout. Square frame, entire tree from base to very last tips, centered with narrow clear margins on all four sides. Remove everything else including grass, ground, roots, shadows, sky, buildings and surrounding trees. No halo, no pink, no illustration, no lettering.

### `assets/old-bark.webp`

Seamless tileable photographic PBR base color texture. Flat orthographic scan of a 48 by 48 cm patch of living sour cherry tree bark, Prunus cerasus, Central Russia. Smooth satin skin of a slender upright trunk, deep warm dark chestnut and russet mahogany, subtle areas of reddish copper and smoky umber. Distinct numerous small irregular, thin horizontal pale buff ochre lenticels (short raised broken little dashes, mostly 4 to 26 mm long), fine papery horizontal grain with a few narrow vertical hairline fissures. Lifesize, understated, highly detailed tactile microtexture, natural variations. Edge to edge uniform material, square, tiles perfectly on both axes. Flat even lighting with no gradient, no shadow, no glare, no roundness, no trunk outline. No deep furrows or plates, no knots, branches, moss, leaves, text or border.

Макротекстуры цветка и листа сохранены из версии `2c329d5`. Ниже приведены их исходные промпты.

### `assets/cerasus.webp`

Photorealistic-natural. A botanical macro photo, a single open blossom of WHITE SOUR CHERRY (Prunus cerasus), photographed directly above at a perfect right angle to its face. ONE white flower head only. Five almost round white, slightly overlapping petals with delicate notched edges, fine silky translucent veins, just a blush of very light pink near the tiny pale green well at the center with a spray of golden pollen anthers on white filaments. Absolutely lifelike. Soft diffuse transmitted daylight, luminous soft luminous whites, high detail and sharp focus all the way from the middle out to the edges. Square image. Centered flower with center of stamens very exactly at the image center. Petal tips reach almost to frame with 5% padding all around. Isolated on pure transparent background. No leaves, no stem, no branch, no other flowers, no text, no shadow or glow.

### `assets/cerasus-leaf.webp`

Photorealistic botanical specimen. Macro photograph of one single healthy young leaf of a sour cherry tree (Prunus cerasus), tender bright spring green with subtle coppery tint at tip and edges. Finely double serrated edge, beautiful fine veins, golden green against diffuse light shining through. Flat, tip pointing straight up, symmetrical lanceolate ovoid shape, a very short reddish petiole bottom center. Entire single blade fills the frame with very narrow margins. Portrait aspect ratio 1:2. Viewed directly overhead, the midvein exactly vertical at center. Even illumination, sharp focus, true transparent isolated background, no shadows, no text, no other objects.
