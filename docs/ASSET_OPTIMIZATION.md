# Asset decisions
Keep pixel rounding and nearest-neighbor scaling. Browser code creates eight 48×64 frames per actor sheet and shares them within one game. A floor restart reuses textures. Inactive sheets are evicted above the 64-sheet budget. The portfolio preview uses the 141,053-byte office capture. The two original PNG wallpapers total 3,823,895 bytes and stay outside the initial offline precache. Gallery images use native lazy loading.

Run the world manifest check and the Chrome texture test after adding a pose. Verify each image loads at a narrow and wide viewport. No orphan art was deleted. Audio is synthesized locally. There is no downloaded music library.
