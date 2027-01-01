import type { Player } from "../game/model";
export const remote = {
  start: (_player: Player) => {
    void _player;
  },
  save: (_manual: boolean) => {
    void _manual;
  },
  reset: () => {},
  home: () => {},
  tick: () => {},
  next: () => {},
  end: () => {},
  compare: (_ids: number[], onSuccess: () => void) => {
    void _ids;
    onSuccess();
  },
};
