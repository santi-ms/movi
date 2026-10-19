# Prompts de las capas

18/10/2026, Codex. Herramienta integrada image_gen, edición con referenced_image_paths = design/illustrations/welcome.png y transparent_background=true. Once llamadas, una por capa. Original inspeccionado antes de editar. No CLI ni retoque de píxeles; composición posterior en SVG, con disposición reproducible en build-layers.mjs. El modelo no respetó exactamente escala/posición de todas las piezas: los SVG finales corrigen eso sin modificar las fuentes.

## 01-road

```text
Use case: background-extraction. Edit target: attached MOVI welcome illustration. Produce ONE transparent animation layer named 01-road. Only the street surface and curb/sidewalk, including the tiny white road stripe. Remove every building, plant, tree, person, lamp, car and ALL shadows. Preserve ground geometry and position at bottom of original. CRITICAL: canvas 1536x1024, maintain original pixel layout, scale and perspective, no recentering/cropping. Keep the same warm cream/yellow/ink illustrated style and line weights. Everything not specifically requested must be genuinely transparent alpha=0, no black/white background, no hazy wash, no checkerboard painted. No new text/logos. Asset will be stacked with other layers on same canvas.
```

## 02-buildings

```text
Use case: background-extraction. Edit target: attached MOVI welcome illustration. Produce ONE transparent animation layer named 02-buildings. Only the two cream buildings and the small distant bushes behind the car. Remove all foreground objects, tree, woman, car, street lamp, ground and shadows. Reconstruct obscured lower building areas. Keep original positions. CRITICAL: canvas 1536x1024, maintain original pixel layout, scale and perspective, no recentering/cropping. Keep the same warm cream/yellow/ink illustrated style and line weights. Everything not specifically requested must be genuinely transparent alpha=0, no black/white background, no hazy wash, no checkerboard painted. No new text/logos. Asset will be stacked with other layers on same canvas.
```

## 03-tree

```text
Use case: background-extraction. Edit target: attached MOVI welcome illustration. Produce ONE transparent animation layer named 03-tree. Only the complete large leafy tree on the left including its trunk and the small plants around its base. Remove woman, ground, buildings, car, lamp and shadows. Reconstruct tree parts obscured by the woman. Keep left placement. CRITICAL: canvas 1536x1024, maintain original pixel layout, scale and perspective, no recentering/cropping. Keep the same warm cream/yellow/ink illustrated style and line weights. Everything not specifically requested must be genuinely transparent alpha=0, no black/white background, no hazy wash, no checkerboard painted. No new text/logos. Asset will be stacked with other layers on same canvas.
```

## 04-lamp

```text
Use case: background-extraction. Edit target: attached MOVI welcome illustration. Produce ONE transparent animation layer named 04-lamp. Only the single street lamp on the far right, complete pole from its top lantern to base. Remove every other object, ground and shadows. Keep far-right placement. CRITICAL: canvas 1536x1024, maintain original pixel layout, scale and perspective, no recentering/cropping. Keep the same warm cream/yellow/ink illustrated style and line weights. Everything not specifically requested must be genuinely transparent alpha=0, no black/white background, no hazy wash, no checkerboard painted. No new text/logos. Asset will be stacked with other layers on same canvas.
```

## 05-shadows

```text
Use case: background-extraction. Edit target MOVI welcome illustration. ONE transparent animation layer 05-shadows. Only the soft neutral dark ground contact shadows under the woman at left, tree and car at right. No objects, no street, no sidewalk, no buildings, no glow or background haze. Canvas exactly 1536x1024, keep original coordinates/scale/perspective; do NOT center extracted subject. Preserve identical linework, warm colors and identity. Reconstruct hidden pieces only where necessary for animation. All omitted objects must be completely invisible transparent alpha=0. Clean cutout with NO background haze or glow, no cast shadows except if specifically requested. No text.
```

## 06-woman-body

```text
Use case: background-extraction. Edit target MOVI welcome illustration. ONE transparent animation layer 06-woman-body. Only the standing woman at left, with bag, clothes, face, legs and shoes, but REMOVE ONLY her raised waving RIGHT forearm and hand from elbow at x530 y360 onward. Keep the upper arm and elbow/sleeve. All other scene objects and ground/shadow removed. Preserve exact stance, face, bag and original placement. Canvas exactly 1536x1024, keep original coordinates/scale/perspective; do NOT center extracted subject. Preserve identical linework, warm colors and identity. Reconstruct hidden pieces only where necessary for animation. All omitted objects must be completely invisible transparent alpha=0. Clean cutout with NO background haze or glow, no cast shadows except if specifically requested. No text.
```

## 07-waving-arm

```text
Use case: background-extraction. Edit target MOVI welcome illustration. ONE transparent animation layer 07-waving-arm. Only the woman's raised waving forearm and open hand from elbow near (530,360) to fingertips (610,238), skin plus a tiny connecting sleeve edge. No torso, face, other arm, bag, legs, ground or other objects. Keep exact original coordinates so it overlays woman body; pivot elbow. Canvas exactly 1536x1024, keep original coordinates/scale/perspective; do NOT center extracted subject. Preserve identical linework, warm colors and identity. Reconstruct hidden pieces only where necessary for animation. All omitted objects must be completely invisible transparent alpha=0. Clean cutout with NO background haze or glow, no cast shadows except if specifically requested. No text.
```

## 08-driver

```text
Use case: background-extraction. Edit target MOVI welcome illustration. ONE transparent animation layer 08-driver. Only the man driver visible through the windshield: smiling head, dark hair and beard, neck, torso with grey seatbelt, left hand on steering wheel and steering wheel. Remove the entire car/windows/road and all other elements. Preserve position behind windshield around x1155 y470. Canvas exactly 1536x1024, keep original coordinates/scale/perspective; do NOT center extracted subject. Preserve identical linework, warm colors and identity. Reconstruct hidden pieces only where necessary for animation. All omitted objects must be completely invisible transparent alpha=0. Clean cutout with NO background haze or glow, no cast shadows except if specifically requested. No text.
```

## 09-car-body

```text
Use case: background-extraction. Edit target MOVI welcome illustration. Output ONE transparent animation layer 09-car-body. Only the yellow compact car body at right, including bumpers, headlights, hood, roof, doors, rearview mirrors, seats, dashboard, empty transparent windshield and window openings. REMOVE man driver, remove the two visible wheels and tires completely leaving wheel arches, remove every other scene object and ground/shadows. Reconstruct obscured car surfaces. Keep exact car original size and placement. Exactly 1536x1024, original coordinates and scale preserved. No centering or zoom. Same style/linework/perspective. Everything else fully alpha transparent, no hazy wash or glow. Wheel arches/openings have alpha transparency. Clean isolated asset, no text.
```

## 10-wheel-front

```text
Use case: background-extraction. Edit target MOVI welcome illustration. Output ONE transparent animation layer 10-wheel-front. Only the car's nearer/front visible wheel and tire around x1258 y785, complete ellipse black tire and silver rim, same perspective and placement. No car body, road, shadow or other wheel or objects. Exactly 1536x1024, original coordinates and scale preserved. No centering or zoom. Same style/linework/perspective. Everything else fully alpha transparent, no hazy wash or glow. Wheel arches/openings have alpha transparency. Clean isolated asset, no text.
```

## 11-wheel-rear

```text
Use case: background-extraction. Edit target MOVI welcome illustration. Output ONE transparent animation layer 11-wheel-rear. Only the car's further/rear visible wheel and tire around x1460 y750, complete ellipse black tire and silver rim, same perspective and placement. No car body, road, shadow or other wheel or objects. Exactly 1536x1024, original coordinates and scale preserved. No centering or zoom. Same style/linework/perspective. Everything else fully alpha transparent, no hazy wash or glow. Wheel arches/openings have alpha transparency. Clean isolated asset, no text.
```

