export default function ServiceFavoriteButton({ favorites, serviceId, name }) {
  if (!favorites.allowed) return null;
  const saved = favorites.ids.includes(serviceId);

  return (
    <button type="button" className="sm-primary-button"
      aria-label={`${saved ? 'Remove' : 'Save'} ${name} ${saved ? 'from' : 'to'} favorites`}
      aria-pressed={saved}
      disabled={favorites.status !== 'ready' || favorites.pending.includes(serviceId)}
      onClick={() => favorites.toggle(serviceId)}>
      {saved ? 'Remove favorite' : 'Save favorite'}
    </button>
  );
}
