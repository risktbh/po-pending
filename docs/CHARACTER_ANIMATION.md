# Character artwork and states

Eight avatar IDs map to original hair colors and silhouettes. The locker offers a rotatable preview. The Look flags combine with OfficeMart outfit, glasses and badge selections. Portraits in the desktop retain the existing SVG preset.

actor() paints feet, shadow, clothing, face and hair on a 48 × 64 canvas. The foot anchor is (24,60). The renderer creates a horizontal eight-frame atlas per used pose, direction and appearance. Direction order follows nav.around. Adjacent diagonals share some silhouette details. Locomotion takes precedence over a timed activity, then idle resumes. Idle, walk and run use approximately 240, 115 and 80 milliseconds per frame. The employee activity controls seated typing, conversation, lunch and inspection. Some poses are reserved for future interactions. No frame index is persisted.
