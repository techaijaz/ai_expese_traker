import { categoryIconFor } from '../categoryIcons';

/** A category's icon, drawn from its stored name. */
export default function CategoryIcon({ name, size = 20, className }) {
  const Icon = categoryIconFor(name);
  return <Icon size={size} aria-hidden="true" className={className} />;
}
