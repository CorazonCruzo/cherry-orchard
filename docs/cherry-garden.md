# С веранды в сад

[Открыть утренний ракурс](http://127.0.0.1:5260/?zone=overview&mood=morning&view=left) · [Посмотреть 8 секунд движения](previews/garden-wind.mp4) · [Прилечь в траве](http://127.0.0.1:5260/?zone=grass&mood=golden)

![Раннее утро, взгляд влево](previews/garden-morning.jpg)

[Тот же ракурс перед переделкой](previews/garden-before.jpg) · [Новый вид в полдень](previews/garden-noon.jpg)

| Свет и погода | Откуда смотрим |
| --- | --- |
| [Золотой час](previews/garden-golden.jpg) | [С дорожки на дом](previews/garden-orchard.jpg) |
| [Перед грозой](previews/garden-storm.jpg) | [Со скамьи](previews/garden-bench.jpg) |
| [Синие сумерки](previews/garden-dusk.jpg) | [Из детской](previews/garden-nursery-window.jpg) |
| [Просвет над пледом](previews/garden-grass.jpg) | [Вдоль дальних рядов](previews/garden-bloom.jpg) |

## Из чего сложен сад

С веранды, из дома и с пледа видно одни и те же деревья. Можно выйти из-за стола, спуститься по ступенькам, обойти вишню и увидеть сквозь неё резьбу веранды. Камера свободно меняет высоту и направление. Видео служит только для просмотра результата. При открытии сайта оно не загружается.

**Четыре дерева у дома.** В [cherry-form.js](../src/world/cherry-form.js) вручную заданы два рисунка роста. У одного дерева низкая развилка и длинное поникшее плечо. У другого несколько сильных восходящих стволов. Координаты и толщина заданы в сантиметрах. При посадке меняются наклон, поворот, размеры, вторичные ветви и размещение почек. Координаты посадки находятся в [orchard.js](../src/world/orchard.js).

**Вблизи.** [cherry-crown.js](../src/world/cherry-crown.js) строит древесину с переменным сечением, наплывами у развилок, корневыми лапами и мелкими побегами. На них растут 126 705 цветков и 49 147 листьев. Для каждого цветка есть отдельная маленькая чашечка на цветоножке, для каждого листа — изгиб вдоль жилки. Контуры даёт альфа-канал макротекстуры. Веточки с готовыми гроздьями на прозрачных прямоугольниках у дома больше не используются. На одну вишню приходится три вызова отрисовки за проход.

**Детализация.** Когда зритель отходит, шейдер плавно убирает сгиб листа и глубину венчика. В конце перехода на каждый из них остаётся по два треугольника. Положение, направление и порывы сохраняются для каждого цветка и листа. При приближении объектива подробная форма возвращается. Для расчёта теней всегда используется полная геометрия.

**Свет.** При сборке кроны код оценивает плотность цветения на сетке с шагом 18 см и пропускание света по шести направлениям. Почка получает степень открытости небу и направление к просвету. [cherry-materials.js](../src/world/cherry-materials.js) соединяет эту оценку с тенью от сада, прямым светом, цветом неба и рассеянием в лепестках. Цветок меняет оттенок на просвет и с обратной стороны. Все пять настроений управляются существующей системой освещения. В [trees.js](../src/world/trees.js) теневые проходы получают полный список деревьев даже при повороте спиной к роще.

**В глубине.** [cherry-rows.js](../src/world/cherry-rows.js) ставит целые деревья на рельефные сетки 12 × 8. Ствол закреплён на земле. Положение зрителя определяет ориентацию сетки, поэтому поворот головы на месте не вращает сад. При шаге ряды расходятся в перспективе. В дальней части сада всего два исходных силуэта. Масштаб, пропорции, отражение и оттенок варьируются. При обходе с близкого расстояния заметны повторы и ограниченная глубина отдельных крон.

**Ветер.** Древесина и почки используют общее смещение в точке крепления. Тонкие побеги гнутся сильнее, у листьев и венчиков есть собственное мелкое движение. Их питает то же поле порывов, что колышет траву. Сила задаётся ползунком или `estateDirector.setWind(0.7)`. Карты теней хранят спокойную позу, а рисунок света на веранде откликается на ветер. Канал `bloom` вблизи управляет раскрытием отдельных венчиков, вдали меняет окраску цветущих частей кроны.

## Как переснять

Запускать из корня проекта. Для снимков нужны Node.js с WebSocket, Chromium, Python 3 и рабочий WebGL 2. Ролику дополнительно нужен FFmpeg с libx264. Имя выходного MP4 должно быть свободно.

```sh
node tools/shoot.mjs --gpu --format jpeg --size 1600x1036 --out /tmp/garden 'left=zone=overview&view=left&mood=morning&q=high&ui=0'
node tools/shoot.mjs --gpu --format jpeg --size 1600x900 --out /tmp/garden 'sky=zone=grass&mood=golden&q=high&ui=0'
node tools/film-garden.mjs /tmp/garden-preview.mp4
```

[Сценарий съёмки](../tools/film-garden.mjs) управляет камерой внутри одной вкладки и продвигает симуляцию с шагом 1/24 с. Первые четыре секунды — утро на веранде, следующие четыре — предвечерний свет на ветвях над пледом. Съёмка идёт в 1600 × 900, выходной файл в 1280 × 720. Частота кадров ролика задана при записи и не измеряет быстродействие браузера.

## Проверка 25 декабря 2026

В Chromium без окна с аппаратным WebGL 2 на Mesa AGX G14S B1 проверены 11 зон, все пять настроений, окна комнат, зеркало и перелёты. В чашку по очереди попали заварка и вода. Ползунок ветра передал значения 0 и 1. После облетания цветки вернулись через канал `bloom`. В контрольной серии `tools/shoot.mjs` не зарегистрировал исключений и ошибок шейдеров.

Утро, взгляд влево, 1600 × 1036. С полной детализацией всех четырёх крон кадр содержал 1 460 099 треугольников. После включения смены детализации — 1 008 332 при 132 вызовах отрисовки. В трёх прогонах по 20 последовательных вызовов `estateDirector.debug.tick` на высоком качестве с чтением пикселя в конце серии на кадр ушло в среднем 21,1, 19,7 и 19,3 мс соответственно.

При включённой автоподстройке фактическая частота обновления в двух отрезках по 5–6 секунд составила около 26 кадров/с. Медианный интервал между отрисовками — 33,4 мс, 95-й процентиль — 50,1 мс. Непрерывный прогон движка не учитывает ожидание показа кадра браузером. На этом устройстве в тестовом режиме стабильных 60 кадров/с добиться не удалось.

## Исходные текстуры и промпты

Пять исходников созданы встроенным генератором изображений OpenAI и сохранены в проекте в WebP. Первые четыре имеют прозрачный фон. Названия сортов обозначают художественные ориентиры. При замене исходников целых деревьев стоит сверить точки привязки ствола в `plantRows`. Все пять файлов вместе занимают около 2 МиБ.

### `assets/vladimirskaya.webp`

Photorealistic-natural. High resolution botanical cutout photograph for architectural visualization, a single entire OLD RUSSIAN SOUR CHERRY TREE (Prunus cerasus Vladimirskaya) in exuberant full white flower in mid May. Realistic 4 metres tall, 5.4 metres wide. A weathered characterful crooking short dark russet trunk forks low into elegant twisting limbs. Asymmetric, spreading, with the long branch on the left arching down under the weight of bloom. Irregular layered billows and hanging sprays of abundant warm ivory white five-petal blossoms, tiny golden hearts, a good scattering of translucent fresh spring green leaves and glimpses of fine dark reddish twigs between. Lovely density, tactile three dimensional volume of rich deep olive half-shadows and pearl highlights, gaps between boughs. Crisp professional high resolution telephoto photograph in soft neutral diffused skylight, natural color, no harsh shadows, perfectly in focus. Full tree INCLUDING bottom of trunk, all the way to outermost tips fully within frame. Camera at eye level, wide landscape 3:2 frame. Isolated on true transparent background including gaps inside canopy. No ground, no grass, no soil or roots, no other objects, no text or watermark, no border or halo. No pink sakura, no snow, no CGI, no illustration.

### `assets/shubinka.webp`

Photorealistic-natural. Botanical cutout photograph of a single whole mature sour cherry (Prunus cerasus Shubinka), one tree in an old country orchard in Central Russia in May, absolutely loaded with billows of white flowers. Height 5 meters. Very irregular asymmetrical airy vase-shaped tree, slender slightly leaning dark bark trunk splitting into gnarled multiple rising stems, a tall crown with sprays reaching up on the left and a broad lower shoulder to the right. Very heavily laden with clouds of many thousands of SMALL white cherry blossoms, clustered on fine rusty twigs, lots of tender vibrant fresh spring green opening leaves mingling everywhere with the snow white flowers in the entire crown, some open areas. Naturalistic botanical detail. Convincing depth, organic shape with many irregular sky holes between the sprays, crisp detail dropping away into olive green shade inside, diffuse neutral bright skylight, no harsh shadows. Professional high-resolution telephoto photograph, natural colors, deep focus. Camera at eye level. Square format, fit the tree ENTIRELY inside image, trunk base centered, ALL branch tips inside frame. Transparent background including every gap in canopy. No soil, grass or roots, no ground shadow, no other objects or lettering. No pink, no snow, no painted effect, no CGI, no halo.

### `assets/cerasus.webp`

Photorealistic-natural. A botanical macro photo, a single open blossom of WHITE SOUR CHERRY (Prunus cerasus), photographed directly above at a perfect right angle to its face. ONE white flower head only. Five almost round white, slightly overlapping petals with delicate notched edges, fine silky translucent veins, just a blush of very light pink near the tiny pale green well at the center with a spray of golden pollen anthers on white filaments. Absolutely lifelike. Soft diffuse transmitted daylight, luminous soft luminous whites, high detail and sharp focus all the way from the middle out to the edges. Square image. Centered flower with center of stamens very exactly at the image center. Petal tips reach almost to frame with 5% padding all around. Isolated on pure transparent background. No leaves, no stem, no branch, no other flowers, no text, no shadow or glow.

### `assets/cerasus-leaf.webp`

Photorealistic botanical specimen. Macro photograph of one single healthy young leaf of a sour cherry tree (Prunus cerasus), tender bright spring green with subtle coppery tint at tip and edges. Finely double serrated edge, beautiful fine veins, golden green against diffuse light shining through. Flat, tip pointing straight up, symmetrical lanceolate ovoid shape, a very short reddish petiole bottom center. Entire single blade fills the frame with very narrow margins. Portrait aspect ratio 1:2. Viewed directly overhead, the midvein exactly vertical at center. Even illumination, sharp focus, true transparent isolated background, no shadows, no text, no other objects.

### `assets/old-bark.webp`

Seamless tileable PBR albedo texture, square, flat orthographic scan of real rough bark of a hoary old FRUIT TREE trunk, Prunus cerasus. Surface fills the image edge to edge. 65cm by 65cm sample. Fine irregular vertically aligned scales and deep jagged crevices, very detailed rugged grey umber bark with rare small horizontal glints of dark reddish chestnut, scattered mottled flecks of pale sage grey crustose lichens. Restrained and natural. Neutral diffuse overcast very soft flat lighting, realistic midtones, extremely sharp texture, perfectly even exposure, no vignette. No perspective or silhouette visible, no text, no branches, no other objects, no ground, no leaves, no green moss. Repeat seamlessly on both axes.
