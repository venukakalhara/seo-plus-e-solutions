import { BriefcaseBusiness, UsersRound, Award, Headset } from 'lucide-react';
import { useLanguage } from './language';

const figures = [
  [BriefcaseBusiness, '50+', 'Projects completed', 'අවසන් කළ ව්‍යාපෘති'],
  [UsersRound, '30+', 'Happy clients', 'තෘප්තිමත් පාරිභෝගිකයන්'],
  [Award, '5+', 'Years of experience', 'වසරක අත්දැකීම්'],
  [Headset, '24/7', 'Client support', 'පාරිභෝගික සහාය'],
] as const;

export function Stats() {
  const { t } = useLanguage();
  return (
    <div className="stats-band">
      <dl className="reference-container business-stats">
        {figures.map(([Icon, value, en, si]) => (
          <div key={en}>
            <dt><Icon aria-hidden="true" strokeWidth={1.5}/>{t(en, si)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
