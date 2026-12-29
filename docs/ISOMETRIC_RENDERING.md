# Isometric space

For grid coordinates (x,y) the foot is at (32(x−y),16(x+y)−z). To pick a tile, Phaser converts the pointer through the active camera. Add elevation to Y. Round (Y/32 + X/64, Y/32 − X/64) to the nearest diamond. Rooms are level. Actor interpolation follows the line between projected centers with constant screen speed.

A furniture texture is 128 × 128 with origin (64,104). Depth follows projected Y, with a small offset for actors and decor. Ground and route dots sit below props. The scene dims a foreground prop when it covers the player. HUD, object labels and dialogue sit above world lighting. Transparent textures and roundPixels preserve hard pixel edges. Fractional zoom can make individual pixel widths uneven.
