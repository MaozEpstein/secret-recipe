import { dishName } from '../domain/book';
import type { Recipe } from '../domain/recipe';
import { SmallX, useUnfit } from './Unfit';
import { carryScale } from '../screens/useRecipeState';

interface Props { recipe: Recipe; versions: Recipe[]; scale: number }

/** Moves between versions of one dish. The amount goes along, so that they can be compared. */
export function VersionPicker({ recipe, versions, scale }: Props) {
  const unfit = useUnfit();
  if (versions.length < 2) return null;
  return (
    <nav className="versions" aria-label={`גרסאות של ${dishName(recipe)}`}>
      <span className="versions-title">{versions.length} גרסאות</span>
      <span className="versions-list">
        {versions.map(v => (
          <a
            key={v.id} href={`#/${v.id}`} aria-current={v.id === recipe.id ? 'page' : undefined}
            onClick={e => {
              e.preventDefault();
              if (v.id === recipe.id) return;
              carryScale(v.id, scale);
              // Replaced, not added: "back" returns to the book and not through every version.
              location.replace(`#/${v.id}`);
            }}
          ><span>{unfit(v) && <SmallX />}{v.source.label}</span></a>
        ))}
      </span>
    </nav>
  );
}
