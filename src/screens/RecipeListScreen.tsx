import { illustrationUrl } from '../components/illustrations';
import { recipes } from '../data';
import { CATEGORIES } from '../theme/categories';
import { themeStyle } from '../theme/themeStyle';

/** A plain way in to the sample recipes. The designed home screen is stage 2. */
export function RecipeListScreen() {
  return (
    <main className="book">
      <h1><img src="/icon.svg" alt="" />המתכון הסודי</h1>
      <ul>
        {recipes.map(r => (
          <li key={r.id}>
            <a href={`#/${r.id}`} style={themeStyle(r.category)}>
              <span><b>{r.title}</b><small>{CATEGORIES[r.category].name}</small></span>
              <img src={illustrationUrl(r.illustration.id)} alt="" />
            </a>
          </li>
        ))}
      </ul>
      <p>מתכונים לדוגמה. מסך הבית המעוצב יגיע בשלב הבא.</p>
    </main>
  );
}
