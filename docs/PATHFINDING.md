# Navigation

The binary min-heap orders nodes by cost plus octile distance. Axial edges cost 10, diagonals 14. A diagonal requires both orthogonal neighbors free. The heuristic measures distance to the destination or its one-tile interaction perimeter. The first reachable goal popped from the heap provides a minimum-cost route. A null result means unreachable and an empty path means already there.

Movement uses a cached blocked set per scene. It includes furniture, partitions and NPC feet. New commands replace old routes. Occupied steps trigger a new search and scheduled employees wait for a clear path. A blocked corridor can require a second click. Server validation checks connectivity with a four-neighbor flood fill. Legal diagonal edges have an equivalent connected axial path. It does not verify movement speed. Between floors, P connects to G via the door and G, 2, 3, 4 and R share a lift. A tracked destination resumes following a confirmed transition.
