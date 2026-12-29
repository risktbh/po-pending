# React and Phaser

Office.tsx supplies a typed Bridge reference with floor, employee activity, weather, appearance and callbacks. Changes update this reference without recreating the scene. Zustand tracks the active panel, destination, desk mode and settled position. controls holds short-lived input commands. React receives settled positions and changes in nearby targets. Phaser handles interpolation locally.

The mounted desktop becomes inert and hidden during exploration. At the desk the scene loop sleeps. Window components, selected records and unsent drafts keep their component state. Leaving saves through the established queue, wakes the renderer and clears the server activity. Reloading restores only data supported by the save service. Local form drafts remain temporary.

An open world panel blocks scene controls. The existing game clock advances while reading world panels after clock-in. Pre-work arrival, browser visibility and desktop pause state are handled by sync.ts.
