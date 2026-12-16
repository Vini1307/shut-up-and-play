# Landmarks de mãos (Modo Maestro)

`landmarks.json`: 21 pontos (x, y normalizados) de cada mão, para cada foto, com `w` e `h` da imagem, o rótulo `hand` e o `score`.

Origem: fotos de teste do MediaPipe (`left_hands`, `right_hands`, `victory`, `pointing_up`, `pointing_up_rotated`, `thumb_up`, `fist`, `woman_hands`; licença Apache-2.0) e `duas`, uma foto com duas mãos (esquerda e direita). Os pontos foram gravados com o `@mediapipe/tasks-vision` 0.10.21 (modelo `hand_landmarker.task`). Dessas fotos, só os números ficam no repositório.

`duas-maos.mjpeg`: a foto `duas` (640×480, montagem das fotos de teste do MediaPipe, Apache-2.0) repetida em 5 quadros. É a câmera falsa do Chrome em `tests/e2e/maestro.spec.ts`: mão esquerda com 2 dedos e direita aberta, ou seja, Dm7 em Dó maior.
