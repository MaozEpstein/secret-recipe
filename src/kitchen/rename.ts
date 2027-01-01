import { renameOpened } from '../data/history';
import { renameCooked } from './cooked';
import { renameLoved } from './loved';
import { renamePhotos } from './photos';
import { renameRecipe } from './shopping';
import { renameTimers } from './timers';

/** An improvised or adapted dish that was saved among the recipes. All that this device knows about it goes with it. */
export function renameDish(from: string, to: string) {
  renameOpened(from, to);
  renameRecipe(from, to);
  renameLoved(from, to);
  renameCooked(from, to);
  renamePhotos(from, to);
  renameTimers(from, to);
}
